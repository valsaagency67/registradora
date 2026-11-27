/**
 * Acciones de respaldo y exportación que se disparan desde un botón.
 * Cada función empieza llamando directamente a `compartirArchivo` (sin
 * esperas antes) para que iOS permita abrir la hoja de compartir.
 */
import { datosActuales, marcarRespaldoHecho, obtenerEstado } from '../datos/estado';
import { cuentasACSV, movimientosACSV, nombreArchivoCSV } from '../dominio/csv';
import { hoyISO } from '../dominio/fechas';
import { crearRespaldo, nombreArchivoRespaldo, serializarRespaldo } from '../dominio/respaldo';
import { saldosPorCuenta } from '../dominio/saldos';
import { mostrarAviso } from './aviso';
import { compartirArchivo } from './compartir';

/** Guarda todos tus datos en un archivo JSON (por la hoja de compartir). */
export async function respaldarAhora(): Promise<void> {
  // Si los datos aún no cargaron, el respaldo saldría vacío y quedaría marcado como hecho.
  if (!obtenerEstado().listo) return mostrarAviso('Espera un momento: tus datos todavía están cargando.');
  const respaldo = crearRespaldo(datosActuales(), new Date());
  const resultado = await compartirArchivo(
    nombreArchivoRespaldo(hoyISO()),
    serializarRespaldo(respaldo),
    'application/json',
  );
  if (resultado === 'cancelado') return mostrarAviso('Respaldo cancelado. Tus datos siguen sin respaldar.');

  await marcarRespaldoHecho(Date.parse(respaldo.exportadoEn));
  mostrarAviso(
    resultado === 'compartido'
      ? 'Respaldo listo. Confirma que lo guardaste en Archivos o en Drive.'
      : 'Respaldo descargado. Guárdalo en un lugar seguro.',
  );
}

/** Exporta una hoja de cálculo (CSV) para Excel o Google Sheets. */
export async function exportarCSV(que: 'movimientos' | 'cuentas'): Promise<void> {
  const { listo, cuentas, movimientos, categorias } = obtenerEstado();
  if (!listo) return mostrarAviso('Espera un momento: tus datos todavía están cargando.');
  const contenido =
    que === 'movimientos'
      ? movimientosACSV(movimientos, cuentas, categorias)
      : cuentasACSV(cuentas, saldosPorCuenta(cuentas, movimientos));
  const resultado = await compartirArchivo(nombreArchivoCSV(que, hoyISO()), contenido, 'text/csv');
  if (resultado === 'descargado') mostrarAviso('Archivo descargado');
}
