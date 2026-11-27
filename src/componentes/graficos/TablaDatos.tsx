/**
 * Vista de tabla: el "gemelo accesible" de cada gráfica. Muestra exactamente
 * los mismos números en texto, para leerlos con calma, con lector de pantalla,
 * o cuando el color de la gráfica no se distingue bien.
 */
interface Props {
  columnas: string[];
  filas: (string | number)[][];
  titulo?: string;
}

export function TablaDatos({ columnas, filas, titulo = 'Ver como tabla' }: Props) {
  return (
    <details class="tabla-datos">
      <summary>{titulo}</summary>
      <div class="tabla-scroll">
        <table>
          <thead>
            <tr>
              {columnas.map((c) => (
                <th scope="col" key={c}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila, i) => (
              <tr key={i}>
                {fila.map((celda, j) =>
                  j === 0 ? (
                    <th scope="row" key={j}>
                      {celda}
                    </th>
                  ) : (
                    <td class="numero" key={j}>
                      {celda}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
