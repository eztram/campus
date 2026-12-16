<p align="center">
  <img src="docs/portada.png" width="100%" alt="eztram Campus · Todo tu curso, en un solo lugar. Inicio y tareas en los temas claro y oscuro.">
</p>

<p align="center">
  <a href="#prueba-campus"><strong>Probar la demo</strong></a> ·
  <a href="docs/instalacion.md">Instalación</a> ·
  <a href="docs/integracion.md">API</a> ·
  <a href="docs/despliegue.md">Despliegue</a> ·
  <a href="CONTRIBUTING.md">Contribuir</a> ·
  <a href="LICENSE">Licencia MIT</a>
</p>

# eztram Campus

¿Qué clase toca ahora? ¿Qué hay que entregar mañana? **eztram Campus** reúne el horario, las tareas y los eventos de un curso en una aplicación web que puedes instalar en el móvil. Cada estudiante lleva su propio registro de tareas realizadas.

Campus nació en el Taller de Electrónica de 5.º A de ITESA. En este repositorio encontrarás la interfaz en **React y Vite**, una demo local y las pruebas. Para usar cuentas y cursos reales necesitas conectar [servicios de sesión y datos](docs/integracion.md).

## Prueba Campus

Necesitas **Git**, **Node.js 24** y **npm**. Abre una terminal en la carpeta donde quieras descargar el proyecto.

```sh
git clone https://github.com/eztram/campus.git
cd campus
npm ci
npm run demo
```

Abre [127.0.0.1:5174/inicio](http://127.0.0.1:5174/inicio). Entrarás como Luna en un curso ficticio, sin cuenta de Google ni claves de API.

1. En **Horario**, selecciona **Electrónica** para filtrar las tareas de esa materia.
2. Abre **Circuitos en serie** y activa la casilla **Marcar como realizada**.
3. En **Cuenta**, comprueba tu progreso y cambia al tema oscuro.

El progreso de la demo se guarda en memoria hasta que reinicias el servidor. [Consulta la guía de instalación](docs/instalacion.md) si quieres cambiar el puerto, ejecutar las pruebas o trabajar con tu propia API.

## Un recorrido por Campus

<p align="center">
  <a href="docs/capturas/inicio.png"><img src="docs/capturas/inicio.png" width="31%" alt="Inicio de Luna con su clase actual y el horario del día"></a>
  <a href="docs/capturas/detalle.png"><img src="docs/capturas/detalle.png" width="31%" alt="Detalle de Circuitos en serie, fecha de entrega y casilla para marcarla como realizada"></a>
  <a href="docs/capturas/tareas.png"><img src="docs/capturas/tareas.png" width="31%" alt="Lista de tareas pendientes, filtros y fechas de entrega"></a>
</p>

<p align="center"><em>Capturas de la demo con datos ficticios · <a href="docs/recorrido.md">Ver también el horario semanal y el calendario de escritorio</a></em></p>

| Objetivo | Sección | Qué puedes hacer |
| --- | --- | --- |
| Organizar el día | **Inicio y Horario** | Consulta la clase actual, el aula, el siguiente bloque y los eventos del mes. |
| Planificar una entrega | **Tareas** | Filtra por materia, revisa materiales y distingue pendientes, vencidas y realizadas. |
| Revisar tu avance | **Cuenta** | Consulta el historial y cuánto tiempo antes de la entrega terminaste cada tarea. |
| Coordinar el curso | **Administración** | Publica asignaciones, administra accesos y lleva las hojas de cobro según tus permisos. |

La administración, las notificaciones reales, la tesorería y la integración con Moodle dependen de los servicios configurados por cada centro. La demo se centra en la experiencia del estudiante.

## Guías

- [Instalación y desarrollo local](docs/instalacion.md) · Requisitos, comandos y soluciones a errores habituales.
- [Guía para estudiantes](docs/recorrido.md) · Capturas, temas, instalación en el móvil y lectura sin conexión.
- [Integración con el servidor](docs/integracion.md) · Sesión, cursos, ejemplos de respuestas y rutas de la API.
- [Despliegue](docs/despliegue.md) · Compilación, Docker, Nginx y verificación de una versión.
- [Cómo contribuir](CONTRIBUTING.md) · Mapa del código, pruebas y propuestas de cambios.

## Comunidad y licencia

¿Encontraste un problema? [Abre una incidencia](https://github.com/eztram/campus/issues/new) con los pasos para reproducirlo usando la demo. Evita publicar datos de estudiantes o enlaces privados de cobro.

© 2026 eztram · [Licencia MIT](LICENSE) · [Sitio de Campus](https://campus.eztram.co/)
