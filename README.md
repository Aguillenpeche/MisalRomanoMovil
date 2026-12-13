# Misal Romano · La Santa Misa

Misal de los fieles preparado para leer en el teléfono. Esta edición parte de [MisalRomano](https://github.com/Aguillenpeche/MisalRomano/tree/fa13f6dec4c07aee4deeb26e0e74b930bdf5905f) de Antonio Guillén Peche · Godworker y mantiene el contenido del Ordinario, los 93 prefacios y las 10 plegarias eucarísticas de esa edición.

[Abrir el misal](https://aguillenpeche.github.io/MisalRomanoMovil/)

## Instalarlo

En iPhone, abre el enlace en Safari, pulsa **Compartir** y elige **Añadir a pantalla de inicio**. Activa **Abrir como app web** si aparece. En Android, abre el menú de Chrome y selecciona **Añadir a pantalla de inicio** o **Instalar aplicación**.

Abre el icono una primera vez con conexión. La sección **Instalación y uso sin conexión** confirma si se ha guardado la aplicación. Las voces y la posibilidad de mantener la pantalla encendida dependen del dispositivo, del navegador y de sus ajustes de energía.

## Durante la Misa

- **Comenzar la Misa** abre los ritos iniciales con los controles reducidos. **Índice** lleva a cada parte y **Salir** recupera los controles completos.
- **Preparar la Misa** permite elegir el prefacio y la plegaria del día. Es una selección manual, útil si se conocen de antemano.
- **Buscar** localiza oraciones por sus palabras, incluso sin tildes. **Guardar** crea un marcador y **Continuar** recupera la última posición.
- En **Aa** puedes elegir el tamaño, el tipo de letra, el interlineado, la alineación, el fondo, la voz y la fuente de las lecturas.
- Al pulsar la fecha se abre el calendario de lecturas. El misal indica si le falta el texto de un día. Las fiestas locales pueden variar.

## Contenido y datos

El Ordinario y los textos litúrgicos proceden de la edición original. Misal Romano, tercera edición, y Leccionario · © Conferencia Episcopal Española. Se mantienen los créditos de la aplicación de origen. Fuentes e iconos en [licencias.txt](licencias.txt).

El sitio es estático y se sirve desde GitHub Pages. Incorpora una copia inicial fechada de las lecturas y consulta el [archivo de lecturas](https://aguillenpeche.github.io/MisalRomano/lecturas.json) que prepara el proyecto original en la misma cuenta. Las fuentes disponibles son Ciudad Redonda y, para los días que la incluyen, La Misa de cada día. No se genera texto litúrgico. Si deja de actualizarse el proyecto original, las nuevas fechas dejarán de llegar.

La aplicación guarda marcadores, ajustes, posición y lecturas disponibles en el almacenamiento local de ese navegador. No hay sincronización entre dispositivos. Las voces del sistema pueden necesitar conexión. Al borrar los datos del sitio se pierde lo guardado.

## Mantenimiento

No hay dependencias de compilación. Sirve la carpeta mediante HTTPS o un servidor local de desarrollo. GitHub Pages puede publicar directamente la raíz. Al cambiar recursos del misal, actualiza el identificador de versión en `sw.js`. El navegador aplicará la nueva versión cuando se cierren las ventanas anteriores. Las cachés se limitan a esta aplicación.