/**
 * Paletas de color de la app, inspiradas en acabados de iPhone.
 * Cada paleta tiene su versión clara y oscura. Los colores de texto sobre
 * fondo cumplen contraste legible (hay una prueba automática que lo verifica).
 */

export type PaletaId = 'noche' | 'burdeos' | 'verde' | 'azul' | 'naranja' | 'grafito';

export interface Colores {
  fondo: string;
  superficie: string;
  texto: string;
  textoSuave: string;
  borde: string;
  /** Color principal: botones, selección, íconos activos. */
  marca: string;
  /** Color del texto que va SOBRE `marca`. */
  marcaTexto: string;
  marcaSuave: string;
  /** Verde de "dinero que entra". */
  ingreso: string;
  /** Resplandor suave en la parte de arriba del fondo. */
  brillo: string;
}

export interface Paleta {
  id: PaletaId;
  nombre: string;
  claro: Colores;
  oscuro: Colores;
}

export const PALETA_POR_DEFECTO: PaletaId = 'burdeos';

export const PALETAS: Paleta[] = [
  {
    id: 'noche',
    nombre: 'Noche',
    claro: {
      fondo: '#F3F6FC', superficie: '#FFFFFF', texto: '#0E1A33', textoSuave: '#51607D', borde: '#E1E8F4',
      marca: '#1F5FD6', marcaTexto: '#FFFFFF', marcaSuave: '#E4EDFF', ingreso: '#1E7A4A', brillo: '#DCE8FF',
    },
    oscuro: {
      fondo: '#0B1426', superficie: '#142038', texto: '#F2F6FF', textoSuave: '#9FB0CC', borde: '#22304D',
      marca: '#4C8DFF', marcaTexto: '#06122B', marcaSuave: '#1B2C4D', ingreso: '#4ADE9A', brillo: '#16346F',
    },
  },
  {
    id: 'burdeos',
    nombre: 'Burdeos',
    claro: {
      fondo: '#FBF6F6', superficie: '#FFFFFF', texto: '#241A1D', textoSuave: '#675559', borde: '#EBDDE0',
      marca: '#7A1F3D', marcaTexto: '#FFFFFF', marcaSuave: '#F5E4E9', ingreso: '#1E7A4A',
      brillo: '#F3DDE4',
    },
    oscuro: {
      fondo: '#140C0F', superficie: '#1F1418', texto: '#F4EBEE', textoSuave: '#B9A6AC', borde: '#36252B',
      marca: '#E8879F', marcaTexto: '#2A0A14', marcaSuave: '#3A1C26', ingreso: '#5CCB93',
      brillo: '#46182E',
    },
  },
  {
    id: 'verde',
    nombre: 'Verde',
    claro: {
      fondo: '#F6F5F1', superficie: '#FFFFFF', texto: '#1B1D1B', textoSuave: '#5C625D', borde: '#E2E0D8',
      marca: '#1F7A4D', marcaTexto: '#FFFFFF', marcaSuave: '#E3F1E8', ingreso: '#1F7A4D',
      brillo: '#DDEEE3',
    },
    oscuro: {
      fondo: '#121412', superficie: '#1C1F1D', texto: '#EEF0EC', textoSuave: '#A3AAA4', borde: '#2E332F',
      marca: '#4CC38A', marcaTexto: '#0B1F14', marcaSuave: '#1D3328', ingreso: '#4CC38A',
      brillo: '#12301F',
    },
  },
  {
    id: 'azul',
    nombre: 'Azul',
    claro: {
      fondo: '#F4F6FA', superficie: '#FFFFFF', texto: '#171C26', textoSuave: '#566073', borde: '#DDE3EE',
      marca: '#1D4E9C', marcaTexto: '#FFFFFF', marcaSuave: '#E1EAF8', ingreso: '#1E7A4A',
      brillo: '#DCE7FA',
    },
    oscuro: {
      fondo: '#0D1118', superficie: '#161C27', texto: '#E9EEF7', textoSuave: '#9FACC2', borde: '#263044',
      marca: '#7FB0F5', marcaTexto: '#08162B', marcaSuave: '#1A2A44', ingreso: '#5CCB93',
      brillo: '#13294A',
    },
  },
  {
    id: 'naranja',
    nombre: 'Naranja',
    claro: {
      fondo: '#FBF6F1', superficie: '#FFFFFF', texto: '#251C16', textoSuave: '#6B5B50', borde: '#EDE0D5',
      marca: '#B84A0A', marcaTexto: '#FFFFFF', marcaSuave: '#FBE7D8', ingreso: '#1E7A4A',
      brillo: '#F8E0CF',
    },
    oscuro: {
      fondo: '#15100C', superficie: '#211914', texto: '#F6EDE6', textoSuave: '#BBA899', borde: '#38291F',
      marca: '#FF9A57', marcaTexto: '#2A1203', marcaSuave: '#3D2514', ingreso: '#5CCB93',
      brillo: '#35200F',
    },
  },
  {
    id: 'grafito',
    nombre: 'Grafito',
    claro: {
      fondo: '#F5F5F6', superficie: '#FFFFFF', texto: '#18191B', textoSuave: '#5B5E63', borde: '#E1E2E4',
      marca: '#2F3237', marcaTexto: '#FFFFFF', marcaSuave: '#E8E9EB', ingreso: '#1E7A4A',
      brillo: '#E6E7EA',
    },
    oscuro: {
      fondo: '#0F1011', superficie: '#1A1B1D', texto: '#F1F2F3', textoSuave: '#A5A8AD', borde: '#2C2E31',
      marca: '#D5D8DD', marcaTexto: '#131416', marcaSuave: '#2A2C30', ingreso: '#5CCB93',
      brillo: '#232528',
    },
  },
];

export function paletaPorId(id: string): Paleta {
  return PALETAS.find((p) => p.id === id) ?? PALETAS.find((p) => p.id === PALETA_POR_DEFECTO)!;
}

export function esPaletaId(valor: unknown): valor is PaletaId {
  return PALETAS.some((p) => p.id === valor);
}

/** Relación de contraste WCAG entre dos colores "#RRGGBB" (1 a 21). */
export function contraste(a: string, b: string): number {
  const luz = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [claro, oscuro] = [luz(a), luz(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}
