/**
 * Entregar un archivo al usuario.
 *
 * En iPhone y Android abre la hoja de compartir del sistema (Guardar en
 * Archivos / iCloud Drive, Google Drive, WhatsApp, correo, AirDrop...). Si el
 * navegador no la tiene (p. ej. un computador), descarga el archivo.
 *
 * IMPORTANTE: debe llamarse directamente desde el toque de un botón, sin
 * esperas antes (iOS exige que la hoja de compartir salga de un toque reciente).
 */

export type ResultadoCompartir = 'compartido' | 'descargado' | 'cancelado';

export async function compartirArchivo(nombre: string, contenido: string, tipoMime: string): Promise<ResultadoCompartir> {
  const archivo = new File([contenido], nombre, { type: tipoMime });

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return 'compartido';
    } catch (e) {
      // Tocar "Cancelar" en la hoja de compartir no es un error.
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado';
      // Cualquier otro fallo: se intenta la descarga directa.
    }
  }

  descargar(archivo);
  return 'descargado';
}

function descargar(archivo: File): void {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
