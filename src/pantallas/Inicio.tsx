/**
 * Inicio: una cifra grande (lo que tienes), cómo vas este mes, tus cuentas y
 * tus últimos movimientos por día.
 */
import { useState } from 'preact/hooks';
import { GraficoDiario } from '../componentes/graficos/GraficoDiario';
import { ListaPorDia } from '../componentes/ListaPorDia';
import { RecordatorioRespaldo } from '../componentes/RecordatorioRespaldo';
import { useEstado } from '../datos/usarEstado';
import { formatearPesos } from '../dominio/dinero';
import { hoyISO } from '../dominio/fechas';
import { ordenarMovimientos } from '../dominio/movimientos';
import { mesDeFecha, nombreMes, promedioDiario, soloMes, sumarMeses, totalPorDia, totalesDelMes, variacion } from '../dominio/resumen';
import { saldosPorCuenta } from '../dominio/saldos';
import { guardarModoPrivado, leerModoPrivado } from '../ui/preferencias';
import { irA } from '../ui/ruta';
import { esIOS, estaInstalada } from '../ui/sistema';

export function Inicio() {
  const { listo, guardadoSeguro, cuentas, movimientos, categorias } = useEstado();
  const [privado, setPrivado] = useState(leerModoPrivado);

  if (!listo) return <p class="nota centrado">Cargando…</p>;

  const hoy = hoyISO();
  const saldos = saldosPorCuenta(cuentas, movimientos);
  const total = [...saldos.values()].reduce((suma, s) => suma + s, 0);
  const recientes = ordenarMovimientos(movimientos).slice(0, 8);

  const mes = mesDeFecha(hoy);
  const esteMes = totalesDelMes(movimientos, mes);
  const mesAnterior = sumarMeses(mes, -1);
  const cambio = variacion(esteMes.gastos, totalesDelMes(movimientos, mesAnterior).gastos);
  const diasDelMes = totalPorDia(movimientos, mes, 'gasto');

  return (
    <>
      <h1 class="solo-lectores">Registradora</h1>
      <header class="hero">
        <p class="hero-etiqueta">Disponible</p>
        <p class="cifra-grande oculta">{formatearPesos(total)}</p>
        {cuentas.length > 0 && esteMes.movimientos > 0 && (
          <p class="chip">
            <span class="chip-punto" aria-hidden="true" />
            {cambio === null
              ? `Gastos de ${soloMes(mes)}: ${formatearPesos(esteMes.gastos)}`
              : cambio === 0
                ? `Gastos igual que en ${soloMes(mesAnterior)}`
                : `${cambio > 0 ? '▲' : '▼'} ${Math.abs(cambio)} % de gastos frente a ${soloMes(mesAnterior)}`}
          </p>
        )}
        {cuentas.length > 0 && (
          <button
            class="enlace enlace-centro"
            aria-pressed={privado}
            onClick={() => {
              setPrivado(!privado);
              guardarModoPrivado(!privado);
            }}
          >
            {privado ? 'Mostrar montos' : 'Ocultar montos'}
          </button>
        )}
      </header>

      {/* Las barras de cada día, lo primero que se ve después de la cifra */}
      {cuentas.length > 0 && esteMes.gastos > 0 && (
        <section class="grafica-suelta" aria-label={`Gastos de ${nombreMes(mes)}, día a día`}>
          <GraficoDiario puntos={diasDelMes} promedio={promedioDiario(diasDelMes, hoy)} hoy={hoy} />
        </section>
      )}

      {!guardadoSeguro && (
        <section class="tarjeta advertencia" role="alert">
          <p>
            <b>Tus datos no se están guardando.</b> Este navegador no permite guardarlos (¿navegación privada?). Ábrela
            desde el ícono de la pantalla de inicio.
          </p>
        </section>
      )}

      <RecordatorioRespaldo />

      {cuentas.length === 0 ? (
        <section class="tarjeta vacia">
          <p>Empieza creando tus cuentas.</p>
          <p class="nota">Con el saldo que tienes hoy en cada una.</p>
          <button class="boton" onClick={() => irA('cuentas')}>
            Crear mis cuentas
          </button>
        </section>
      ) : (
        <>
          <div class="acciones-rapidas">
            <button class="pastilla" onClick={() => irA('rapido')}>
              <IconoMicrofono /> Decir o escribir un movimiento
            </button>
          </div>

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
        </>
      )}

      {recientes.length > 0 && (
        <>
          <div class="titulo-seccion titulo-suelto">
            <p class="etiqueta">Últimos movimientos</p>
            <button class="enlace" onClick={() => irA('movimientos')}>
              Ver todos
            </button>
          </div>
          <ListaPorDia movimientos={recientes} cuentas={cuentas} categorias={categorias} hoy={hoy} />
        </>
      )}

      {!estaInstalada() && <ComoInstalar />}
    </>
  );
}

function IconoMicrofono() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

/** Instrucciones para instalar, según el celular. */
function ComoInstalar() {
  return (
    <details class="tarjeta destacada instalar">
      <summary class="etiqueta">Instalar en la pantalla de inicio</summary>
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
    </details>
  );
}
