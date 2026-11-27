/**
 * Todos los movimientos, agrupados por día. Toca uno para ponerle categoría,
 * corregirlo o eliminarlo. (Los filtros llegan más adelante.)
 */
import { ListaPorDia } from '../componentes/ListaPorDia';
import { useEstado } from '../datos/usarEstado';
import { hoyISO } from '../dominio/fechas';
import { irA } from '../ui/ruta';

export function Movimientos() {
  const { listo, cuentas, categorias, movimientos } = useEstado();
  if (!listo) return <p class="nota centrado">Cargando…</p>;

  return (
    <>
      <header class="encabezado">
        <h1>Movimientos</h1>
      </header>

      <button class="boton-secundario boton-importar" onClick={() => irA('importar')}>
        Importar del banco
      </button>

      {movimientos.length === 0 ? (
        <section class="tarjeta vacia">
          <p>Aún no hay movimientos.</p>
          <button class="boton" onClick={() => irA('agregar')}>
            Agregar el primero
          </button>
        </section>
      ) : (
        <ListaPorDia movimientos={movimientos} cuentas={cuentas} categorias={categorias} hoy={hoyISO()} />
      )}
    </>
  );
}
