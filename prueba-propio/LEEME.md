# Misal Romano · Ciclos A, B y C

En la portada, entra en **Propio de la misa → Ciclos A, B y C**. Elige un tiempo litúrgico o busca una celebración. Puedes ver todo, solo el propio o solo las lecturas. El cambio de ciclo en la consulta conserva la fecha de la misa del día. Para comparar, abre el [III Domingo de Pascua](https://aguillenpeche.github.io/MisalRomanoMovil/prueba-propio/#celebracion/B-p3).

En **Aa → Propio de la misa** puedes mostrar u ocultar las dos antífonas y las tres oraciones. La opción viene activada y se guarda en el dispositivo. Las lecturas y el acceso a los ciclos desde Lecturas siguen disponibles en ambos casos.

## Calendario y fuentes

- El calendario de España determina el ciclo al empezar el Adviento. Para 2026–2027 se han comprobado las 364 fechas, desde el 29 de noviembre de 2026 hasta el 27 de noviembre de 2027, incluidos los 52 domingos. Hay 362 formularios diarios de cinco partes. El Viernes Santo tiene su celebración de la Pasión y la Vigilia pascual comienza con la liturgia de la luz. Para estos dos días se ofrece una consulta específica. El calendario propio de cada diócesis o parroquia queda fuera de esta prueba.
- [Leccionario de la Conferencia Episcopal Española](https://www.conferenciaepiscopal.es/liturgia-en-espanol/). La consulta usa 68 documentos por ciclo y seis del santoral. Cada ficha enlaza el PDF de la CEE. Las lecturas diarias guardadas en el Misal tienen prioridad en la guía.
- El propio del Misal Romano © Conferencia Episcopal Española se consulta en línea en las transcripciones de Textos para la Liturgia. Las fuentes se enlazan al pie. Algunas memorias remiten al Común. Cuando corresponde, se toma la colecta del santo, las antífonas del Común y las otras oraciones propias o de la feria. Estas combinaciones se limitan a las fechas comprobadas del calendario 2026–2027. El 29 de julio se usa el [formulario de la CEE](https://www.conferenciaepiscopal.es/wp-content/uploads/2023/12/CLP-y-salmos-responsoriales-2023-2024_internet.pdf#page=386).
- Para la variante de comunión del III Domingo de Pascua se sigue el ciclo. En los domingos III, IV y V de Cuaresma se tiene en cuenta el Evangelio y se permite consultar el ciclo A. Se han corregido algunas erratas y desarrollado la conclusión abreviada de las colectas que terminan en «Por nuestro Señor Jesucristo».
- La aplicación comprueba la integridad de cada documento antes de utilizarlo. Una comprobación técnica no certifica la exactitud litúrgica de la transcripción. Si la fuente cambia o no se puede abrir, se conserva la guía disponible y se ofrece un enlace al original o la posibilidad de reintentar.

La prueba necesita conexión para consultar los textos nuevos. No registra un servicio de instalación ni comparte sus preferencias con el Misal habitual.

## Misal de pruebas 0.5.1

**Aa → Buscar actualizaciones** abre la pantalla de versión. [Abrir directamente](https://aguillenpeche.github.io/MisalRomanoMovil/prueba-propio/?v=0.5.1&actualizar=1). La prueba comprueba la versión publicada al abrir la portada y al volver a ella desde el segundo plano. Si hay una edición posterior, permite actualizar o dejarlo para más tarde. Una edición anterior a la 0.5.1 necesita una primera recarga en Safari. Para publicar una nueva edición, aumenta la versión del paquete y publica también el archivo `version.json` generado en `dist`.

## Actualización del calendario

En la portada, pulsa **Calendario litúrgico** debajo de **Lecturas de hoy** y **Preparar**. También puedes abrirlo desde **Aa → Calendario litúrgico** o tocando la fecha. Ahí verás hasta qué día llega el calendario de la CEE y cuándo se comprobó por última vez en este dispositivo. La cobertura indica las fechas del calendario, independientemente de las lecturas descargadas. Las acciones para consultar las lecturas o las citas permanecen a la vista mientras se desplaza el calendario.

La aplicación incluye la edición 2026–2027. Con conexión, comprueba el [índice de calendarios](https://github.com/Aguillenpeche/MisalRomanoMovil/tree/main/prueba-propio/cee) al abrirla y al volver a usarla, una vez al día. El botón **Actualizar calendario y lecturas** permite comprobarlo en el momento y actualizar también las lecturas. El calendario se guarda por separado de las lecturas diarias. El proveedor de las lecturas sigue eligiendo los textos por fecha.

[El proceso de GitHub](https://github.com/Aguillenpeche/MisalRomanoMovil/actions/workflows/calendario-prueba.yml) consulta a la CEE cada semana y a diario en noviembre y diciembre. También se puede iniciar manualmente en GitHub. Comprueba los días de la semana, la continuidad de las fechas y la presencia de celebraciones, citas y prefacios. Registra el mes de la última comprobación. Solo añade ediciones nuevas y guarda los datos anteriores si falla la comprobación. Las revisiones del mismo curso y los cambios de formato requieren revisión. Los calendarios nuevos no añaden textos completos de lecturas ni amplían automáticamente los formularios especiales.

## Reproducir la prueba

En una copia limpia de Aguillenpeche/MisalRomano, revisión 1e189c08c386db7f83f34a0b7c95b6ec884acbac, aplica el parche de esta carpeta y ejecuta estos comandos con Node 24.

```sh
git apply cambios.patch
cd react
npm ci --ignore-scripts
VITE_PRUEBA_PROPIO=1 npm test
```

Solo se sirve la página de ensayo con sus recursos, iconos y licencias. Para esta ruta se omiten los enlaces al manifiesto y a las imágenes de instalación del HTML generado, y se indica a los motores de búsqueda que no indexen la prueba.
