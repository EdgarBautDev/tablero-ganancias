# Tablero de Ganancias

App web (PWA) para registrar ganancias diarias de reparto: ingresos,
horas, kilometraje y gastos, con resumen diario, mensual e historial.
Los datos se guardan en el celular (localStorage) y se pueden
exportar/importar en JSON desde la seccion "Respaldo de datos".

En vivo: https://edgarbautdev.github.io/tablero-ganancias/

## Estructura

- `index.html` — estructura de la pagina.
- `styles.css` — todos los estilos (una sola fuente, sin estilos en linea).
- `js/storage.js` — unica fuente para leer/escribir datos
  (ganancias, mantenimientos, cargasGasolina, configuracion).
- `js/calculos.js` — formulas puras compartidas por toda la app.
- `js/views/inicio.js` — formulario diario, resumenes, grafica, historial.
- `js/views/mantenimiento.js` — pestana de mantenimientos (km y tiempo).
- `js/views/ajustes.js` — pestana de ajustes y barra inferior.
- `js/views/gasolina.js` — registro de cargas de gasolina y rendimiento.
- `js/views/respaldo.js` — exportar/importar datos en JSON.
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` — PWA.

## Buenas practicas del proyecto

- Cada archivo tiene una sola responsabilidad; nada de codigo duplicado.
- Al publicar cambios en CSS o JS, subir el numero de version en
  `index.html` (ej. `styles.css?v=5` a `?v=6`) para que el celular
  tome la version nueva y no una guardada en cache.
- El service worker (`sw.js`) busca primero en red y solo usa la
  cache sin conexion; al cambiarlo, subir el nombre de la cache.
- Antes de publicar, verificar con los numeros de prueba: ingresos
  400+400+400+400, 4 h 20 min, km 12,000 a 13,000, gastos
  450+450 = ganancia neta $700, $161.54/hora, $0.70/km,
  $331 del mes tras el plan de datos de $369.
- Gasolina (v22): el gasto diario de gasolina se reemplazo por el
  registro de cargas (fecha, odometro, litros, costo, tanque lleno).
  Cada carga se resta una vez en el resumen mensual, como el
  mantenimiento. Los registros diarios anteriores conservan su campo
  gastosGasolina y sigue contando en su dia y su mes; no se deben
  registrar cargas de fechas ya capturadas con gasolina diaria, para
  no contarla dos veces. Rendimiento de prueba: tanque lleno a
  10,000 km, carga de 5 L/$120 a 10,200 km y tanque lleno de
  10 L/$240 a 10,600 km = 600 km / 15 L = 40.0 km/L y
  $360/600 = $0.60/km.
