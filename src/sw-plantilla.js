/**
 * Service worker de Registradora (plantilla).
 *
 * Qué hace, en simple:
 * 1. La primera vez que abres la app, guarda en el celular una copia de todos
 *    sus archivos (no tus datos: los datos van aparte, en IndexedDB).
 * 2. Las siguientes veces abre esa copia al instante, con o sin internet.
 * 3. Cuando publicamos una versión nueva, la descarga en segundo plano y avisa
 *    a la app para que puedas recargar.
 *
 * Al construir, Vite reemplaza las marcas de versión y archivos (ver vite.config.ts).
 */
const VERSION = '@@VERSION@@';
const CACHE = `registradora-${VERSION}`;
const ARCHIVOS = /* @@ARCHIVOS@@ */ [];

/**
 * Descarga SIEMPRE desde internet (cache: 'reload'), saltándose la memoria
 * temporal del navegador. GitHub Pages deja guardada la página principal 10
 * minutos: sin esto, dos publicaciones seguidas dejaban una página principal
 * vieja apuntando a archivos que ya no existen (pantalla en blanco).
 */
async function descargar(ruta) {
  const respuesta = await fetch(new Request(ruta, { cache: 'reload' }));
  if (!respuesta.ok) throw new Error(`No se pudo descargar ${ruta}: ${respuesta.status}`);
  return respuesta;
}

/** Archivos (assets/…) que menciona una página principal. */
function archivosDeLaPagina(html) {
  return [...new Set(html.match(/assets\/[\w.-]+\.(?:js|css)/g) ?? [])];
}

const absoluta = (ruta) => new URL(ruta, self.registration.scope).href;

/** ¿Alguna copia guardada de una versión anterior está incompleta? */
async function hayCopiaRota() {
  for (const nombre of await caches.keys()) {
    if (!nombre.startsWith('registradora-') || nombre === CACHE) continue;
    const cache = await caches.open(nombre);
    const pagina = await cache.match(absoluta('./'), { ignoreVary: true });
    if (!pagina) return true;
    for (const archivo of archivosDeLaPagina(await pagina.text())) {
      if (!(await cache.match(absoluta(archivo), { ignoreVary: true }))) return true;
    }
  }
  return false;
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        for (const ruta of ARCHIVOS) {
          const respuesta = await descargar(ruta);
          if (ruta === './') {
            // La página principal debe mencionar solo archivos de ESTA versión.
            const faltantes = archivosDeLaPagina(await respuesta.clone().text()).filter((a) => !ARCHIVOS.includes(a));
            if (faltantes.length) throw new Error(`Página principal desfasada: ${faltantes.join(', ')}`);
          }
          await cache.put(new Request(ruta), respuesta);
        }
      } catch (error) {
        // Mejor no instalar nada que instalar una copia a medias: la versión
        // anterior sigue funcionando y se reintenta en la próxima apertura.
        await caches.delete(CACHE);
        throw error;
      }
      // Si la copia que tiene el celular está rota (pantalla en blanco), no
      // esperamos a que alguien toque "actualizar": nadie puede tocarlo.
      if (await hayCopiaRota()) await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      const estabaRota = await hayCopiaRota();
      // Borra las copias de versiones anteriores.
      for (const nombre of await caches.keys()) {
        if (nombre.startsWith('registradora-') && nombre !== CACHE) await caches.delete(nombre);
      }
      await self.clients.claim();
      // Las pantallas que quedaron en blanco se recargan solas con la copia buena.
      if (estabaRota) {
        for (const ventana of await self.clients.matchAll({ type: 'window' })) {
          ventana.navigate(ventana.url).catch(() => {});
        }
      }
    })(),
  );
});

// La app pide "actualizar ya" cuando tocas el aviso de nueva versión.
self.addEventListener('message', (evento) => {
  if (evento.data === 'actualizar') self.skipWaiting();
});

self.addEventListener('fetch', (evento) => {
  const solicitud = evento.request;
  if (solicitud.method !== 'GET' || new URL(solicitud.url).origin !== self.location.origin) return;

  // Abrir la app (navegación): siempre la página principal guardada.
  if (solicitud.mode === 'navigate') {
    evento.respondWith(caches.match('./', { ignoreVary: true, ignoreSearch: true }).then((r) => r || fetch(solicitud)));
    return;
  }

  // Demás archivos: primero la copia guardada; si no está, internet.
  // Buscamos solo por la dirección (ignoreVary): algunos servidores mandan
  // encabezados "Vary" que harían fallar la búsqueda sin internet.
  evento.respondWith(caches.match(solicitud.url, { ignoreVary: true }).then((r) => r || fetch(solicitud)));
});
