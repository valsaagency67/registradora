/**
 * Aviso en Inicio cuando hay datos sin respaldar (ver `estadoRespaldo`).
 * "Más tarde" lo oculta por un día.
 */
import { useState } from 'preact/hooks';
import { useEstado } from '../datos/usarEstado';
import { estadoRespaldo } from '../dominio/respaldo';
import { leerRespaldoPospuestoHasta, posponerRecordatorioRespaldo } from '../ui/preferencias';
import { respaldarAhora } from '../ui/respaldar';

export function RecordatorioRespaldo() {
  const { ultimoRespaldo, movimientos } = useEstado();
  const [oculto, setOculto] = useState(false);

  const ahora = Date.now();
  const estado = estadoRespaldo(ultimoRespaldo, movimientos, ahora);
  if (!estado.pendiente || oculto || leerRespaldoPospuestoHasta() > ahora) return null;

  const cuantos = `${estado.sinRespaldar} ${estado.sinRespaldar === 1 ? 'movimiento' : 'movimientos'}`;
  return (
    <section class="tarjeta advertencia" role="alert">
      <p>
        <b>Respalda tus datos.</b>{' '}
        {estado.dias === null
          ? `Tienes ${cuantos} y nunca has hecho un respaldo.`
          : `Hace ${estado.dias} días que no respaldas y tienes ${cuantos} nuevos.`}
      </p>
      <button class="boton" onClick={() => void respaldarAhora()}>
        Respaldar ahora
      </button>
      <button
        class="enlace enlace-bloque"
        onClick={() => {
          posponerRecordatorioRespaldo(24);
          setOculto(true);
        }}
      >
        Más tarde
      </button>
    </section>
  );
}
