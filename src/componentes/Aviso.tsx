/** Mensaje breve sobre la barra inferior, con acción opcional (Deshacer). */
import { cerrarAviso, useAviso } from '../ui/aviso';

export function AvisoEnPantalla() {
  const aviso = useAviso();
  if (!aviso) return null;
  return (
    <div class="aviso" role="status">
      <span>{aviso.texto}</span>
      {aviso.accion && (
        <button
          class="aviso-accion"
          onClick={() => {
            aviso.accion!.alPulsar();
            cerrarAviso();
          }}
        >
          {aviso.accion.texto}
        </button>
      )}
    </div>
  );
}
