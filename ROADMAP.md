# Hoja de ruta de Registradora

Lo ya hecho, lo que sigue y lo que decidimos. Se actualiza etapa por etapa.

## Hecho

- **Etapa 0** — App instalable, funciona sin internet, tema claro/oscuro.
- **Etapa 1** — Cuentas, gastos e ingresos, calculadora, saldos, colores (Burdeos por defecto).
- **Etapa 2** — Respaldo JSON (importar/exportar, con deshacer), CSV para Excel/Sheets,
  recordatorio de respaldo, modo privado (ocultar montos).

- **Editar movimientos (a pedido)** — tocar un movimiento permite ponerle o cambiarle la categoría
  con un toque, y corregir monto, nota, fecha o cuenta. Conserva el identificador del banco.
- **Importar del banco (adelantada a pedido)** — CSV y texto pegado, con revisión, duplicados y deshacer.
- **Rediseño minimalista** — cifra grande, barras diarias en Inicio, dona y filas con emoji; Burdeos por defecto, Noche como opción.
- **Atajos del iPhone** — frases por voz (toque atrás / Botón de Acción), preguntas en pantalla con categoría, Wallet.
- **Captura rápida por voz y texto** — frases habladas, jerga colombiana, "borra el último", frecuentes.
- **Extractos pegados y Wallet** — extracto de Nu (formato real), verificación de cuadre, varios archivos del Atajo de Wallet.
- **Etapa 4 (adelantada a pedido)** — Resumen y gráficas: ahorro del mes, ingresos vs. gastos,
  gasto por categoría y saldo total por día.

## Siguiente

- **Pagos de tarjeta y transferencias entre cuentas (Etapa 3)** — hoy "Pagaste tu tarjeta" o "Recibiste de ti mismo" se cuentan
  como gasto/ingreso; en la Etapa 3 pasan a ser movimientos entre cuentas y dejan de inflar los gastos.
- **Etapas 3, 5 a 10** (según el plan inicial): transferencias y tarjeta, programados y recurrentes,
  crédito a cuotas, clientes, proyección a 6 meses, metas, Excel (.xlsx).
  - El resumen se completa con la proyección cuando existan los programados.

## Ideas del video de referencia que todavía no están

- **Selector de período** (semanal, trimestral, año hasta la fecha, últimos 6 meses) como una hoja que sube desde abajo.
- **Botón + flotante** sobre las listas.
- **Abrir la app directo desde un Atajo**: en iPhone un Atajo no puede abrir la app instalada desde la web (abre Safari, con datos
  aparte). Por eso los Atajos guardan archivos. Se revisaría si Apple lo permite en una versión futura de iOS.

## Decisiones tomadas

- **Jerga colombiana** (para la captura rápida):
  - `luca` / `lucas` = 1.000 pesos cada una: `10 lucas` = 10.000, `20 lucas` = 20.000.
  - `palo` / `palos` = 1.000.000 de pesos: `2 palos` = 2.000.000.
  - **No** se incluyen `barra` ni `medio palo`.
- **Los datos viven solo en el celular** (IndexedDB), con respaldo en archivo.
  Nada de servidores, y nunca se pide usuario ni clave del banco.
- Dinero siempre en pesos enteros.
- Orden acordado: respaldo → captura rápida → resto.
- **Publicaciones:** no publicar dos veces con menos de 10 minutos de diferencia.
  GitHub Pages deja la página principal en caché 10 minutos y, hasta el arreglo
  de noviembre 2026, el service worker guardaba esa copia vieja (pantalla en
  blanco). Ahora el service worker descarga sin pasar por esa caché, comprueba
  que la página y sus archivos sean de la misma versión, y se auto-repara.
  `public/assets/` conserva los archivos de las versiones 3f2473b, a0b4fc5,
  8ceaea3 y b35a814 solo para que las copias viejas sigan abriendo; se puede
  borrar cuando ya nadie las tenga.

## Conectar con los bancos

Estado verificado en noviembre de 2026 (fuentes: Superfinanciera y URF; el resto son blogs, sin confirmar):

- **Es legal y obligatorio.** El Decreto 368 de 2026 obliga a las entidades vigiladas a compartir datos por APIs
  estandarizadas, con autorización previa, expresa e informada del titular.
- **Todavía no está operativo para apps como esta.** La Superfinanciera debe publicar el cronograma y los
  estándares técnicos; después los bancos tienen hasta 12 meses para habilitar el acceso (ampliable). Las apps
  receptoras de datos se registran en un directorio de la Superfinanciera y cumplen requisitos específicos.
  Falta confirmar el calendario final.
- **Por intermediarios, hoy es limitado.** Un directorio lista unos 16 de 164 bancos como accesibles por agregadores;
  Nu y Bancolombia sin confirmar.

Decisiones:

- **Nunca** se pedirá ni guardará usuario o clave del banco, ni se hará scraping.
- **Ahora:** importar archivos y texto (hecho). Es la misma tubería por la que entraría la conexión oficial.
- **Cuando sea viable:** un conector oficial de finanzas abiertas con autorización del usuario, que entregue
  filas al importador. Requiere un servidor y que quien publique la app (persona o empresa) se registre como
  tercero receptor: decisión pendiente del dueño del proyecto.

## Pendiente de probar (en iPhone real)

- **El micrófono dentro de la app instalada.** El botón de micrófono usa el dictado del navegador; en algunas versiones
  de iOS no funciona en una app instalada. Si falla, el micrófono del teclado siempre funciona.
- **El Atajo de Wallet.** La guía está en la app (Importar → Automático con Apple Wallet) pero no se pudo probar en un iPhone real.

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
