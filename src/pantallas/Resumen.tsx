/**
 * Resumen: una cifra grande (gastos o ingresos del mes), cómo se reparte
 * día a día y por categoría, y al final las tendencias.
 *
 * El selector de mes de arriba (o tocar una barra de la gráfica de meses)
 * cambia todo lo de abajo. Cada gráfica trae su vista de tabla.
 */
import { useState } from 'preact/hooks';
import { Dona } from '../componentes/graficos/Dona';
import { FilasCategoria, porcentaje } from '../componentes/graficos/FilasCategoria';
import { GraficoDiario } from '../componentes/graficos/GraficoDiario';
import { GraficoMensual } from '../componentes/graficos/GraficoMensual';
import { GraficoSaldo, diaMes } from '../componentes/graficos/GraficoSaldo';
import { TablaDatos } from '../componentes/graficos/TablaDatos';
import { useEstado } from '../datos/usarEstado';
import { formatearPesos } from '../dominio/dinero';
import { hoyISO } from '../dominio/fechas';
import {
  gastoPorCategoria,
  mesDeFecha,
  nombreMes,
  promedioDiario,
  saldoPorDia,
  serieMensual,
  soloMes,
  sumarMeses,
  totalPorDia,
  totalesDelMes,
  variacion,
} from '../dominio/resumen';
import type { TipoMovimiento } from '../dominio/tipos';
import { irA } from '../ui/ruta';

const MESES_VISIBLES = 6;

export function Resumen() {
  const { listo, cuentas, movimientos, categorias } = useEstado();
  const hoy = hoyISO();
  const mesActual = mesDeFecha(hoy);
  const [mes, setMes] = useState(mesActual);
  const [tipo, setTipo] = useState<TipoMovimiento>('gasto');
  const [categoriaActiva, setCategoriaActiva] = useState<string | null | undefined>(undefined);

  if (!listo) return <p class="nota centrado">Cargando…</p>;

  if (cuentas.length === 0) {
    return (
      <>
        <header class="encabezado">
          <h1>Resumen</h1>
        </header>
        <section class="tarjeta vacia">
          <p>Aquí verás tus ingresos, gastos y ahorro con gráficas.</p>
          <p class="nota">Empieza creando tus cuentas y registrando movimientos.</p>
          <button class="boton" onClick={() => irA('cuentas')}>
            Crear mis cuentas
          </button>
        </section>
      </>
    );
  }

  const serie = serieMensual(movimientos, mesActual, MESES_VISIBLES);
  const primerMes = serie[0].mes;
  const mesPrevio = sumarMeses(mes, -1);
  const totales = totalesDelMes(movimientos, mes);
  const previos = totalesDelMes(movimientos, mesPrevio);

  const esGasto = tipo === 'gasto';
  const total = esGasto ? totales.gastos : totales.ingresos;
  const totalPrevio = esGasto ? previos.gastos : previos.ingresos;
  const cambio = variacion(total, totalPrevio);

  const dias = totalPorDia(movimientos, mes, tipo);
  const promedio = promedioDiario(dias, hoy);
  const categoriasMes = gastoPorCategoria(movimientos, mes, categorias, 7, tipo);
  const saldo = saldoPorDia(cuentas, movimientos, hoy, 30);

  const elegirMes = (m: string) => {
    setMes(m);
    setCategoriaActiva(undefined);
  };
  const elegirTipo = (t: TipoMovimiento) => {
    setTipo(t);
    setCategoriaActiva(undefined);
  };

  return (
    <>
      <h1 class="solo-lectores">Resumen</h1>

      {/* El filtro va arriba y manda sobre todo lo que sigue */}
      <div class="selector-mes">
        <button class="icono-boton" aria-label="Mes anterior" disabled={mes <= primerMes} onClick={() => elegirMes(mesPrevio)}>
          ‹
        </button>
        <p class="selector-mes-nombre" aria-live="polite">
          {nombreMes(mes)}
        </p>
        <button class="icono-boton" aria-label="Mes siguiente" disabled={mes >= mesActual} onClick={() => elegirMes(sumarMeses(mes, 1))}>
          ›
        </button>
      </div>

      <div class="pastillas" role="radiogroup" aria-label="Qué ver">
        <button role="radio" aria-checked={esGasto} class={`pastilla ${esGasto ? 'activa' : ''}`} onClick={() => elegirTipo('gasto')}>
          Gastos
        </button>
        <button role="radio" aria-checked={!esGasto} class={`pastilla ${!esGasto ? 'activa' : ''}`} onClick={() => elegirTipo('ingreso')}>
          Ingresos
        </button>
      </div>

      <section class="hero">
        <p class="hero-etiqueta">
          {esGasto ? 'Gastos' : 'Ingresos'} de {soloMes(mes)}
        </p>
        <p class="cifra-grande oculta">{formatearPesos(total)}</p>
        <p class="chip">
          <span class="chip-punto" aria-hidden="true" />
          {cambio === null
            ? `Sin ${esGasto ? 'gastos' : 'ingresos'} en ${soloMes(mesPrevio)} para comparar`
            : cambio === 0
              ? `Igual que en ${soloMes(mesPrevio)}`
              : `${cambio > 0 ? '▲' : '▼'} ${Math.abs(cambio)} % frente a ${soloMes(mesPrevio)}`}
        </p>
        {totales.movimientos > 0 && (
          <p class="nota hero-detalle">
            {esGasto ? 'Ingresos' : 'Gastos'} <span class="numero">{formatearPesos(esGasto ? totales.ingresos : totales.gastos)}</span> · Ahorro{' '}
            <span class="numero">{formatearPesos(totales.ahorro)}</span>
          </p>
        )}
      </section>

      {totales.movimientos === 0 ? (
        <section class="tarjeta vacia">
          <p>No hay movimientos en {soloMes(mes)}.</p>
          <button class="boton" onClick={() => irA('agregar')}>
            Agregar un movimiento
          </button>
        </section>
      ) : total === 0 ? (
        <section class="tarjeta vacia">
          <p>No hay {esGasto ? 'gastos' : 'ingresos'} en {soloMes(mes)}.</p>
        </section>
      ) : (
        <>
          <figure class="tarjeta grafica">
            <figcaption>
              <span class="etiqueta">Día a día</span>
              <span class="nota">Toca o arrastra para ver un día.</span>
            </figcaption>
            <GraficoDiario puntos={dias} promedio={promedio} hoy={hoy} />
            <TablaDatos columnas={['Día', esGasto ? 'Gastos' : 'Ingresos']} filas={dias.map((d) => [diaMes(d.fecha), formatearPesos(d.total)])} />
          </figure>

          <figure class="tarjeta grafica">
            <figcaption>
              <span class="etiqueta">Por categoría</span>
              <span class="nota">Toca una para resaltarla.</span>
            </figcaption>
            <Dona filas={categoriasMes} titulo={nombreMes(mes)} total={total} activa={categoriaActiva} alElegir={setCategoriaActiva} />
            <FilasCategoria filas={categoriasMes} activa={categoriaActiva} alElegir={setCategoriaActiva} />
            <TablaDatos
              columnas={['Categoría', 'Movimientos', 'Monto', '% del total']}
              filas={categoriasMes.map((f) => [f.nombre, String(f.cantidad), formatearPesos(f.total), porcentaje(f.participacion)])}
            />
          </figure>
        </>
      )}

      <h2 class="titulo-suelto">Tendencias</h2>

      <figure class="tarjeta grafica">
        <figcaption>
          <span class="etiqueta">Ingresos y gastos</span>
          <span class="nota">Últimos {MESES_VISIBLES} meses. Toca uno para verlo arriba.</span>
        </figcaption>
        <GraficoMensual serie={serie} seleccionado={mes} alElegir={elegirMes} />
        <TablaDatos
          columnas={['Mes', 'Ingresos', 'Gastos', 'Ahorro']}
          filas={serie.map((p) => [nombreMes(p.mes), formatearPesos(p.ingresos), formatearPesos(p.gastos), formatearPesos(p.ingresos - p.gastos)])}
        />
      </figure>

      <figure class="tarjeta grafica">
        <figcaption>
          <span class="etiqueta">Saldo total</span>
          <span class="nota">Últimos 30 días. Arrastra el dedo para ver cada día.</span>
        </figcaption>
        <GraficoSaldo puntos={saldo} />
        <TablaDatos columnas={['Día', 'Saldo']} filas={[...saldo].reverse().map((p) => [diaMes(p.fecha), formatearPesos(p.saldo)])} />
      </figure>
    </>
  );
}
