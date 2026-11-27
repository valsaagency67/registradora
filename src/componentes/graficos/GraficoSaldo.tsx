/**
 * Saldo total día a día (últimos 30 días): línea de 2 px con un velo suave
 * debajo. Pon el dedo (o el cursor) sobre la gráfica y arrástralo: la lectura
 * de arriba muestra el saldo de ese día. Con teclado: flechas, Inicio y Fin.
 */
import { useRef, useState } from 'preact/hooks';
import { formatearCompacto, formatearPesos } from '../../dominio/dinero';
import { nombreMesCorto, type PuntoSaldo } from '../../dominio/resumen';

interface Props {
  puntos: PuntoSaldo[];
}

const W = 340;
const H = 150;
const IZQ = 48;
const DER = 10;
const ARRIBA = 12;
const ABAJO = 24;

export const diaMes = (iso: string) => `${Number(iso.slice(8))} ${nombreMesCorto(iso.slice(0, 7))}`;

export function GraficoSaldo({ puntos }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [activo, setActivo] = useState<number | null>(null);
  const n = puntos.length;
  const indice = activo ?? n - 1;

  const saldos = puntos.map((p) => p.saldo);
  const min = Math.min(...saldos);
  const max = Math.max(...saldos);
  // Un pequeño margen arriba y abajo para que la línea no pegue con los bordes.
  const margen = max === min ? Math.max(1_000, Math.abs(max) * 0.05) : (max - min) * 0.12;
  const bajo = min - margen;
  const alto = max + margen;

  const altoPlano = H - ARRIBA - ABAJO;
  const anchoPlano = W - IZQ - DER;
  const base = ARRIBA + altoPlano;
  const x = (i: number) => IZQ + (n === 1 ? anchoPlano / 2 : (i / (n - 1)) * anchoPlano);
  const y = (v: number) => base - ((v - bajo) / (alto - bajo)) * altoPlano;

  const linea = puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.saldo).toFixed(1)}`).join('');
  const area = `${linea}L${x(n - 1).toFixed(1)} ${base}L${x(0).toFixed(1)} ${base}Z`;

  function desdePuntero(e: PointerEvent) {
    const caja = svg.current!.getBoundingClientRect();
    const xv = ((e.clientX - caja.left) / caja.width) * W;
    const i = Math.round(((xv - IZQ) / anchoPlano) * (n - 1));
    setActivo(Math.max(0, Math.min(n - 1, i)));
  }

  function teclas(e: KeyboardEvent) {
    const paso = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (paso) setActivo(Math.max(0, Math.min(n - 1, indice + paso)));
    else if (e.key === 'Home') setActivo(0);
    else if (e.key === 'End') setActivo(n - 1);
    else return;
    e.preventDefault();
  }

  const p = puntos[indice];
  const marcas = min === max ? [min] : [min, max];

  return (
    <>
      <p class="lectura" aria-live="polite">
        <span class="lectura-valor numero">{formatearPesos(p.saldo)}</span>{' '}
        <span class="lectura-fecha">
          {diaMes(p.fecha)}
          {indice === n - 1 ? ' · hoy' : ''}
        </span>
      </p>

      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} class="grafico" role="group" aria-label="Saldo total de los últimos 30 días">
        {marcas.map((v) => (
          <g key={v}>
            <line x1={IZQ} x2={W - DER} y1={y(v)} y2={y(v)} class="graf-rejilla" />
            <text x={IZQ - 6} y={y(v) + 4} text-anchor="end" class="graf-texto oculta-svg">
              {formatearCompacto(v)}
            </text>
          </g>
        ))}

        <path d={area} class="saldo-area" />
        <path d={linea} class="saldo-linea" />

        <text x={IZQ} y={H - 7} text-anchor="start" class="graf-texto">
          {diaMes(puntos[0].fecha)}
        </text>
        <text x={W - DER} y={H - 7} text-anchor="end" class="graf-texto">
          {diaMes(puntos[n - 1].fecha)}
        </text>

        {activo !== null && <line x1={x(indice)} x2={x(indice)} y1={ARRIBA} y2={base} class="graf-guia" />}
        {/* El punto lleva un anillo del color de la tarjeta para leerse sobre la línea */}
        <circle cx={x(indice)} cy={y(p.saldo)} r={4} class="saldo-punto" />

        <rect
          x={IZQ - 8}
          y={0}
          width={anchoPlano + 16}
          height={H}
          class="graf-superposicion"
          tabIndex={0}
          role="slider"
          aria-label="Saldo por día"
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={indice}
          aria-valuetext={`${diaMes(p.fecha)}: ${formatearPesos(p.saldo)}`}
          onPointerDown={desdePuntero}
          onPointerMove={(e: PointerEvent) => (e.pointerType === 'mouse' || e.buttons) && desdePuntero(e)}
          onPointerLeave={(e: PointerEvent) => e.pointerType === 'mouse' && setActivo(null)}
          onKeyDown={teclas}
          onBlur={() => setActivo(null)}
        />
      </svg>
    </>
  );
}
