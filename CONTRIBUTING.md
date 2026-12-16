[← eztram Campus](README.md) · [Instalación](docs/instalacion.md) · [Integración](docs/integracion.md)

# Contribuir a eztram Campus

Puedes empezar con un error que hayas visto, una mejora de accesibilidad, una prueba o una corrección de la documentación. La [demo](docs/instalacion.md) permite trabajar sin acceso a un curso real.

## Informar de un problema

[Abre una incidencia](https://github.com/eztram/campus/issues/new) con la ruta, los pasos para reproducir el problema, el resultado esperado y lo que ocurrió. Indica el navegador y si usabas la demo o una instalación propia. Para problemas visuales, añade el ancho de la pantalla y el tema.

Usa datos ficticios en capturas y ejemplos. Omite nombres reales, correos de estudiantes, cookies, credenciales, archivos privados y enlaces de cobro. Si el problema expone datos o permite acceder a otra cuenta, comunícalo en privado a [soporte de eztram](mailto:support@eztram.co).

## Preparar un cambio

1. Crea una bifurcación en GitHub y clona tu copia. Si ya tienes permiso de escritura, puedes crear una rama en tu clon.
2. Desde la raíz del proyecto, crea una rama descriptiva y arranca la demo.

```sh
git switch -c mejora/filtros-de-tareas
npm ci
npm run demo
```

3. Reproduce el comportamiento. Si corriges un error, añade una prueba junto al módulo en un archivo `*.test.js` o `*.test.jsx`.
4. Comprueba tu cambio en móvil y escritorio. Si afecta a la interfaz, revisa también el teclado y ambos temas.
5. Ejecuta las comprobaciones, revisa los archivos que vas a incluir y abre una solicitud de cambios hacia `main`.

```sh
npm test
npm run build
git diff --check
git status --short
```

En la solicitud incluye el motivo del cambio, cómo probarlo y qué comprobaciones ejecutaste. Si cambiaste la interfaz, adjunta capturas de la demo. Para una prueba concreta puedes ejecutar `npm test -- src/academic/academic.test.js`.

## Dónde trabajar

| Archivos | Responsabilidad |
| --- | --- |
| [src/App.jsx](src/App.jsx) y [src/pages/](src/pages/) | Rutas, navegación y páginas del estudiante. |
| [src/academic/](src/academic/) | Fechas, materias, recursos y horarios. |
| [src/account/](src/account/) | Sesión, curso activo y progreso personal. |
| [src/admin/](src/admin/) y [src/member/](src/member/) | Permisos, asignaciones, cobros y vistas del curso. |
| [src/external/](src/external/) | Materiales, tareas y eventos de plataformas externas. |
| [src/api.js](src/api.js) y [src/config.js](src/config.js) | Peticiones públicas, académicas y de notificaciones. |
| [public/sw.js](public/sw.js) y [public/sw-logic.js](public/sw-logic.js) | Caché de la aplicación y notificaciones. Revisa `CACHE_NAME` si cambias los recursos precargados. |
| [docs/demo/](docs/demo/) | Datos ficticios y servidor local de la demo. |

La versión de producción se construye por separado. Evita usar cuentas o servicios de producción para probar un cambio.
