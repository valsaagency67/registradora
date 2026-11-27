/**
 * Resumen: cuánto entró, cuánto salió y cuánto te quedó en el mes, con
 * gráficas. El selector de mes de arriba (o tocar una barra) cambia todo lo
 * que hay debajo. Cada gráfica trae su vista de tabla con los mismos números.
 */
import { useState } from 'preact/hooks';
import { BarrasCategorias, porcentaje } from '../componentes/graficos/BarrasCategorias';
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
  saldoPorDia,
  serieMensual,
  soloMes,
  sumarMeses,
  totalesDelMes,
  variacion,
} from '../dominio/resumen';
import { irA } from '../ui/ruta';

const MESES_VISIBLES = 6;

export function Resumen() {
  const { listo, cuentas, movimientos, categorias } = useEstado();
  const hoy = hoyISO();
  const mesActual = mesDeFecha(hoy);
  const [mes, setMes] = useState(mesActual);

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
  const totales = totalesDelMes(movimientos, mes);
  const anterior = totalesDelMes(movimientos, sumarMeses(mes, -1));
  const cambioGastos = variacion(totales.gastos, anterior.gastos);
  const categoriasMes = gastoPorCategoria(movimientos, mes, categorias);
  const saldo = saldoPorDia(cuentas, movimientos, hoy, 30);

  const textoCambio =
    cambioGastos === null
      ? null
      : cambioGastos === 0
        ? `Igual que en ${soloMes(sumarMeses(mes, -1))}`
        : `${Math.abs(cambioGastos)} % ${cambioGastos > 0 ? 'más' : 'menos'} que en ${soloMes(sumarMeses(mes, -1))}`;

  return (
    <>
      <header class="encabezado">
        <h1>Resumen</h1>
      </header>

      {/* El filtro va arriba y manda sobre todo lo que sigue */}
      <div class="selector-mes">
        <button class="icono-boton" aria-label="Mes anterior" disabled={mes <= primerMes} onClick={() => setMes(sumarMeses(mes, -1))}>
          ‹
        </button>
        <p class="selector-mes-nombre" aria-live="polite">
          {nombreMes(mes)}
        </p>
        <button class="icono-boton" aria-label="Mes siguiente" disabled={mes >= mesActual} onClick={() => setMes(sumarMeses(mes, 1))}>
          ›
        </button>
      </div>

      <section class="tarjeta">
        {totales.movimientos === 0 ? (
          <div class="vacia">
            <p>No hay movimientos en {soloMes(mes)}.</p>
            <button class="boton" onClick={() => irA('agregar')}>
              Agregar un movimiento
            </button>
          </div>
        ) : (
          <>
            <p class="etiqueta">Ahorro de {soloMes(mes)}</p>
            <p class="cifra-grande oculta">{formatearPesos(totales.ahorro)}</p>
            <p class="nota">
              {totales.ahorro >= 0 ? 'Lo que ingresó menos lo que gastaste.' : 'Gastaste más de lo que te ingresó.'}
            </p>
            <dl class="cifras">
              <div>
                <dt>
                  <span class="leyenda-clave" style={{ background: 'var(--serie-ingresos)' }} aria-hidden="true" />
                  Ingresos
                </dt>
                <dd class="numero">{formatearPesos(totales.ingresos)}</dd>
              </div>
              <div>
                <dt>
                  <span class="leyenda-clave" style={{ background: 'var(--serie-gastos)' }} aria-hidden="true" />
                  Gastos
                </dt>
                <dd class="numero">{formatearPesos(totales.gastos)}</dd>
              </div>
            </dl>
            {textoCambio && <p class="nota">Gastos: {textoCambio}.</p>}
          </>
        )}
      </section>

      <figure class="tarjeta grafica">
        <figcaption>
          <span class="etiqueta">Ingresos y gastos</span>
          <span class="nota">Últimos {MESES_VISIBLES} meses. Toca uno para verlo arriba.</span>
        </figcaption>
        <GraficoMensual serie={serie} seleccionado={mes} alElegir={setMes} />
        <TablaDatos
          columnas={['Mes', 'Ingresos', 'Gastos', 'Ahorro']}
          filas={serie.map((p) => [nombreMes(p.mes), formatearPesos(p.ingresos), formatearPesos(p.gastos), formatearPesos(p.ingresos - p.gastos)])}
        />
      </figure>

      <figure class="tarjeta grafica">
        <figcaption>
          <span class="etiqueta">Gasto por categoría</span>
          <span class="nota">{nombreMes(mes)}</span>
        </figcaption>
        {categoriasMes.length === 0 ? (
          <p class="nota">No hay gastos en {soloMes(mes)}.</p>
        ) : (
          <>
            <BarrasCategorias filas={categoriasMes} />
            <TablaDatos
              columnas={['Categoría', 'Monto', '% del gasto']}
              filas={categoriasMes.map((f) => [f.nombre, formatearPesos(f.total), porcentaje(f.participacion)])}
            />
          </>
        )}
      </figure>

      <figure class="tarjeta grafica">
        <figcaption>
          <span class="etiqueta">Saldo total</span>
          <span class="nota">Últimos 30 días. Arrastra el dedo para ver cada día.</span>
        </figcaption>
        <GraficoSaldo puntos={saldo} />
        <TablaDatos
          columnas={['Día', 'Saldo']}
          filas={[...saldo].reverse().map((p) => [diaMes(p.fecha), formatearPesos(p.saldo)])}
        />
      </figure>
    </>
  );
}
