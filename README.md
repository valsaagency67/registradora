# Registradora

Finanzas personales para independientes: registra en segundos lo que entra y sale,
mira tus saldos, controla deudas y cobros, y proyecta tus próximos meses.

- **Tus datos se quedan en tu celular.** No hay servidor, cuentas de usuario ni
  conexión con bancos. Nunca pide usuario ni clave del banco.
- **Funciona sin internet** y se instala en la pantalla de inicio (iPhone y Android).
- **Dinero siempre en pesos enteros** (sin decimales).

## Instalar en el celular

**iPhone (Safari):** abre la dirección de la app → botón **Compartir** (↑) →
**Agregar a inicio**. Usa siempre el ícono: en iPhone la app instalada y Safari
guardan los datos por separado.

**Android (Chrome):** menú **⋮** → **Instalar app**. Mantén presionado el ícono
para el atajo **Agregar gasto**.

## Cómo está hecho

| Parte | Qué es | Dónde |
|---|---|---|
| Reglas del dinero | Cálculos puros (calculadora, saldos, fechas, respaldo, CSV, resumen, importar), con pruebas | `src/dominio/` |
| Gráficas | SVG hecho a mano (sin librerías), con vista de tabla y modo privado | `src/componentes/graficos/` |
| Datos en tu celular | IndexedDB, con acciones validadas | `src/datos/` |
| Pantallas | Preact (versión liviana de React) | `src/pantallas/`, `src/componentes/`, `src/app.tsx` |
| Colores y teclado | Paletas (Burdeos, Verde, Azul, Naranja, Grafito) y teclado con calculadora | `src/ui/` |
| Modo sin internet | Service worker | `src/sw-plantilla.js` |
| Publicación | GitHub Actions → GitHub Pages | `.github/workflows/publicar.yml` |

## Tus datos

Se guardan solo en el celular (IndexedDB). Si borras los datos del sitio en
Safari/Chrome o pierdes el celular, se pierden: **haz respaldos** (Ajustes → Respaldo).
La app te lo recuerda si pasan 7 días con movimientos nuevos sin respaldar.

## Si la app se queda en blanco

Pasó una vez (noviembre 2026): dos publicaciones seguidas, con menos de 10
minutos entre ellas, dejaron en el celular una copia a medias de la app.
Ahora esto se corrige solo, y además hay una salida manual:

- **Solo:** al abrir la app con internet, la versión nueva detecta una copia
  rota, la reemplaza y recarga la pantalla.
- **Botón “Reparar”:** si la app no abre, a los pocos segundos aparece un botón
  que borra la copia de archivos (no los datos) y la vuelve a descargar.
- Tus movimientos **no se pierden en ninguno de los dos casos**: viven en
  IndexedDB, aparte de la copia de archivos. **No borres el ícono de la pantalla
  de inicio**: eso sí borraría los datos.

## Para desarrolladores

```bash
npm install
npm test        # pruebas automáticas
npm run dev     # servidor local
npm run build   # versión final en dist/
```

## Estado

- [x] Etapa 0: base instalable, sin internet, tema claro/oscuro
- [x] Etapa 1: cuentas, gastos e ingresos, calculadora, colores
  - La calculadora acepta `181.538+214.843+234000`, `(50k+20k)*2` y `1,2m`.
  - Punto y coma son miles cuando van seguidos de 3 dígitos (`1.500` = 1500); con `k`/`m` son decimales (`1,2m`).
- [x] Etapa 2: respaldo JSON, importar con deshacer, CSV, recordatorio y modo privado
  - **Respaldar:** Ajustes → Respaldar ahora → guardar en Archivos / iCloud Drive o enviar por WhatsApp.
  - **Importar:** Ajustes → Importar un respaldo. Se valida el archivo completo antes de tocar tus datos.
    Si tienes datos, pide confirmación y puedes deshacer la importación.
  - **CSV:** separador `;` y UTF-8 con BOM, para abrir directo en Excel en español o importar en Sheets.
- [x] **Atajos del iPhone** (toque atrás, Botón de Acción, Wallet): el iPhone guarda un archivito por registro y la app los carga todos juntos
  - Frases dictadas: **Decir o escribir → Cargar frases guardadas** (con la fecha, sin duplicar).
  - Atajo con preguntas en pantalla: el archivo trae la categoría elegida y la app la respeta.
  - Guía paso a paso dentro de la app (**Atajos del iPhone**). No abre la app directo: una app instalada desde la web no recibe datos de otras apps.
- [x] **Rediseño minimalista** (a partir de una referencia de la persona dueña del proyecto)
  - Paleta **Burdeos** por defecto (con resplandor); **Noche** (azul) y las demás siguen en Ajustes → Color.
  - Las barras de cada día van en Inicio, justo debajo de la cifra.
  - Cifra enorme y centrada, pastillas, filas con emoji en un recuadro de color, paneles suaves sin bordes.
  - Resumen: Gastos/Ingresos, barras diarias con promedio, dona por categoría con su lista, y las tendencias al final.
  - Cada categoría tiene siempre el mismo emoji y color (los 8 matices validados; las demás, en gris).
- [x] Etapa 4 (adelantada): Resumen y gráficas
  - Ahorro del mes, ingresos y gastos, y comparación con el mes anterior.
  - Gráficas: ingresos vs. gastos (6 meses), gasto por categoría y saldo total (30 días). Cada una tiene su vista de tabla.
  - Colores de las series validados para daltonismo y contraste en claro y oscuro.
- [x] Importar del banco (adelantada a pedido): archivo CSV o texto pegado (SMS, notificación, extracto)
  - Sin claves ni conexiones: la app lee lo que tú le entregas; todo en el celular.
  - Entiende separadores `;` `,` tab, fechas y montos a la colombiana, archivos de Excel en español (Windows-1252),
    columnas de valor único o débito/crédito, y te pregunta las columnas si no las reconoce.
  - Detecta duplicados (el mismo archivo dos veces, o algo que ya registraste a mano) y sugiere la categoría.
  - Muestra el saldo antes y después, y se puede deshacer.
  - Pendiente: PDF directo (hoy se copia y pega el texto) y la conexión oficial de finanzas abiertas (ver ROADMAP.md).
- [x] Etapa 2B: captura rápida, hablando o escribiendo (**Decir o escribir**)
  - Frases como "se me fueron 30 mil en almuerzo", "me llegaron 2 palos de un cliente", "uber 18k y almuerzo 15 mil con Nequi, ayer".
  - Entiende dígitos, palabras ("treinta y cinco mil"), jerga (luca = 1.000, palo = 1.000.000), cuenta, fecha ("ayer", "el lunes") y varios movimientos por frase.
  - "Borra el último" por voz o texto. Fichas de **frecuentes** en Agregar (2 toques).
  - El dictado lo hace el propio celular (micrófono del botón si Safari lo permite, o el del teclado); a la app solo llega el texto.
- [x] Extractos pegados (Nu): lee las líneas con fecha, el signo decide entrada o salida, verifica que cuadre al centavo.
- [x] Atajo de Apple Wallet: cada pago se guarda en un archivito; se importan varios archivos a la vez (ver la guía en la app).
- [ ] Etapa 3: transferencias y tarjeta de crédito
- [ ] Etapas 5–10: programados, créditos, clientes, proyección a 6 meses, metas, Excel

Más detalle y decisiones en [ROADMAP.md](ROADMAP.md).
