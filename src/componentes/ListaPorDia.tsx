/**
 * Movimientos agrupados por día: arriba el día y cuánto cambió ese día, y
 * debajo las filas. Se usa en Inicio y en Movimientos.
 */
import type { Categoria, Cuenta, Movimiento } from '../dominio/tipos';
import { formatearPesos } from '../dominio/dinero';
import { etiquetaDia } from '../dominio/fechas';
import { agruparPorDia } from '../dominio/movimientos';
import { efectoEnSaldo } from '../dominio/saldos';
import { FilaMovimiento } from './FilaMovimiento';

interface Props {
  movimientos: Movimiento[];
  cuentas: Cuenta[];
  categorias: Categoria[];
  hoy: string;
}

export function ListaPorDia({ movimientos, cuentas, categorias, hoy }: Props) {
  const nombreCuenta = new Map(cuentas.map((c) => [c.id, c.nombre]));
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));

  return (
    <>
      {agruparPorDia(movimientos).map((g) => {
        const neto = g.movimientos.reduce((s, m) => s + efectoEnSaldo(m), 0);
        return (
          <section class="grupo-dia" key={g.fecha}>
            <div class="dia-cabecera">
              <span>{etiquetaDia(g.fecha, hoy)}</span>
              <span class="numero">
                {neto > 0 ? '+' : neto < 0 ? '−' : ''}
                {formatearPesos(Math.abs(neto))}
              </span>
            </div>
            <div class="tarjeta">
              <ul class="lista-simple">
                {g.movimientos.map((m) => (
                  <FilaMovimiento
                    key={m.id}
                    movimiento={m}
                    hoy={hoy}
                    ocultarFecha
                    nombreCuenta={nombreCuenta.get(m.cuentaId) ?? 'Cuenta eliminada'}
                    nombreCategoria={m.categoriaId ? (nombreCategoria.get(m.categoriaId) ?? null) : null}
                  />
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </>
  );
}
