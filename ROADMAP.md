# Hoja de ruta de Registradora

Lo ya hecho, lo que sigue y lo que decidimos. Se actualiza etapa por etapa.

## Hecho

- **Etapa 0** — App instalable, funciona sin internet, tema claro/oscuro.
- **Etapa 1** — Cuentas, gastos e ingresos, calculadora, saldos, colores (Burdeos por defecto).
- **Etapa 2** — Respaldo JSON (importar/exportar, con deshacer), CSV para Excel/Sheets,
  recordatorio de respaldo, modo privado (ocultar montos).

- **Etapa 4 (adelantada a pedido)** — Resumen y gráficas: ahorro del mes, ingresos vs. gastos,
  gasto por categoría y saldo total por día.

## Siguiente

- **Etapa 2B — Captura rápida** (lo que más se pidió):
  - Un campo para escribir o dictar con el micrófono del teclado: `uber 18k`, `almuerzo 15 mil y bus 3 mil`.
  - Categoría automática por palabras clave, que aprende de las correcciones.
  - Gastos frecuentes en 2 toques.
- **Etapas 3, 5 a 10** (según el plan inicial): transferencias y tarjeta, programados y recurrentes,
  crédito a cuotas, clientes, proyección a 6 meses, metas, Excel (.xlsx).
  - El resumen se completa con la proyección cuando existan los programados.

## Decisiones tomadas

- **Jerga colombiana** (para la captura rápida):
  - `luca` / `lucas` = 1.000 pesos cada una: `10 lucas` = 10.000, `20 lucas` = 20.000.
  - `palo` / `palos` = 1.000.000 de pesos: `2 palos` = 2.000.000.
  - **No** se incluyen `barra` ni `medio palo`.
- **Los datos viven solo en el celular** (IndexedDB), con respaldo en archivo.
  Nada de servidores, y nunca se pide usuario ni clave del banco.
- Dinero siempre en pesos enteros.
- Orden acordado: respaldo → captura rápida → resto.

## Conectar con los bancos

- **No se hace una conexión directa.** Conectar con un banco pide un servidor (las llaves secretas no
  pueden vivir en una app del celular), costos y acuerdos, y la mayoría de los intermediarios funciona
  guardando la clave del banco del usuario, lo que va contra la regla del proyecto.
- **Camino propuesto (falta confirmar):** importar extractos (CSV/PDF) que el usuario descarga de su banco, y registro
  rápido. Se adelantaría si se pide, a partir de un extracto real de cada banco.

## Pendiente de probar (en iPhone real)

- **Atajo de iPhone → abrir la app.** Un Atajo con "Abrir URL" probablemente abre Safari y no la app
  instalada; y Safari guarda los datos aparte. De esa prueba depende cómo se hace la voz con Siri,
  el Botón de Acción y el Centro de Control. Mientras tanto, el micrófono del teclado funciona dentro
  de la app.

## Las 100 ideas, por grupo

| Grupo | Qué pasa con ellas |
|---|---|
| **En la app, por etapas** | Texto libre y jerga, recurrentes, presupuestos y sobres, metas, reportes, deudas y cuotas, categorías locales (domicilios, Transmilenio…), 4x1000, "La vaca", separar personal/negocio, modo privado, respaldo cifrado. |
| **"Inteligencia" con reglas locales** | Alertas de gasto inusual, gastos hormiga, suscripciones olvidadas, cobros duplicados, predicción de cierre de mes, resumen semanal: cálculos sobre tu propio historial, sin enviar nada fuera. |
| **Con Atajos de iPhone** | Voz, Siri, Botón de Acción, Centro de Control, leer texto de fotos, recordatorio nocturno. Dependen de la prueba de arriba. |
| **Solo con app nativa** | Widgets, Live Activity, Dynamic Island, Apple Watch, StandBy, sincronizar por iCloud. Posponer hasta que la app ya se use a diario. |
| **Piden servidor o IA externa** | Chat y coach con IA, cuentas compartidas de pareja. Chocan con "los datos no salen del celular": solo con aprobación explícita. |
| **Con cuidado** | Calendario DIAN y estimador de renta: las reglas cambian cada año. Mejor como recordatorios con fechas que pone el usuario. |
| **Pospuestas** | Foto del recibo, mapa de calor por hora, mapa de gastos, multimoneda con TRM, juegos y retos, Face ID. |
