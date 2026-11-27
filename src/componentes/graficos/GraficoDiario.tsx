/**
 * Un día, una barra: cuánto gastaste (o ingresó) cada día del mes.
 * Barras delgadas y sobrias, con una línea de promedio. Toca o arrastra el dedo
 * para leer un día; con teclado: flechas, Inicio y Fin.
 */
import { useRef, useState } from 'preact/hooks';
import { formatearCompacto, formatearPesos } from '../../dominio/dinero';
import { maximoRedondo, nombreMesCorto, type PuntoDia } from '../../dominio/resumen';

interface Props {
  puntos: PuntoDia[];
  promedio: number;
  /** Los días después de hoy no tienen barra. */
  hoy: string;
}

const W = 340;
const H = 168;
const IZQ = 8;
const DER = 46; // espacio para los números del eje, a la derecha
const ARRIBA = 14;
const ABAJO = 22;

const diaCorto = (iso: string) => `${Number(iso.slice(8))} ${nombreMesCorto(iso.slice(0, 7))}`;

export function GraficoDiario({ puntos, promedio, hoy }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [activo, setActivo] = useState<number | null>(null);
  const n = puntos.length;

  const tope = maximoRedondo(Math.max(0, ...puntos.map((p) => p.total)));
  const altoPlano = H - ARRIBA - ABAJO;
  const anchoPlano = W - IZQ - DER;
  const ranura = anchoPlano / n;
  const ancho = Math.max(3, Math.min(8, ranura * 0.55)); // delgadas: nunca más de 8 px
  const base = ARRIBA + altoPlano;
  const yDe = (v: number) => base - (v / tope) * altoPlano;
  const xCentro = (i: number) => IZQ + ranura * i + ranura / 2;

  function desdePuntero(e: PointerEvent) {
    const caja = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - caja.left) / caja.width) * W;
    setActivo(Math.max(0, Math.min(n - 1, Math.floor((x - IZQ) / ranura))));
  }

  function teclas(e: KeyboardEvent) {
    const actual = activo ?? n - 1;
    const paso = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (paso) setActivo(Math.max(0, Math.min(n - 1, actual + paso)));
    else if (e.key === 'Home') setActivo(0);
    else if (e.key === 'End') setActivo(n - 1);
    else return;
    e.preventDefault();
  }

  const p = activo === null ? null : puntos[activo];
  const marcasX = [0, 7, 14, 21, n - 1].filter((v, i, a) => v < n && a.indexOf(v) === i);
  // Los números del eje no deben pisarse: si el promedio queda pegado al tope o al cero, se omiten.
  const mostrarTope = Math.abs(yDe(tope) - yDe(promedio)) > 13;
  const mostrarCero = promedio <= 0 || Math.abs(base - yDe(promedio)) > 13;

  return (
    <>
      <p class="lectura" aria-live="polite">
        <span class="lectura-fecha">{p ? diaCorto(p.fecha) : 'Promedio por día'}</span>{' '}
        <span class="lectura-valor numero">{formatearPesos(p ? p.total : promedio)}</span>
      </p>

      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} class="grafico" role="group" aria-label="Total de cada día del mes">
        <line x1={IZQ} x2={W - DER} y1={base} y2={base} class="graf-rejilla" />
        {promedio > 0 && (
          <>
            <line x1={IZQ} x2={W - DER} y1={yDe(promedio)} y2={yDe(promedio)} class="graf-promedio" />
            <text x={W - DER + 6} y={yDe(promedio) + 4} class="graf-texto oculta-svg">
              {formatearCompacto(promedio)}
            </text>
          </>
        )}
        {mostrarTope && (
          <text x={W - DER + 6} y={yDe(tope) + 4} class="graf-texto oculta-svg">
            {formatearCompacto(tope)}
          </text>
        )}
        {mostrarCero && (
          <text x={W - DER + 6} y={base + 4} class="graf-texto oculta-svg">
            $ 0
          </text>
        )}

        {puntos.map((d, i) => {
          if (d.total <= 0 || d.fecha > hoy) return null;
          const alto = Math.max(2, (d.total / tope) * altoPlano);
          const x = xCentro(i) - ancho / 2;
          return <rect key={d.fecha} x={x} y={base - alto} width={ancho} height={alto} rx={Math.min(2.5, ancho / 2)} class={i === activo ? 'barra-dia activa' : 'barra-dia'} />;
        })}

        {marcasX.map((i) => (
          <text key={i} x={xCentro(i)} y={H - 6} text-anchor="middle" class="graf-texto">
            {i + 1}
          </text>
        ))}
        {activo !== null && <line x1={xCentro(activo)} x2={xCentro(activo)} y1={ARRIBA} y2={base} class="graf-guia" />}

        <rect
          x={IZQ}
          y={0}
          width={anchoPlano}
          height={H}
          class="graf-superposicion"
          tabindex={0}
          role="slider"
          aria-label="Día del mes"
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={(activo ?? n - 1) + 1}
          aria-valuetext={p ? `${diaCorto(p.fecha)}: ${formatearPesos(p.total)}` : 'Promedio por día'}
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
