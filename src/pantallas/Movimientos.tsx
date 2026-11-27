/**
 * Todos los movimientos, agrupados por día. Toca uno para eliminarlo.
 * (Filtros y edición llegan en la etapa 3.)
 */
import { FilaMovimiento } from '../componentes/FilaMovimiento';
import { useEstado } from '../datos/usarEstado';
import { etiquetaDia, hoyISO } from '../dominio/fechas';
import { agruparPorDia } from '../dominio/movimientos';
import { irA } from '../ui/ruta';

export function Movimientos() {
  const { listo, cuentas, categorias, movimientos } = useEstado();
  if (!listo) return <p class="nota centrado">Cargando…</p>;

  const hoy = hoyISO();
  const nombreCuenta = new Map(cuentas.map((c) => [c.id, c.nombre]));
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const grupos = agruparPorDia(movimientos);

  return (
    <>
      <header class="encabezado">
        <h1>Movimientos</h1>
      </header>

      <button class="boton-secundario boton-importar" onClick={() => irA('importar')}>
        Importar del banco
      </button>

      {grupos.length === 0 ? (
        <section class="tarjeta vacia">
          <p>Aún no hay movimientos.</p>
          <button class="boton" onClick={() => irA('agregar')}>
            Agregar el primero
          </button>
        </section>
      ) : (
        grupos.map((g) => (
          <section class="tarjeta" key={g.fecha}>
            <p class="etiqueta">{etiquetaDia(g.fecha, hoy)}</p>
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
          </section>
        ))
      )}
    </>
  );
}
