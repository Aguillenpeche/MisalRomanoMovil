# Propio de la misa · Prueba de Adviento

Prueba independiente del sábado 19 y del IV Domingo de Adviento, 20 de diciembre de 2026. La misa vespertina del sábado corresponde al domingo. El propio se consulta en línea. Las versiones de las dos fichas se comprueban antes de intercalar sus cinco partes en la guía. Si la fuente ha cambiado, la guía conserva el Ordinario. La prueba no registra ningún servicio de instalación ni comparte sus preferencias con el Misal habitual.

En **Aa → Propio de la misa** puedes mostrar u ocultar las dos antífonas y las tres oraciones del día. La opción viene activada y se guarda en este dispositivo. Las lecturas siguen disponibles en ambos casos.

## Fuentes

- [Calendario de la CEE](https://www.conferenciaepiscopal.es/wp-content/uploads/2026/11/Calendario%20Liturgico%202026-2027.pdf#page=45).
- Misal Romano © Conferencia Episcopal Española. Las dos transcripciones se consultan en Textos para la Liturgia al abrir la prueba con la opción activada. Cada formulario enlaza a su ficha de origen. Se han corregido dos erratas y se ha desarrollado el final de las colectas.
- Las lecturas proceden de las fuentes de la aplicación, incluida la edición de La Misa de cada día.

## Reproducir la prueba

En una copia limpia de Aguillenpeche/MisalRomano, revisión 1e189c08c386db7f83f34a0b7c95b6ec884acbac, aplica el parche de esta carpeta y ejecuta estos comandos con Node 24.

```sh
git apply cambios.patch
cd react
npm ci --ignore-scripts
VITE_PRUEBA_PROPIO=1 npm test
```

Solo se sirve la página de ensayo con sus recursos, iconos y licencias. Para esta ruta se omiten los enlaces al manifiesto y a las imágenes de instalación del HTML generado, y se indica a los motores de búsqueda que no indexen la prueba.
