/**
 * Importar movimientos del banco, sin copiar uno por uno.
 *
 * La app NO se conecta al banco ni pide claves: lee lo que tú le entregas
 * (un archivo CSV que descargas del banco, o texto pegado de un SMS, una
 * notificación o un extracto). Todo se procesa en el celular.
 *
 * Pasos: elegir → (columnas, solo si hace falta) → revisar → importar.
 * Nada se guarda hasta que tocas "Importar".
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { deshacerImportacion, importarMovimientos } from '../datos/estado';
import { useEstado } from '../datos/usarEstado';
import { categoriasPara } from '../dominio/categorias';
import { formatearPesos } from '../dominio/dinero';
import { etiquetaDia, hoyISO } from '../dominio/fechas';
import {
  detectarColumnas,
  efectoNeto,
  filasDesdeTabla,
  filasDesdeTexto,
  mapeoCompleto,
  normalizarDescripcion,
  prepararFilas,
  sugerirCategoria,
  tieneEncabezado,
  totalesSeleccion,
  unirTablas,
  type FilaCruda,
  type FilaRevision,
  type Mapeo,
  type VerificacionExtracto,
} from '../dominio/importar';
import { decodificarTexto, leerCSV } from '../dominio/lectorCsv';
import { saldosPorCuenta } from '../dominio/saldos';
import { cerrarAviso, mostrarAviso } from '../ui/aviso';
import { guardarUltimaCuenta, leerUltimaCuenta } from '../ui/preferencias';
import { irA } from '../ui/ruta';

type Paso = 'elegir' | 'columnas' | 'revisar';

const MAXIMO_ARCHIVO = 5 * 1024 * 1024;
const MAXIMO_FILAS = 1000;
const MAPEO_VACIO: Mapeo = { fecha: null, descripcion: null, valor: null, debito: null, credito: null };

/** Cuenta cuántas veces se repite cada motivo para mostrar "3 líneas sin fecha válida". */
function resumirOmitidas(motivos: string[]): string[] {
  const cuenta = new Map<string, number>();
  for (const m of motivos) cuenta.set(m, (cuenta.get(m) ?? 0) + 1);
  return [...cuenta].map(([m, n]) => `${n} ${n === 1 ? 'línea' : 'líneas'}: ${m}`);
}

/** Pesos con centavos solo si los tiene: 268720,48 → "$ 268.720,48". */
const conCentavos = (n: number) => `$ ${n.toLocaleString('es-CO', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** ¿Lo que se leyó cuadra con los totales que dice el extracto? */
function TarjetaCuadre({ v, hayCentavos }: { v: VerificacionExtracto; hayCentavos: boolean }) {
  const fila = (nombre: string, x: { declarado: number | null; leido: number }) =>
    x.declarado === null ? null : (
      <div class="lectura">
        <span>{nombre}</span>{' '}
        <span class="numero">
          {conCentavos(x.leido)} <span class="nota">de {conCentavos(x.declarado)}</span>
        </span>
      </div>
    );
  return (
    <section class="tarjeta">
      <p class="etiqueta">¿Cuadra con tu extracto?</p>
      {fila('Entró', v.entra)}
      {fila('Salió', v.sale)}
      {v.cuadra ? (
        <p class="cuadra-ok">✓ Cuadra al centavo con el extracto.</p>
      ) : (
        <p class="error">No cuadra: falta algún movimiento (¿copiaste todo el extracto?) o alguno se leyó mal. Revisa antes de importar.</p>
      )}
      {hayCentavos && <p class="nota">Al guardar, los centavos se redondean a pesos, así que tu saldo puede diferir en $1 del que ves en el banco.</p>}
    </section>
  );
}

/** Título con una ✕ para salir (esta pantalla no muestra la barra de navegación). */
function Cabecera({ titulo }: { titulo: string }) {
  return (
    <header class="cabecera-importar">
      <button class="icono-boton" aria-label="Cerrar" onClick={() => irA('movimientos')}>
        ✕
      </button>
      <h1>{titulo}</h1>
    </header>
  );
}

export function Importar() {
  const { listo, cuentas, movimientos, categorias } = useEstado();
  const hoy = hoyISO();
  const selector = useRef<HTMLInputElement>(null);

  const [paso, setPaso] = useState<Paso>('elegir');
  const [cuentaElegida, setCuentaElegida] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [tabla, setTabla] = useState<string[][]>([]);
  const [conEncabezado, setConEncabezado] = useState(true);
  const [mapeo, setMapeo] = useState<Mapeo>(MAPEO_VACIO);
  const [positivosSonGastos, setPositivos] = useState(false);
  const [filas, setFilas] = useState<FilaRevision[]>([]);
  const [omitidas, setOmitidas] = useState<string[]>([]);
  const [origen, setOrigen] = useState('');
  const [notaLectura, setNotaLectura] = useState('');
  const [verificacion, setVerificacion] = useState<VerificacionExtracto | null>(null);
  const [mantenerSaldo, setMantenerSaldo] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  // Un aviso de una acción anterior no debe tapar esta pantalla.
  useEffect(() => cerrarAviso(), []);

  if (!listo) return <p class="nota centrado">Cargando…</p>;

  if (cuentas.length === 0) {
    return (
      <>
        <Cabecera titulo="Importar del banco" />
        <section class="tarjeta vacia">
          <p>Primero crea la cuenta donde quieres importar los movimientos.</p>
          <button class="boton" onClick={() => irA('cuentas')}>
            Crear mis cuentas
          </button>
        </section>
      </>
    );
  }

  const ultima = leerUltimaCuenta();
  const cuenta =
    cuentas.find((c) => c.id === cuentaElegida) ?? cuentas.find((c) => c.id === ultima) ?? cuentas[0];

  function volver() {
    setPaso('elegir');
    setError('');
    setFilas([]);
  }

  /** Arma la lista para revisar a partir de filas crudas (de un archivo o de texto). */
  function mostrarRevision(crudas: FilaCruda[], notasOmitidas: string[], desde: string, extra?: { nota?: string; verificacion?: VerificacionExtracto | null }) {
    if (crudas.length === 0) {
      setError('No encontré movimientos con ese formato.');
      return false;
    }
    if (crudas.length > MAXIMO_FILAS) {
      setError(`Encontré ${crudas.length} movimientos; son demasiados para revisar de una vez (máximo ${MAXIMO_FILAS}). Divide el archivo por meses.`);
      return false;
    }
    const preparadas = prepararFilas(crudas, cuenta.id, movimientos, categorias);
    setFilas(preparadas);
    setOmitidas(notasOmitidas);
    setNotaLectura(extra?.nota ?? '');
    setVerificacion(extra?.verificacion ?? null);
    setOrigen(desde);
    // Si la cuenta aún no tiene movimientos, casi seguro el saldo ya incluía lo que se importa.
    setMantenerSaldo(movimientos.some((m) => m.cuentaId === cuenta.id) ? false : true);
    setPaso('revisar');
    setError('');
    return true;
  }

  function armarDesdeTabla(t: string[][], m: Mapeo, encabezado: boolean, positivos: boolean, nombre: string) {
    const { filas: crudas, omitidas: o } = filasDesdeTabla(t, { mapeo: m, positivosSonGastos: positivos, hoy, desdeFila: encabezado ? 1 : 0 });
    const ok = mostrarRevision(crudas, resumirOmitidas(o.map((x) => x.motivo)), nombre);
    if (!ok) setPaso('columnas');
  }

  async function alElegirArchivo(e: Event) {
    const entrada = e.currentTarget as HTMLInputElement;
    const archivos = Array.from(entrada.files ?? []);
    entrada.value = '';
    setError('');
    if (archivos.length === 0) return;

    for (const archivo of archivos) {
      const nombre = archivo.name.toLowerCase();
      if (/\.(xlsx|xls|ods)$/.test(nombre)) {
        return setError('Ese archivo es de Excel. Ábrelo y guárdalo como CSV (Archivo → Guardar como → CSV), o descarga el CSV desde tu banco.');
      }
      if (nombre.endsWith('.pdf')) {
        return setError('Los PDF todavía no se leen directamente. Abre el PDF, copia las líneas de los movimientos y pégalas en el cuadro de abajo.');
      }
    }
    if (archivos.length > 500) return setError('Son demasiados archivos de una vez (máximo 500).');
    if (archivos.reduce((suma, a) => suma + a.size, 0) > MAXIMO_ARCHIVO) return setError('Los archivos son demasiado grandes (máximo 5 MB en total).');

    setOcupado(true);
    try {
      const tablas = await Promise.all(archivos.map(async (a) => leerCSV(decodificarTexto(await a.arrayBuffer()))));
      const t = unirTablas(tablas);
      if (t.length === 0) return setError(archivos.length === 1 ? 'El archivo está vacío.' : 'Los archivos están vacíos.');
      const encabezado = tieneEncabezado(t);
      const detectado = encabezado ? detectarColumnas(t[0]) : MAPEO_VACIO;
      const nombre = archivos.length === 1 ? `el archivo ${archivos[0].name}` : `${archivos.length} archivos`;
      setTabla(t);
      setConEncabezado(encabezado);
      setMapeo(detectado);
      setPositivos(false);
      if (encabezado && mapeoCompleto(detectado)) armarDesdeTabla(t, detectado, true, false, nombre);
      else setPaso('columnas');
    } catch {
      setError('No se pudo leer el archivo.');
    } finally {
      setOcupado(false);
    }
  }

  function leerTextoPegado() {
    setError('');
    const lectura = filasDesdeTexto(texto, hoy);
    if (lectura.filas.length === 0) {
      return setError('No encontré ningún movimiento en ese texto. Debe verse algo como "$50.000", o un extracto con líneas como "13 oct Enviaste a Luis -$10.000,00".');
    }
    const extracto = lectura.modo === 'extracto';
    mostrarRevision(
      lectura.filas,
      lectura.omitidos > 0 ? [`${lectura.omitidos} ${lectura.omitidos === 1 ? 'mensaje' : 'mensajes'} sin monto`] : [],
      extracto ? 'el extracto' : 'el texto',
      {
        nota: extracto ? 'Leí solo las líneas con fecha y dejé por fuera los resúmenes de saldos y rendimientos.' : '',
        verificacion: lectura.verificacion,
      },
    );
  }

  // ---------- Cambios en la revisión ----------

  function cambiarFila(i: number, cambios: Partial<FilaRevision>) {
    setFilas((actuales) => actuales.map((f, j) => (j === i ? { ...f, ...cambios } : f)));
  }

  function elegirCategoria(i: number, categoriaId: string | null) {
    const objetivo = normalizarDescripcion(filas[i].descripcion);
    // Lo que elijas se aplica también a las filas iguales que no hayas tocado.
    setFilas((actuales) =>
      actuales.map((f, j) =>
        j === i
          ? { ...f, categoriaId, categoriaManual: true }
          : !f.categoriaManual && f.tipo === actuales[i].tipo && normalizarDescripcion(f.descripcion) === objetivo
            ? { ...f, categoriaId }
            : f,
      ),
    );
  }

  function cambiarTipo(i: number) {
    const f = filas[i];
    const tipo = f.tipo === 'gasto' ? 'ingreso' : 'gasto';
    cambiarFila(i, { tipo, incierto: false, categoriaId: sugerirCategoria(f.descripcion, tipo, categorias, movimientos), categoriaManual: false });
  }

  function invertirTodos() {
    setFilas((actuales) =>
      actuales.map((f) => {
        const tipo = f.tipo === 'gasto' ? 'ingreso' : 'gasto';
        return { ...f, tipo, incierto: false, categoriaId: sugerirCategoria(f.descripcion, tipo, categorias, movimientos), categoriaManual: false };
      }),
    );
  }

  async function importar() {
    const elegidas = filas.filter((f) => f.incluir);
    if (elegidas.length === 0) return;
    setOcupado(true);
    setError('');
    try {
      const r = await importarMovimientos(
        cuenta.id,
        elegidas.map((f) => ({ tipo: f.tipo, monto: f.monto, fecha: f.fecha, nota: f.descripcion, categoriaId: f.categoriaId, idExterno: f.idExterno })),
        { mantenerSaldo: mantenerSaldo === true },
      );
      guardarUltimaCuenta(cuenta.id);
      mostrarAviso(`Importé ${r.ids.length} ${r.ids.length === 1 ? 'movimiento' : 'movimientos'} en ${cuenta.nombre}`, {
        texto: 'Deshacer',
        alPulsar: () => void deshacerImportacion(r),
      });
      irA('movimientos');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo importar. No se guardó nada.');
      setOcupado(false);
    }
  }

  // ====================== PASO 1: elegir ======================
  if (paso === 'elegir') {
    return (
      <>
        <Cabecera titulo="Importar del banco" />

        <section class="tarjeta destacada">
          <p>
            <b>Sin claves ni conexiones.</b> La app lee un archivo o un texto que tú le das, aquí mismo en tu celular. Nunca te pide
            usuario ni clave del banco.
          </p>
        </section>

        <section class="tarjeta">
          <p class="etiqueta">¿A qué cuenta?</p>
          <div class="fichas">
            {cuentas.map((c) => (
              <button type="button" key={c.id} class={`ficha ${c.id === cuenta.id ? 'elegida' : ''}`} aria-pressed={c.id === cuenta.id} onClick={() => setCuentaElegida(c.id)}>
                {c.nombre}
              </button>
            ))}
          </div>
        </section>

        <section class="tarjeta">
          <p class="etiqueta">Archivo del banco (.csv)</p>
          <p class="nota">
            En la app o la página de tu banco busca <b>Movimientos</b> o <b>Extractos</b> y descarga en <b>CSV</b> (o Excel, y lo
            guardas como CSV).
          </p>
          <button class="boton" disabled={ocupado} onClick={() => selector.current?.click()}>
            {ocupado ? 'Leyendo…' : 'Elegir archivo'}
          </button>
          <input ref={selector} type="file" multiple accept=".csv,.txt,.tsv,text/csv,text/plain,.xlsx,.xls,.pdf" hidden onChange={alElegirArchivo} />
          <p class="nota">Puedes elegir varios archivos a la vez.</p>
        </section>

        <section class="tarjeta">
          <p class="etiqueta">O pega el texto</p>
          <p class="nota">
            Un SMS, una notificación, un correo o las líneas copiadas de un extracto en PDF. Si pegas varios mensajes, sepáralos con
            una línea en blanco.
          </p>
          <textarea
            class="campo campo-texto"
            rows={5}
            value={texto}
            placeholder={'Compraste $50.000 en RAPPI el 27/11/2026'}
            onInput={(e) => setTexto(e.currentTarget.value)}
          />
          <button class="boton-secundario" disabled={texto.trim() === ''} onClick={leerTextoPegado}>
            Leer el texto
          </button>
        </section>

        <section class="tarjeta">
          <p class="etiqueta">Automático con Atajos del iPhone</p>
          <p class="nota">Toque atrás, Botón de Acción y pagos con Apple Wallet: el iPhone anota y tú cargas todo junto.</p>
          <button class="boton-secundario" onClick={() => irA('atajos')}>
            Ver cómo activarlo
          </button>
        </section>

        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
      </>
    );
  }

  // ====================== PASO 2: columnas ======================
  if (paso === 'columnas') {
    const ancho = Math.max(...tabla.map((f) => f.length), 0);
    const nombreColumna = (i: number) => {
      const titulo = conEncabezado ? tabla[0]?.[i] : tabla[0]?.[i];
      return `${i + 1}${titulo ? `: ${titulo.slice(0, 22)}` : ''}`;
    };
    const opciones = (valor: number | null, alCambiar: (n: number | null) => void, etiqueta: string) => (
      <label class="etiqueta-campo">
        {etiqueta}
        <select class="campo" value={valor === null ? '' : String(valor)} onChange={(e) => alCambiar(e.currentTarget.value === '' ? null : Number(e.currentTarget.value))}>
          <option value="">— elegir —</option>
          {Array.from({ length: ancho }, (_, i) => (
            <option key={i} value={String(i)}>
              Columna {nombreColumna(i)}
            </option>
          ))}
        </select>
      </label>
    );
    const dosColumnas = mapeo.debito !== null || mapeo.credito !== null;
    const listo2 = mapeoCompleto(mapeo);

    return (
      <>
        <Cabecera titulo="¿Qué es cada columna?" />
        <p class="nota">No pude entender solo el formato. Dime cuál columna es la fecha, la descripción y el valor.</p>

        <section class="tarjeta">
          <p class="etiqueta">Así se ve tu archivo</p>
          <div class="tabla-scroll">
            <table class="vista-previa">
              <tbody>
                {tabla.slice(0, 4).map((f, i) => (
                  <tr key={i} class={i === 0 && conEncabezado ? 'titulos' : ''}>
                    {Array.from({ length: ancho }, (_, j) => (
                      <td key={j}>{f[j] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label class="casilla">
            <input type="checkbox" checked={conEncabezado} onChange={(e) => setConEncabezado(e.currentTarget.checked)} />
            La primera fila son los títulos
          </label>
        </section>

        <section class="tarjeta">
          {opciones(mapeo.fecha, (n) => setMapeo({ ...mapeo, fecha: n }), 'Fecha')}
          {opciones(mapeo.descripcion, (n) => setMapeo({ ...mapeo, descripcion: n }), 'Descripción')}

          <div class="selector" role="radiogroup" aria-label="Cómo viene el valor">
            <button role="radio" aria-checked={!dosColumnas} class={!dosColumnas ? 'elegido' : ''} onClick={() => setMapeo({ ...mapeo, debito: null, credito: null })}>
              Una columna
            </button>
            <button role="radio" aria-checked={dosColumnas} class={dosColumnas ? 'elegido' : ''} onClick={() => setMapeo({ ...mapeo, valor: null, debito: mapeo.debito ?? 0, credito: mapeo.credito ?? 0 })}>
              Débito y crédito
            </button>
          </div>
          {dosColumnas ? (
            <>
              {opciones(mapeo.debito, (n) => setMapeo({ ...mapeo, debito: n }), 'Débito (lo que sale)')}
              {opciones(mapeo.credito, (n) => setMapeo({ ...mapeo, credito: n }), 'Crédito (lo que entra)')}
            </>
          ) : (
            <>
              {opciones(mapeo.valor, (n) => setMapeo({ ...mapeo, valor: n }), 'Valor')}
              <label class="casilla">
                <input type="checkbox" checked={positivosSonGastos} onChange={(e) => setPositivos(e.currentTarget.checked)} />
                En este archivo los gastos son números positivos
              </label>
            </>
          )}
        </section>

        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
        <button class="boton" disabled={!listo2} onClick={() => armarDesdeTabla(tabla, mapeo, conEncabezado, positivosSonGastos, 'el archivo')}>
          Ver los movimientos
        </button>
        <button class="boton-secundario" onClick={volver}>
          Elegir otro archivo
        </button>
      </>
    );
  }

  // ====================== PASO 3: revisar ======================
  const seleccion = totalesSeleccion(filas);
  const saldoHoy = saldosPorCuenta(cuentas, movimientos).get(cuenta.id) ?? 0;
  const neto = efectoNeto(filas.filter((f) => f.incluir));
  const saldoDespues = mantenerSaldo ? saldoHoy : saldoHoy + neto;
  const hayDuplicados = filas.some((f) => f.duplicado !== null);
  const inciertas = filas.filter((f) => f.incierto).length;

  return (
    <>
      <Cabecera titulo="Revisa antes de importar" />
      <p class="nota">
        Encontré <b>{filas.length}</b> {filas.length === 1 ? 'movimiento' : 'movimientos'} en {origen}, para la cuenta <b>{cuenta.nombre}</b>. Desmarca los que
        no quieras. Aún no se guarda nada.
      </p>
      {notaLectura && <p class="nota">{notaLectura}</p>}
      {omitidas.length > 0 && <p class="nota">No usé: {omitidas.join('; ')}.</p>}
      {verificacion && <TarjetaCuadre v={verificacion} hayCentavos={filas.some((f) => f.exacto !== undefined && !Number.isInteger(f.exacto))} />}
      {hayDuplicados && <p class="nota">Los que ya estaban registrados vienen desmarcados.</p>}
      {inciertas > 0 && (
        <p class="nota">
          En {inciertas} no pude saber si era gasto o ingreso: revisa el botón de tipo de esas filas.
        </p>
      )}

      <section class="tarjeta">
        <p class="etiqueta">Tu saldo en {cuenta.nombre}</p>
        <div class="lectura">
          <span>Hoy</span>{' '}
          <span class="numero lectura-valor">{formatearPesos(saldoHoy)}</span>
        </div>
        <div class="lectura">
          <span>Después de importar</span>{' '}
          <span class="numero lectura-valor">{formatearPesos(saldoDespues)}</span>
        </div>
        <div class="selector" role="radiogroup" aria-label="Qué pasa con el saldo">
          <button role="radio" aria-checked={mantenerSaldo === true} class={mantenerSaldo === true ? 'elegido' : ''} onClick={() => setMantenerSaldo(true)}>
            Dejar mi saldo igual
          </button>
          <button role="radio" aria-checked={mantenerSaldo === false} class={mantenerSaldo === false ? 'elegido' : ''} onClick={() => setMantenerSaldo(false)}>
            Sumarlos al saldo
          </button>
        </div>
        <p class="nota">
          {mantenerSaldo
            ? 'Usa esta si ya pusiste tu saldo de hoy y estos movimientos ya estaban incluidos en él.'
            : 'Usa esta si son movimientos nuevos que la app todavía no tenía.'}
        </p>
      </section>

      <div class="titulo-seccion">
        <p class="etiqueta">
          {seleccion.cantidad} de {filas.length} marcados
        </p>
        <button class="enlace" onClick={invertirTodos}>
          Invertir tipos
        </button>
      </div>

      <ul class="lista-importar">
        {filas.map((f, i) => (
          <li key={f.idExterno} class={`fila-imp ${f.incluir ? '' : 'apagada'}`}>
            <label class="fila-imp-marca">
              <input type="checkbox" checked={f.incluir} aria-label={`Importar ${f.descripcion}`} onChange={(e) => cambiarFila(i, { incluir: e.currentTarget.checked })} />
            </label>
            <div class="fila-imp-cuerpo">
              <div class="fila-imp-linea">
                <span class="fila-imp-desc">{f.descripcion}</span>
                <span class={`fila-monto ${f.tipo}`}>
                  {f.tipo === 'ingreso' ? '+' : '−'}
                  {formatearPesos(f.monto)}
                </span>
              </div>
              <div class="fila-imp-etiquetas">
                <span class="fila-sub">{etiquetaDia(f.fecha, hoy)}</span>
                {f.duplicado === 'exacto' && <span class="insignia">Ya importado</span>}
                {f.duplicado === 'posible' && <span class="insignia">Posible duplicado</span>}
                {f.incierto && <span class="insignia">¿Gasto o ingreso?</span>}
                {f.aviso && <span class="insignia">{f.aviso}</span>}
              </div>
              <div class="fila-imp-controles">
                <select class="campo campo-corto" aria-label="Categoría" value={f.categoriaId ?? ''} onChange={(e) => elegirCategoria(i, e.currentTarget.value || null)}>
                  <option value="">Sin categoría</option>
                  {categoriasPara(categorias, f.tipo).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
                <button class="ficha ficha-chica" onClick={() => cambiarTipo(i)} aria-label={`Cambiar a ${f.tipo === 'gasto' ? 'ingreso' : 'gasto'}`}>
                  {f.tipo === 'gasto' ? 'Gasto' : 'Ingreso'} ⇄
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}

      <div class="barra-guardar">
        <button class="boton boton-grande" disabled={ocupado || seleccion.cantidad === 0} onClick={importar}>
          {ocupado ? 'Importando…' : seleccion.cantidad === 0 ? 'Marca al menos uno' : `Importar ${seleccion.cantidad} ${seleccion.cantidad === 1 ? 'movimiento' : 'movimientos'}`}
        </button>
        <button class="enlace enlace-bloque" onClick={volver}>
          Cancelar
        </button>
      </div>
    </>
  );
}
