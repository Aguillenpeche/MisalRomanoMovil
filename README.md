# Misal Romano · La Santa Misa

[Abrir el misal en el móvil](https://aguillenpeche.github.io/MisalRomanoMovil/)

Edición móvil basada en [MisalRomano](https://github.com/Aguillenpeche/MisalRomano/tree/fa13f6dec4c07aee4deeb26e0e74b930bdf5905f), de Antonio Guillén Peche · Godworker. La interfaz y los textos usan Manrope, la misma fuente de Cesta Clara. Cardo se reserva para los signos litúrgicos. Se mantienen los tres fondos y la división silábica de la edición original. El bloque litúrgico incluye el Ordinario, los 93 prefacios y las 10 plegarias eucarísticas de esa edición.

## Instalación

En iPhone, abre el enlace en Safari, pulsa **Compartir** y elige **Añadir a pantalla de inicio**. Deja **Abrir como app web** activado si aparece. En Android, abre el menú de Chrome y selecciona **Añadir a pantalla de inicio** o **Instalar aplicación**.

Abre el icono por primera vez con conexión. En **⋯ → Instalación y uso sin conexión** puedes comprobar si se han guardado los archivos necesarios.

## Uso

- Las cuatro pestañas siguen siendo **Misa**, **Lecturas**, **Prefacios** y **Plegarias**. Al volver desde un texto, la app recuerda la posición en la página anterior.
- En la portada, pulsa la fecha para consultar el calendario o la cinta para abrir los marcadores. Los accesos **Lecturas de hoy** y **Preparar** abren las lecturas y la preparación de la Misa. Aparecen las lecturas guardadas en el teléfono y se indica si falta alguna fecha.
- En **Aa** puedes elegir el tamaño, el fondo, la fuente de las lecturas, la alineación, el interlineado y la voz.
- Abre **⋯** para buscar una frase sin necesidad de tildes, volver a la última lectura, utilizar marcadores o consultar el índice. **Preparar la Misa** permite seleccionar manualmente el prefacio y la plegaria del día.
- El botón **En Misa** oculta las pestañas y solicita mantener encendida la pantalla. Se aparta al desplazarse hacia abajo. Toca el texto para que vuelva a aparecer. Las voces y el bloqueo de la pantalla dependen del teléfono y del navegador.

## Escuchar el Misal

En **Aa → Interlineado y voz**, pulsa **Probar lectura continua** en iPhone o iPad, o **Probar voz** en otros dispositivos. En el iPhone y el iPad las dos frases se envían juntas, igual que los párrafos de cada lectura. Si el dispositivo informa del avance de la voz, se va señalando cada párrafo. **Voz del teléfono** deja que el navegador elija la voz para español de España. Si seleccionas una voz de la lista, el Misal mantiene esa voz durante la lectura, incluso al pausar y saltar de párrafo. Si falta al empezar, avisa para que puedas elegir otra.

El iPhone puede reservar algunas voces de Siri para sus funciones de accesibilidad. Para usar el lector del iPhone o del iPad con su propia configuración, sigue estos pasos.

1. Abre **Ajustes → Accesibilidad → Lectura y voz**. Activa **Leer pantalla** y selecciona la voz que prefieras en **Voces**.
2. En **Aa → Interlineado y voz → Voz en español** elige **Leer pantalla** para tu dispositivo.
3. Pulsa **Probar Leer pantalla** o abre una lectura y pulsa **Escuchar las lecturas**. Cuando aparezca el texto, desliza dos dedos hacia abajo desde el borde superior de la pantalla. Utiliza los controles del sistema para pausar o cambiar la velocidad.

Más información en la [guía del iPhone](https://support.apple.com/es-es/guide/iphone/iph96b214f0/ios).

## Lecturas, datos y créditos

Misal Romano, tercera edición, y Leccionario · © Conferencia Episcopal Española. Edición de Antonio Guillén Peche · Godworker. [Licencias de fuentes e iconos](licencias.txt).

El sitio se sirve desde GitHub Pages. Incluye una copia inicial fechada de las lecturas y consulta el [archivo de lecturas](https://aguillenpeche.github.io/MisalRomano/lecturas.json) que prepara el proyecto original en la misma cuenta. Las fuentes disponibles son Ciudad Redonda y, para los días que la incluyen, La Misa de cada día. Las fiestas locales pueden variar. Si el proyecto original deja de actualizarse, dejarán de llegar nuevas lecturas.

Los marcadores, los ajustes, la posición y las lecturas se guardan en el navegador de cada dispositivo. Al borrar los datos del sitio se pierde lo guardado. Las voces del sistema pueden necesitar conexión.

## Código y pruebas

El proyecto es estático y utiliza módulos JavaScript nativos. Los estilos generales están en `misal.css` y los ajustes de usabilidad en `movil.css`. La navegación está en `misal.js` y `rutas.js`. El módulo `movimiento.js` gestiona los desplazamientos y respeta el ajuste de reducción de movimiento del dispositivo. El tratamiento de las lecturas, el texto, la voz y la instalación se separa en `lecturas.js`, `texto.js`, `voz.js` e `instalacion.js`.

Para desarrollar, sirve la raíz del proyecto mediante HTTPS o un servidor local. Para ejecutar las pruebas usa `node --test pruebas.mjs` con Node 24. Las pruebas incluyen una comparación de la huella SHA-256 del bloque litúrgico con la edición original, comprobaciones de enlaces, desplazamientos, fechas y fuentes, y una simulación sin red.

La rama `gh-pages` publica la raíz en GitHub Pages. Para actualizar la app, revisa la lista de recursos y cambia el identificador de versión de `sw.js` al cambiar los archivos de la aplicación. Tras verificar los cambios en `main`, avanza `gh-pages` al mismo commit. La actualización se aplica al volver a abrir la app. El servicio sin conexión limita sus archivos y su limpieza al directorio de este misal.
