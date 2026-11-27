/**
 * Inicio: cuánto tienes en total, en cada cuenta y tus últimos movimientos.
 */
import { useState } from 'preact/hooks';
import { FilaMovimiento } from '../componentes/FilaMovimiento';
import { RecordatorioRespaldo } from '../componentes/RecordatorioRespaldo';
import { useEstado } from '../datos/usarEstado';
import { formatearPesos } from '../dominio/dinero';
import { hoyISO } from '../dominio/fechas';
import { ordenarMovimientos } from '../dominio/movimientos';
import { saldosPorCuenta } from '../dominio/saldos';
import { guardarModoPrivado, leerModoPrivado } from '../ui/preferencias';
import { irA } from '../ui/ruta';
import { esIOS, estaInstalada } from '../ui/sistema';

export function Inicio() {
  const { listo, guardadoSeguro, cuentas, movimientos, categorias } = useEstado();
  const [privado, setPrivado] = useState(leerModoPrivado);

  if (!listo) return <p class="nota centrado">Cargando…</p>;

  const saldos = saldosPorCuenta(cuentas, movimientos);
  const total = [...saldos.values()].reduce((suma, s) => suma + s, 0);
  const recientes = ordenarMovimientos(movimientos).slice(0, 5);
  const nombreCuenta = new Map(cuentas.map((c) => [c.id, c.nombre]));
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const hoy = hoyISO();

  return (
    <>
      <header class="encabezado">
        <h1>Registradora</h1>
      </header>

      {!guardadoSeguro && (
        <section class="tarjeta advertencia" role="alert">
          <p>
            <b>Tus datos no se están guardando.</b> Este navegador no permite guardarlos (¿navegación privada?). Ábrela
            desde el ícono de la pantalla de inicio.
          </p>
        </section>
      )}

      <RecordatorioRespaldo />

      {!estaInstalada() && <ComoInstalar />}

      <section class="tarjeta">
        <div class="titulo-seccion">
          <p class="etiqueta">Disponible</p>
          <button
            class="enlace"
            aria-pressed={privado}
            onClick={() => {
              setPrivado(!privado);
              guardarModoPrivado(!privado);
            }}
          >
            {privado ? 'Mostrar montos' : 'Ocultar montos'}
          </button>
        </div>
        <p class="cifra-grande oculta">{formatearPesos(total)}</p>
        <p class="nota">
          {cuentas.length === 0
            ? 'Suma de tus cuentas (Nu, Nequi, efectivo…).'
            : `Suma de ${cuentas.length} ${cuentas.length === 1 ? 'cuenta' : 'cuentas'}.`}
        </p>
      </section>

      {cuentas.length > 0 && (
        <button class="boton-secundario boton-decir" onClick={() => irA('rapido')}>
          Decir o escribir un movimiento
        </button>
      )}

      {cuentas.length === 0 ? (
        <section class="tarjeta vacia">
          <p>Empieza creando tus cuentas.</p>
          <p class="nota">Con el saldo que tienes hoy en cada una.</p>
          <button class="boton" onClick={() => irA('cuentas')}>
            Crear mis cuentas
          </button>
        </section>
      ) : (
        <section class="tarjeta">
          <div class="titulo-seccion">
            <p class="etiqueta">Cuentas</p>
            <button class="enlace" onClick={() => irA('cuentas')}>
              Editar
            </button>
          </div>
          <ul class="lista-simple">
            {cuentas.map((c) => (
              <li key={c.id} class="fila-cuenta">
                <span>{c.nombre}</span>
                <span class="numero">{formatearPesos(saldos.get(c.id) ?? 0)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recientes.length > 0 && (
        <section class="tarjeta">
          <div class="titulo-seccion">
            <p class="etiqueta">Últimos movimientos</p>
            <button class="enlace" onClick={() => irA('movimientos')}>
              Ver todos
            </button>
          </div>
          <ul class="lista-simple">
            {recientes.map((m) => (
              <FilaMovimiento
                key={m.id}
                movimiento={m}
                hoy={hoy}
                nombreCuenta={nombreCuenta.get(m.cuentaId) ?? 'Cuenta eliminada'}
                nombreCategoria={m.categoriaId ? (nombreCategoria.get(m.categoriaId) ?? null) : null}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Instrucciones para instalar, según el celular. */
function ComoInstalar() {
  return (
    <section class="tarjeta destacada">
      <p class="etiqueta">Instala la app</p>
      {esIOS() ? (
        <ol class="pasos">
          <li>
            Abre esta página en <b>Safari</b>.
          </li>
          <li>
            Toca <b>Compartir</b> (el cuadro con la flecha ↑).
          </li>
          <li>
            Elige <b>Agregar a inicio</b> y luego <b>Agregar</b>.
          </li>
          <li>
            Usa siempre el ícono <b>Registradora</b>: en iPhone, la app instalada y Safari guardan datos por separado.
          </li>
        </ol>
      ) : (
        <ol class="pasos">
          <li>
            Abre el menú <b>⋮</b> de Chrome.
          </li>
          <li>
            Toca <b>Instalar app</b> (o <b>Agregar a pantalla principal</b>).
          </li>
          <li>
            Mantén presionado el ícono para ver el atajo <b>Agregar gasto</b>.
          </li>
        </ol>
      )}
    </section>
  );
}
