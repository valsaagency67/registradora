/**
 * Teclado numérico grande con calculadora (+ − × ÷ y paréntesis).
 * Está pensado para el pulgar: teclas de 56 px de alto.
 */
interface Props {
  alPulsar: (tecla: string) => void;
}

const TECLAS: { tecla: string; texto: string; clase?: string; etiqueta?: string }[] = [
  { tecla: 'limpiar', texto: 'C', clase: 'accion', etiqueta: 'Borrar todo' },
  { tecla: '(', texto: '(', clase: 'operador' },
  { tecla: ')', texto: ')', clase: 'operador' },
  { tecla: '/', texto: '÷', clase: 'operador', etiqueta: 'Dividir' },
  { tecla: '7', texto: '7' },
  { tecla: '8', texto: '8' },
  { tecla: '9', texto: '9' },
  { tecla: '*', texto: '×', clase: 'operador', etiqueta: 'Multiplicar' },
  { tecla: '4', texto: '4' },
  { tecla: '5', texto: '5' },
  { tecla: '6', texto: '6' },
  { tecla: '-', texto: '−', clase: 'operador', etiqueta: 'Restar' },
  { tecla: '1', texto: '1' },
  { tecla: '2', texto: '2' },
  { tecla: '3', texto: '3' },
  { tecla: '+', texto: '+', clase: 'operador', etiqueta: 'Sumar' },
  { tecla: '0', texto: '0' },
  { tecla: '000', texto: '000' },
  { tecla: 'k', texto: 'mil', clase: 'operador', etiqueta: 'Mil (50 mil = 50k)' },
  { tecla: 'borrar', texto: '⌫', clase: 'accion', etiqueta: 'Borrar un dígito' },
];

export function Teclado({ alPulsar }: Props) {
  return (
    <div class="teclado" role="group" aria-label="Teclado de montos">
      {TECLAS.map((t) => (
        <button
          type="button"
          key={t.tecla}
          data-tecla={t.tecla}
          class={`tecla ${t.clase ?? ''}`}
          aria-label={t.etiqueta}
          onClick={() => alPulsar(t.tecla)}
        >
          {t.texto}
        </button>
      ))}
    </div>
  );
}
