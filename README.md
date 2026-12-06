# VIDLANZE · Workspaces de proyectos

Aplicación React funcional y separada, construida a partir de las capturas aportadas. Incluye workspaces, pedidos con saldo de videos pendientes, chat, archivos y revisión de entregas. Incorpora videos sintéticos de prueba por defecto. No modifica la aplicación original.

Repositorio público: [bitlands-video-workspace](https://github.com/juanzuluagacerum-design/bitlands-video-workspace). El código se distribuye con [licencia MIT](LICENSE); las dependencias conservan sus licencias, incluidas en `licenses/`.

Para descargar y ejecutar desde GitHub:

```sh
git clone https://github.com/juanzuluagacerum-design/bitlands-video-workspace.git
cd bitlands-video-workspace
npm ci
npm run build
npm start
```

Abrir `http://127.0.0.1:4179`. Requiere Node.js 22.12+ y npm. Los pedidos, mensajes y archivos se almacenan en el navegador; publicar el frontend no conecta todavía un backend compartido.

## Funciones entregadas

- **Workspace por proyecto:** el título y «Abrir workspace» llevan a `/dashboard/projects/:projectId`. Cada proyecto tiene identificador, editor, tarifa, briefing y cantidad propios. Las rutas soportan acceso directo, recarga y navegación atrás/adelante.
- **Pedido de videos:** barra superior con «− cantidad +», edición directa con teclado, total actualizado al escribir y tarifa del editor correspondiente. Cantidad mínima: 1. No se impone un máximo comercial; cantidades y cálculos usan `BigInt`, sujetos a los recursos del navegador.
- **Guardado independiente:** cada cantidad se guarda automáticamente en `localStorage` bajo una clave por ID de proyecto. Se conservan los cambios al recargar y se escuchan actualizaciones entre pestañas del mismo origen.
- **Validación visible:** los valores vacíos, negativos, fraccionarios o no numéricos muestran un aviso y un total vacío. No se persisten como un pedido válido. Escape restaura el último valor válido. Las flechas arriba/abajo también ajustan la cantidad.
- **Crear proyectos de prueba:** «Nuevo Proyecto» permite definir título, editor, tarifa USD y briefing, y abre su workspace. La búsqueda y la ordenación del listado funcionan.
- **Cabecera fija y simplificada:** el título y las opciones ocupan el borde superior del workspace y sustituyen la barra global y las migas de navegación. Debajo aparecen primero el estado del proyecto, sin cambios en su contenido, y después los videos. Se retiraron las tarjetas de briefing, editor y resumen inferior del workspace. El contenido se desplaza en su propia columna; la cabecera y el chat permanecen visibles. El chat conserva sus componentes, estilos y funciones.
- **Chat por proyecto:** historial completo de mensajes locales, con remitente, fecha y hora; envío con Enter o botón; Shift+Enter añade una línea. El borrador se conserva por proyecto y remitente. El campo se agranda o reduce arrastrando su borde superior; también admite flechas del teclado y botón de ampliación. No se inventa ni importa historial de la aplicación original.
- **Material crudo y entregas:** las dos pestañas de la cabecera muestran archivos separados. Se admite selección múltiple o arrastre de videos y paquetes ZIP. Los archivos binarios se conservan en IndexedDB y se pueden descargar; los videos compatibles se reproducen en la aplicación.
- **Revisión por archivo:** cada entrega tiene estado pendiente/aprobado/rechazado y una nota propia. «Guardar nota» conserva el comentario sin cambiar la decisión. «Aprobar» y «Rechazar» guardan también la nota actual. El editor ve las decisiones y comentarios del cliente.
- **Hacer pedido:** registra la cantidad elegida, la tarifa y el importe; suma al saldo pendiente del proyecto y conserva el desglose «Videos que tenías + Videos que pediste = Total al pedir». El saldo actual disminuye con las entregas y es independiente del total histórico del último pedido. El doble clic y los reintentos con el mismo identificador no duplican un pedido. Después de confirmar se puede pulsar «Nuevo pedido» o cambiar la cantidad.
- **Descuento por entrega:** un archivo editado descuenta un video al guardarse; un ZIP exige indicar la cantidad que contiene. El material crudo no descuenta. Aprobar no vuelve a descontar; rechazar devuelve la cantidad al saldo y volver a aprobar la consume otra vez, siempre que quede saldo. Guardar una nota no afecta al saldo. No se permite entregar más videos de los pendientes ni obtener saldos negativos.
- **Contenido de prueba por defecto:** solo `gaming-editor` carga 6 videos crudos y 6 editados sintéticos de dos segundos, numerados y con colores distintos. Hay una aprobación y un rechazo con notas de ejemplo. Un pedido marcado como prueba deja 5 videos pendientes iniciales (10 pedidos, 5 entregas vigentes). La carga es atómica y se realiza una sola vez, sin reemplazar datos existentes ni reiniciar anotaciones. Los proyectos nuevos permanecen vacíos.

## Probar pedidos y saldo

1. En el proyecto de ejemplo, comprobar los **5 videos pendientes**. Seleccionar **4** y pulsar **Hacer pedido**: el saldo pasa a **9** y el desglose muestra **5 + 4 = 9**.
2. Cambiar a **Editor**, abrir **Videos editados** y subir un video: el saldo pasa a **8**. Para un ZIP, indicar los videos incluidos y confirmar la entrega.
3. Volver a **Cliente**. Aprobar mantiene el saldo; rechazar la entrega devuelve sus videos a pendientes. Escribir una anotación y pulsar **Guardar nota** no cambia el saldo.
4. Recargar: pedidos, archivos, notas y saldo se conservan. Hacer scroll en cada pestaña: el contenido se desplaza mientras la cabecera y el chat permanecen visibles.
5. Las miniaturas y los nombres `demo-*` identifican el material sintético; se puede descargar y volver a subir para probar nuevas entregas. No contiene personas ni material de terceros.

## Probar la segunda parte

1. Abrir un proyecto. La vista inicial es **Cliente**. En «Videos no editados», seleccionar **Subir material** o arrastrar archivos.
2. Escribir en el chat y enviar. Arrastrar la pequeña barra superior del campo de escritura para cambiar su altura.
3. Con videos pendientes en el saldo, cambiar **Vista de prueba → Editor** y abrir «Videos editados». Usar **Subir entrega** para añadir videos o un ZIP, indicando su cantidad. Desde esa vista también se puede probar una respuesta en el chat.
4. Volver a **Cliente**, abrir «Videos editados» y aprobar o rechazar cada entrega con su nota. Recargar para comprobar que siguen guardadas.
5. Cambiar de proyecto: no se comparten archivos, mensajes, notas ni cantidades.

El selector Cliente/Editor sirve exclusivamente para probar ambos lados en esta aplicación local. No autentica a nadie ni envía mensajes a personas reales. En pantallas pequeñas el chat se abre con el botón «Chat con el editor»; en escritorio permanece a la derecha. Una comprobación de interfaz utiliza el proyecto ya existente «Proyecto de prueba — Reels», con mensajes explícitamente marcados como pruebas y videos sintéticos; estos datos están en el navegador de pruebas, no en el código inicial.

## Abrir la entrega compilada

La entrega local/ZIP incluye `dist/` compilado. En GitHub este directorio está excluido: generarlo con `npm ci` y `npm run build` antes de iniciar. No se abre haciendo doble clic en `index.html`: debe servirse por HTTP para que funcionen las rutas y los módulos.

Con Node.js instalado, desde la raíz del proyecto:

```sh
node scripts/serve.mjs
```

Abrir `http://127.0.0.1:4179/dashboard/projects`. El servidor local solo escucha en `127.0.0.1`. En este equipo también se entrega `INICIAR.cmd`, que localiza Node o el runtime instalado de Codex y abre la aplicación.

## Desarrollo

Requiere Node.js 22.12+ y npm.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npm start
```

Las fuentes están incluidas mediante paquetes npm; no se consulta Google Fonts en tiempo de ejecución. No hay servicios de generación, claves, cuentas externas ni bibliotecas de pagos.

## Mapa del código para integrar

| Archivo | Responsabilidad |
| --- | --- |
| `src/main.jsx` | Dashboard, navegación principal y formulario de nuevo proyecto. |
| `src/components.jsx` | Enlaces y componentes compartidos de estado y progreso. |
| `src/workspace/Workspace.jsx` | Cabecera fija, cantidad, registro de pedidos, saldo y selector de vista. |
| `src/workspace/ChatPanel.jsx` | Historial, borrador, envío y campo de escritura redimensionable. |
| `src/workspace/VideoLibrary.jsx` | Subida múltiple, reproducción, descarga, notas y decisiones por archivo. |
| `src/workspace/store.js` | Adaptador asíncrono de IndexedDB, validación de roles y transacciones. |
| `src/workspace/demo.js`, `public/demo/` | Inicialización única y videos de prueba incluidos en el proyecto. |
| `src/workspace/useWorkspace.js` | Carga y sincronización de la interfaz y de pestañas del mismo origen. |
| `src/domain.js` | Validación, cálculo exacto en centavos, formato y correspondencia de rutas. |
| `src/repository.js` | Adaptador de almacenamiento y proyecto de ejemplo. |
| `src/styles.css`, `src/workspace/workspace.css`, `src/workspace/clean-layout.css`, `src/workspace/orders.css` | Diseño y adaptación de la cabecera, saldo y contenido. |
| `tests/*.test.js` | 39 pruebas de cantidades, pedidos, entregas, migración, concurrencia y datos de ejemplo. |
| `scripts/generate-demo-videos.py` | Generador opcional de los videos sintéticos (Python + Pillow); no se necesita para ejecutar la app. |
| `vercel.json` | Build Vite y reescritura de rutas a la SPA. |
| `scripts/serve.mjs` | Servidor local de la compilación, sin dependencias. |

### Contrato de datos

```js
{
  id: 'project-id',
  title: 'Título del proyecto',
  editor: 'Nombre del editor',
  unitPriceCents: '1200', // USD 12.00; cadena decimal de centavos
  status: 'briefing', // briefing | editing | review | completed
  createdAt: '2026-12-06T17:00:00.000Z',
  deliveryDate: null, // o YYYY-MM-DD
  investedCents: '0',
  brief: 'Instrucciones del proyecto'
}
// Cantidad por proyecto: cadena decimal entera positiva, p. ej. '1000'.
// Total calculado: totalCents('1000', '1200') === '1200000'.
```

Cantidades y centavos se serializan como cadenas porque JSON no soporta `BigInt`. No convertir a `Number` en una API si se desea conservar la precisión para cantidades muy grandes. El total de la selección se deriva de cantidad × tarifa. Cada pedido confirmado guarda una instantánea de esos valores para conservar su importe histórico.

### Integración con la aplicación original

1. Sustituir `createRepository` por la API autenticada del producto, incorporando carga y guardado asíncronos para proyectos y cantidades. Este adaptador es síncrono. Sustituir también `createWorkspaceStore` para pedidos, chat, archivos y revisiones; mantener la idempotencia de `placeOrder(projectId, actor, quantity, unitPriceCents, requestId)` y la atomicidad de pedidos/entregas/revisiones. Eliminar `ensureDemoWorkspace` y `seedDemo` al integrar en producción; importar el saldo inicial real desde el backend, nunca desde la cantidad seleccionada.
2. Conservar los IDs reales de proyecto y usar el router existente para `/dashboard/projects/:projectId`; `AppLink` y `matchRoute` son la navegación mínima de esta entrega.
3. Obtener la tarifa de la oferta/contrato del editor desde el servidor. El formulario local permite introducirla para probar el prototipo; no representa permisos de un cliente para modificar una tarifa contratada.
4. Validar en el servidor el acceso al proyecto, la cantidad y la tarifa. Antes de cobrar, recalcular allí el importe con la tarifa autorizada. Esta entrega registra pedidos locales de prueba; no envía órdenes al producto original ni procesa pagos.
5. Si el producto establece un límite comercial de videos o un máximo aceptado por su pasarela, aplicarlo en frontend y backend. La demo solo impone enteros positivos.
6. Reemplazar el selector de prueba por el rol de la sesión autenticada. Verificar en el servidor la membresía del proyecto y que el cliente suba material crudo, el editor entregue archivos y solo el cliente apruebe/rechace. Las validaciones de esta demo no son una frontera de seguridad.
7. Guardar videos en el almacenamiento de archivos del producto y metadatos en su base de datos; usar URLs de acceso autorizado y sus límites de tamaño. Guardar mensajes con IDs de usuario y timestamps del servidor. Reemplazar `BroadcastChannel` por el mecanismo de sincronización del producto para participantes en otros dispositivos.

### Datos de colaboración

Base local `vidlanze-collaboration-v1`, esquema **2**: almacenes `messages`, `files`, `blobs` y `orders`. La migración conserva los datos del esquema 1. Mensajes, archivos y pedidos están indexados por `projectId`. Cada binario se guarda junto a sus metadatos y la validación del saldo en una transacción; una subida solo se informa como exitosa después de su confirmación. Las revisiones verifican proyecto, tipo de archivo, rol y saldo antes de modificarlo. Los archivos con el mismo nombre reciben IDs diferentes y no se sobrescriben.

- Mensaje: `id`, `projectId`, `actor` (`client`/`editor`), `text`, `createdAt`.
- Archivo: `id`, `projectId`, `kind` (`raw`/`edited`), `actor`, `name`, `type`, `size`, `isArchive`, `deliveryQuantity`, `createdAt`, `status` (`pending`/`approved`/`rejected`), `note`, `reviewedAt` y `demo` opcional.
- Pedido: `id` idempotente, `projectId`, `quantity`, `unitPriceCents`, `totalCents`, `before`, `after`, `sequence`, `createdAt` y `demo` opcional.
- Saldo derivado: `ordered` es la suma de pedidos; `delivered` suma `deliveryQuantity` de entregas no rechazadas; `pending = ordered - delivered`. Las transacciones que modifican estos registros comparten almacenes y evitan pérdidas de actualizaciones entre pestañas. Las entregas anteriores al esquema 2 no descuentan de los pedidos nuevos, pues no existía un saldo confirmado al subirlas.
- Binario: `id` del archivo, `projectId` y `blob`.
- Borrador: clave `vidlanze-chat-draft:v1:<projectId>:<actor>` en `localStorage`.

No se fija un máximo artificial al archivo; se aplica la cuota real de IndexedDB del navegador. Si una subida falla, se muestra el error y se conserva el resto de archivos guardados. No hay subida a la nube. El reproductor depende de los códecs admitidos por el navegador; un archivo incompatible puede descargarse. Los ZIP se descargan como paquetes y no se extraen en la aplicación. Los mensajes admiten 10.000 caracteres y las notas 4.000.

El almacenamiento es **local al navegador y al origen**. No hay autenticación, sincronización entre dispositivos ni base de datos remota compartida en esta entrega. Las pestañas del mismo origen pueden actualizarse mediante `BroadcastChannel`. Abrir el proyecto en otro navegador, puerto o dominio no comparte los datos. Un nuevo despliegue arranca con el proyecto de ejemplo y sus 12 videos sintéticos incluidos; las demás modificaciones hechas durante las pruebas del navegador no se incorporan al código fuente. Borrar los datos del sitio elimina su almacenamiento local.

La marca, el título del proyecto, el editor, el estado, la fecha y los indicadores iniciales reproducen la captura del usuario. La tarifa de USD 12 por video procede de su ejemplo, no de una consulta al contrato real. El briefing inicial es texto de demostración. Los demás módulos del menú están deshabilitados porque quedan fuera de las funciones desarrolladas. Favoritos es solo un estado de interfaz de la sesión.

## GitHub y Vercel

La entrega utiliza un repositorio independiente, con `.gitignore`, dependencias fijadas en `package-lock.json` y configuración de Vercel. La reescritura SPA se aplica a `/dashboard/*`; los videos de `/demo/*` se sirven como archivos estáticos.

1. Subir la raíz del proyecto a un repositorio GitHub elegido por el propietario. No subir `node_modules/`, `.local/` ni credenciales.
2. Importar ese repositorio en Vercel con framework **Vite**, build **`npm run build`** y salida **`dist`**. No se requieren variables de entorno para la demo.
3. Abrir una URL de workspace directamente y recargarla para comprobar la reescritura SPA.

La guía oficial de Vite documenta el despliegue de proyectos Vite mediante Git en Vercel: https://vite.dev/guide/static-deploy#vercel . El diseño del estado y el total derivado sigue los principios de estado coordinado de React: https://react.dev/learn/sharing-state-between-components . Ambas fuentes se consultaron y abrieron durante el trabajo.

Para el almacenamiento de archivos y datos estructurados se consultó y abrió la documentación de IndexedDB de MDN: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API . También se consultó la referencia de redimensionamiento: https://developer.mozilla.org/en-US/docs/Web/CSS/resize . El chat usa un controlador de puntero propio en el borde superior, para poder ampliarse hacia arriba dentro del panel fijo.

## Verificación realizada — 6 de diciembre de 2026

- Compilación de producción completada con Vite 7.3.8.
- `node --test tests/*.test.js`: 39 pruebas aprobadas (12 de cantidades/rutas, 13 de colaboración, 11 de pedidos/saldos y 3 de contenido de prueba).
- Navegador integrado: clic en título → workspace; + y −; 1 × USD 12 = USD 12; 2 × USD 12 = USD 24; escritura de 1000 → USD 12,000; recarga conserva 1000.
- Segundo proyecto creado en la sesión de prueba: tarifa USD 25.50, cantidad 7 → USD 178.50; el proyecto anterior mantuvo su cantidad y tarifa.
- Cantidad negativa: aviso visible y total «—»; cantidad 9,007,199,254,740,993 → total exacto USD 108,086,391,056,891,916.00.
- Búsqueda con coincidencia y sin coincidencia; menú móvil; revisión visual de escritorio y móvil sin desbordamiento horizontal observado.
- No se observaron errores o advertencias de consola durante esas comprobaciones.
- Chat: mensaje de cliente y respuesta desde la vista editor conservados al recargar, con saltos de línea. Arrastre real del borde: altura del campo cambió de 176 a 254 píxeles.
- Scroll independiente: contenido desplazado unos 369 píxeles mientras la cabecera y el chat conservaron sus coordenadas verticales.
- Subida de un video sintético como material crudo y subida múltiple de dos videos y un ZIP como entregas. Reproductor WebM con duración de 2 segundos, contenido decodificado y reproducción iniciada sin error.
- Un video aprobado y otro rechazado, con notas diferentes conservadas al recargar; nota independiente en el ZIP sin cambiar su estado pendiente. Vista editor con comentarios visibles y sin controles de aprobación.
- Antes de añadir el contenido por defecto, proyecto gaming sin mensajes ni archivos del proyecto Reels, comprobando aislamiento desde la interfaz.
- Revisión de móvil sin desbordamiento horizontal; apertura y cierre del chat y restauración del tamaño normal de la vista previa.

Estas pruebas describen lo comprobado en la entrega local. No sustituyen las pruebas de integración con el backend y los permisos de la aplicación original.

### Comprobaciones de pedidos y videos por defecto

- Proyecto Reels: pedido de 5 y después doble clic en pedido de 4; saldo final 9, sin duplicación. Desglose 5 + 4 = 9.
- Subida de un WebM: saldo 8. ZIP declarado con 2 videos: saldo 6. Rechazo del WebM: saldo 7. Recarga conservó el saldo y el desglose del pedido.
- Vista móvil de 390 × 844: botón de pedido y saldo visibles, sin desbordamiento horizontal observado. Consola sin errores ni advertencias.
- Gaming: carga automática de 6 crudos y 6 editados; saldo inicial 5. Los 12 reproductores decodificaron 320 × 180, duración de 2 segundos y sin errores; se inició la reproducción de una entrega desde la interfaz.
- Anotación escrita en `demo-edited-05.webm` conservada tras recargar. Siguen existiendo 6 archivos por sección, sin duplicados.
- Scroll observado de unos 358 píxeles en crudos y 1001 en editados; cabecera en y = 0 y chat en la misma posición vertical antes y después.

El diseño de las operaciones de almacenamiento se contrastó con la documentación de [transacciones de IndexedDB de MDN](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction): las escrituras se confirman en `complete` y un aborto revierte la transacción. Las comprobaciones anteriores son observaciones del código, pruebas automatizadas y navegador local, no una certificación de un backend externo.
