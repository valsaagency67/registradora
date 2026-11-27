/**
 * Ingresos y gastos de los últimos meses: barras agrupadas.
 *
 * Cada mes es un botón (toca, o Tab + Enter) que lo elige para el resumen de
 * arriba. Reglas de las barras: delgadas (15 px), con la punta redondeada de
 * 4 px y la base recta, 2 px de aire entre barras vecinas, líneas de guía
 * finas y sueltas. Los textos usan el color de texto, nunca el de la serie.
 */
import { formatearCompacto, formatearPesos } from '../../dominio/dinero';
import { maximoRedondo, nombreMes, nombreMesCorto, type Mes, type PuntoMes } from '../../dominio/resumen';

interface Props {
  serie: PuntoMes[];
  seleccionado: Mes;
  alElegir: (mes: Mes) => void;
}

// Medidas del dibujo (la gráfica se escala al ancho de la pantalla).
const W = 340;
const H = 196;
const IZQ = 48; // espacio para los números del eje
const DER = 6;
const ARRIBA = 10;
const ABAJO = 24; // espacio para los nombres de los meses
const ANCHO_BARRA = 15;
const SEPARACION = 2;
const RADIO = 4;

/** Barra con la punta de arriba redondeada y la base recta. */
function barra(x: number, base: number, alto: number): string {
  const y = base - alto;
  const r = Math.min(RADIO, ANCHO_BARRA / 2, alto);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + ANCHO_BARRA - r}Q${x + ANCHO_BARRA} ${y} ${x + ANCHO_BARRA} ${y + r}V${base}Z`;
}

export function GraficoMensual({ serie, seleccionado, alElegir }: Props) {
  const tope = maximoRedondo(Math.max(0, ...serie.flatMap((p) => [p.ingresos, p.gastos])));
  const altoPlano = H - ARRIBA - ABAJO;
  const ranura = (W - IZQ - DER) / serie.length;
  const anchoGrupo = ANCHO_BARRA * 2 + SEPARACION;
  const base = ARRIBA + altoPlano;
  const yDe = (v: number) => base - (v / tope) * altoPlano;
  // Un monto mayor que cero siempre se ve, aunque sea muy pequeño frente al resto.
  const altoDe = (v: number) => (v <= 0 ? 0 : Math.max(2, (v / tope) * altoPlano));

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} class="grafico" role="group" aria-label="Ingresos y gastos por mes. Toca un mes para elegirlo.">
        {[0, tope / 2, tope].map((v) => (
          <g key={v}>
            <line x1={IZQ} x2={W - DER} y1={yDe(v)} y2={yDe(v)} class="graf-rejilla" />
            <text x={IZQ - 6} y={yDe(v) + 4} text-anchor="end" class="graf-texto oculta-svg">
              {formatearCompacto(v)}
            </text>
          </g>
        ))}

        {serie.map((p, i) => {
          const x0 = IZQ + i * ranura;
          const xg = x0 + (ranura - anchoGrupo) / 2;
          const elegido = p.mes === seleccionado;
          const descripcion = `${nombreMes(p.mes)}: ingresos ${formatearPesos(p.ingresos)}, gastos ${formatearPesos(p.gastos)}`;
          return (
            <g
              key={p.mes}
              class="grupo-mes"
              role="button"
              tabindex={0}
              aria-pressed={elegido}
              aria-label={descripcion}
              onClick={() => alElegir(p.mes)}
              onKeyDown={(e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  alElegir(p.mes);
                }
              }}
            >
              <title>{descripcion}</title>
              {elegido && <rect x={x0 + 2} y={ARRIBA - 6} width={ranura - 4} height={H - ARRIBA + 2} rx={8} class="graf-seleccion" />}
              {p.ingresos > 0 && <path d={barra(xg, base, altoDe(p.ingresos))} class="barra-ingresos" />}
              {p.gastos > 0 && <path d={barra(xg + ANCHO_BARRA + SEPARACION, base, altoDe(p.gastos))} class="barra-gastos" />}
              <text x={x0 + ranura / 2} y={H - 7} text-anchor="middle" class={elegido ? 'graf-texto graf-texto-fuerte' : 'graf-texto'}>
                {nombreMesCorto(p.mes)}
              </text>
              {/* Zona de toque: toda la columna del mes, mucho más grande que las barras */}
              <rect x={x0} y={0} width={ranura} height={H} class="graf-toque" />
            </g>
          );
        })}
      </svg>

      <ul class="leyenda" aria-label="Leyenda">
        <li>
          <span class="leyenda-clave" style={{ background: 'var(--serie-ingresos)' }} aria-hidden="true" />
          Ingresos
        </li>
        <li>
          <span class="leyenda-clave" style={{ background: 'var(--serie-gastos)' }} aria-hidden="true" />
          Gastos
        </li>
      </ul>
    </>
  );
}
