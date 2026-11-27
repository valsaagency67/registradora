/**
 * Preferencias pequeñas de la pantalla (tema, color, pantalla de inicio...).
 *
 * Se guardan en localStorage porque son comodidades: si se pierden, no pasa
 * nada grave. Tus movimientos y saldos NO van aquí; van en IndexedDB
 * (datos/almacen.ts) y entran en los respaldos.
 */
import { PALETA_POR_DEFECTO, esPaletaId, type PaletaId } from './paletas';

export type Tema = 'sistema' | 'claro' | 'oscuro';
export type PantallaInicial = 'inicio' | 'agregar';

const CLAVE_TEMA = 'registradora.tema';
const CLAVE_PALETA = 'registradora.paleta';
const CLAVE_INICIAL = 'registradora.pantallaInicial';
const CLAVE_ULTIMA_CUENTA = 'registradora.ultimaCuenta';

// Safari en modo privado puede lanzar error al usar localStorage: por eso
// cada lectura/escritura va protegida y tiene un valor por defecto.
function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribir(clave: string, valor: string): void {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* sin almacenamiento: la preferencia dura solo esta sesión */
  }
}

export function leerTema(): Tema {
  const v = leer(CLAVE_TEMA);
  return v === 'claro' || v === 'oscuro' ? v : 'sistema';
}

export function guardarTema(tema: Tema): void {
  escribir(CLAVE_TEMA, tema);
  aplicarTema(tema);
}

/** "sistema" sigue el modo claro/oscuro del celular; los otros lo fuerzan. */
export function aplicarTema(tema: Tema): void {
  const raiz = document.documentElement;
  if (tema === 'sistema') delete raiz.dataset.tema;
  else raiz.dataset.tema = tema;
}

export function leerPaleta(): PaletaId {
  const v = leer(CLAVE_PALETA);
  return esPaletaId(v) ? v : PALETA_POR_DEFECTO;
}

export function guardarPaleta(paleta: PaletaId): void {
  escribir(CLAVE_PALETA, paleta);
}

export function leerPantallaInicial(): PantallaInicial {
  return leer(CLAVE_INICIAL) === 'agregar' ? 'agregar' : 'inicio';
}

export function guardarPantallaInicial(p: PantallaInicial): void {
  escribir(CLAVE_INICIAL, p);
}

/** La cuenta que usaste por última vez: se propone de nuevo al agregar. */
export function leerUltimaCuenta(): string | null {
  return leer(CLAVE_ULTIMA_CUENTA);
}

export function guardarUltimaCuenta(id: string): void {
  escribir(CLAVE_ULTIMA_CUENTA, id);
}
