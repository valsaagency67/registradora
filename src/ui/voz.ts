/**
 * Dictado por voz.
 *
 * Usa el reconocimiento de voz del propio navegador (Safari en iPhone, Chrome
 * en Android). OJO: lo hace el sistema operativo, y normalmente el audio viaja
 * a los servidores de Apple o Google para convertirlo en texto. Registradora
 * nunca recibe el audio: solo el texto resultante, que se queda en tu celular.
 *
 * No siempre está disponible: en algunas versiones de iOS no funciona dentro
 * de una app instalada en la pantalla de inicio. Por eso la pantalla siempre
 * ofrece también el micrófono del teclado del iPhone, que funciona en cualquier caso.
 */
import { useEffect, useRef, useState } from 'preact/hooks';

interface ResultadoVoz {
  isFinal: boolean;
  0: { transcript: string };
}
interface EventoVoz {
  results: ArrayLike<ResultadoVoz>;
}
interface ReconocedorWeb {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: EventoVoz) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type ConstructorVoz = new () => ReconocedorWeb;

function constructorVoz(): ConstructorVoz | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: ConstructorVoz; webkitSpeechRecognition?: ConstructorVoz };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** ¿Este navegador ofrece dictado por voz? */
export function vozDisponible(): boolean {
  return constructorVoz() !== null;
}

/** Mensaje en español para un código de error del reconocimiento de voz. */
export function mensajeErrorVoz(codigo: string): string | null {
  switch (codigo) {
    case 'aborted':
      return null; // lo cancelamos nosotros: no es un error
    case 'no-speech':
      return 'No te escuché. Toca el micrófono y vuelve a intentar.';
    case 'audio-capture':
      return 'No encuentro el micrófono de tu celular.';
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Tu celular no me deja usar el micrófono desde aquí. Usa el micrófono del teclado (abajo a la derecha) para dictar.';
    case 'network':
      return 'El dictado necesita internet. Escribe la frase, o dicta con el micrófono del teclado.';
    case 'language-not-supported':
      return 'Tu celular no tiene dictado en español de Colombia. Prueba con el micrófono del teclado.';
    default:
      return 'No pude usar el dictado. Usa el micrófono del teclado (abajo a la derecha).';
  }
}

interface Opciones {
  /** Se llama mientras hablas, con lo que va entendiendo. */
  alTexto: (texto: string) => void;
  /** Se llama cuando terminas de hablar, con el texto final. */
  alTerminar: (texto: string) => void;
  alError: (mensaje: string) => void;
}

export function useVoz({ alTexto, alTerminar, alError }: Opciones) {
  const [escuchando, setEscuchando] = useState(false);
  const reconocedor = useRef<ReconocedorWeb | null>(null);
  const ultimoTexto = useRef('');
  const huboError = useRef(false);
  // Siempre las funciones más recientes, sin reiniciar el micrófono en cada dibujo.
  const funciones = useRef({ alTexto, alTerminar, alError });
  funciones.current = { alTexto, alTerminar, alError };

  useEffect(() => () => reconocedor.current?.abort(), []);

  function iniciar() {
    const Constructor = constructorVoz();
    if (!Constructor) return funciones.current.alError('Este celular no tiene dictado por voz en la app. Usa el micrófono del teclado.');
    if (escuchando) return reconocedor.current?.stop();

    const r = new Constructor();
    r.lang = 'es-CO';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    ultimoTexto.current = '';
    huboError.current = false;

    r.onresult = (e) => {
      let texto = '';
      for (let i = 0; i < e.results.length; i++) texto += e.results[i][0].transcript + ' ';
      ultimoTexto.current = texto.trim();
      funciones.current.alTexto(ultimoTexto.current);
    };
    r.onerror = (e) => {
      huboError.current = true;
      const mensaje = mensajeErrorVoz(e.error);
      if (mensaje) funciones.current.alError(mensaje);
    };
    r.onend = () => {
      setEscuchando(false);
      reconocedor.current = null;
      if (!huboError.current && ultimoTexto.current !== '') funciones.current.alTerminar(ultimoTexto.current);
    };

    reconocedor.current = r;
    try {
      r.start();
      setEscuchando(true);
    } catch {
      reconocedor.current = null;
      funciones.current.alError('No pude empezar a escuchar. Intenta de nuevo.');
    }
  }

  function detener() {
    reconocedor.current?.stop();
  }

  return { escuchando, iniciar, detener, disponible: vozDisponible() };
}
