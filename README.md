# SIGEPA MX

**Sistema Georreferenciado y Participativo para la Preservación y Sustentabilidad del Patrimonio Gastronómico Mexicano.**
Proyecto de Ingeniería de Software, ESCOM-IPN.

SIGEPA no es solo un recetario: cada receta está ubicada en su municipio, la publica una persona portadora de
saberes de su comunidad, pasa por moderación y se comparte con una licencia que ella elige.

## Qué hace

- **Mapa de México** con los 32 estados y 2,475 municipios (INEGI) y las recetas ubicadas en cada uno.
- **Búsqueda** por nombre, ingrediente, estado, municipio, región, tipo de platillo, dificultad y tiempo.
- **Publicación participativa:** solo portadores de saberes publican; un moderador valida antes de que aparezca, desde la pantalla **Moderación** (`moderacion.html`) o desde la ficha de la receta.
  Al publicar se pide consentimiento informado y se elige la licencia (saber comunitario o CC BY-NC-SA).
- **Asistente** sin servicios externos: "tengo 200 pesos para 4 personas", "¿dónde se recolecta la hierba santa?".
- **Costo estimado** de cada receta con precios de referencia (Profeco/SNIIM 2026).
- **Calendario de temporada:** qué ingredientes hay cada mes en cada estado y qué recetas los usan.
- **Modo cocina:** pasos en pantalla completa, lectura en voz alta, temporizadores detectados en el texto,
  comandos de voz ("siguiente", "repite") y pantalla siempre encendida.
- **Dictado por voz** al publicar, para quien prefiere contar la receta que escribirla.
- **Lenguas originarias:** interfaz en español, maya yucateco y náhuatl, y nombre del platillo en su lengua.
- **Datos abiertos:** todas las recetas validadas en GeoJSON y CSV para investigación.
- **App instalable (PWA)** que guarda lo visitado y funciona sin conexión.
- Fotos reales de **Wikimedia Commons** con su crédito y licencia.

## Probarlo en línea

La versión publicada corre en Render con la base en TiDB Cloud. Cómo publicarla: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

## Correrlo en tu computadora

Necesitas **Node.js 20 o más** y **MySQL 8** (o MariaDB).

```bash
cd backend
copy .env.example .env     # en Windows (en Mac/Linux: cp .env.example .env)
# abre .env y pon tu usuario y contraseña de MySQL
npm install
npm run build
npm start
```

Abre <http://localhost:3000>. **No hace falta cargar el SQL a mano:** al arrancar, la API crea la base `sigepa`,
sus tablas y los datos de ejemplo si no existen. Para volver a los datos de ejemplo: `npm run db:reiniciar`.

### Cuentas de ejemplo (contraseña `Sigepa2026`)

| Correo | Rol |
|---|---|
| administrador@sigepa.mx | Administrador |
| admin@sigepa.mx | Moderador |
| elena.martinez@correo.mx | Portadora de saberes (Oaxaca) |
| maria.pech@correo.mx | Portadora de saberes (Yucatán) |
| recolector@sigepa.mx | Recolector (Valle del Mezquital, Hidalgo) |
| investigador@sigepa.mx | Investigador |
| diego.ramirez@correo.mx | Usuario |

La base trae **68 recetas** de los 32 estados (67 validadas y 1 en revisión), de 18 portadores de saberes, con
327 ingredientes y 208 pasos.

## Estructura

```
backend/            API REST en NestJS + TypeORM; también sirve el front
  src/config/         variables de entorno
  src/database/       entidades TypeORM (una por tabla), conexión y creación automática
  src/common/         sesión JWT y guardias por rol
  src/dominio/        lógica pura: precios, costos, temporadas (con pruebas)
  src/modulos/        auth, usuarios, favoritos, recetas, comentarios, estados, archivos,
                      asistente, temporadas, alertas, administracion, investigacion,
                      datos-abiertos, salud
frontend/           HTML5, CSS3 y JavaScript (módulos ES, sin frameworks)
  js/nucleo/          API, idiomas, fotos, PWA
  js/componentes/     encabezado, tarjetas, mapa, asistente, modo cocina, dictado
  js/paginas/         un archivo por pantalla
database/           esquema.sql (12 tablas, vistas), datos.sql (catálogos y ejemplos) y roles.sql (6 tablas de roles)
docs/               base de datos, arquitectura, despliegue y mantenimiento
render.yaml         despliegue en Render
```

Más detalle en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md). Para cambios frecuentes (precios, campos nuevos,
traducciones, fotos): [docs/MANTENIMIENTO.md](docs/MANTENIMIENTO.md).

## Roles (`usuario.tipoUsu`)

| tipoUsu | Rol | Qué puede hacer |
|---|---|---|
| 1 | Moderador | Valida o rechaza recetas y modera comentarios |
| 2 | Usuario | Explora el mapa, busca, guarda favoritas y comenta |
| 3 | Portador(a) de saberes | Todo lo anterior y además **publica recetas** de su comunidad |
| 4 | Recolector(a) | Registra cuándo y dónde se obtiene un ingrediente en su zona (pantalla **Mis registros**, `recolector.html`); el equipo los valida y aparecen en el calendario de temporada |
| 5 | Investigador(a) | Consulta el **panel de investigación** (`investigacion.html`) con gráficas y descargas, y hace **registros asistidos**: publica la receta de un portador que no usa la plataforma, con su nombre, comunidad y consentimiento |
| 6 | Administrador(a) | Todo lo del moderador y además el **panel de administración** (`administracion.html`): asigna roles, publica alertas de veda o riesgo de ingredientes y oculta el punto exacto de recetas en lugares sensibles |

Los roles están en el catálogo `tipo_usuario`. Al crear la cuenta se elige usuario, portador, recolector o
investigador (los dos últimos piden su zona o su institución); un usuario puede pasar a portador desde
"Publicar receta", y el administrador puede cambiar el rol de cualquier cuenta. Las guardias leen el rol desde
la base en cada petición, así que un cambio de rol se aplica de inmediato.

## API

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/registro` | Crear cuenta |
| POST | `/api/auth/login` | Iniciar sesión (devuelve token JWT) |
| GET | `/api/auth/yo` | Sesión actual |
| GET | `/api/estados`, `/api/estados/:id` | Estados con número de recetas validadas |
| GET | `/api/recetas?q=&ing=&estado=&mun=&region=&tipo=&dificultad=&tiempoMax=&orden=&page=` | Búsqueda |
| GET | `/api/recetas/mapa`, `/api/recetas/regiones` | Puntos del mapa y regiones |
| GET | `/api/recetas/:id` | Detalle de una receta |
| GET | `/api/recetas/:id/costo?personas=` | Costo estimado de los ingredientes |
| POST / PUT / DELETE | `/api/recetas[/:id]` | Publicar, editar o borrar una receta propia (portador) |
| GET | `/api/recetas/pendientes` | Recetas por validar (moderador) |
| PATCH | `/api/recetas/:id/validacion` | Validar o rechazar (moderador) |
| GET / POST | `/api/recetas/:id/comentarios` | Comentarios |
| PATCH / DELETE | `/api/comentarios/:id` | Moderar o borrar un comentario |
| POST | `/api/asistente` | Pregunta al asistente (`{ mensaje }`) |
| GET | `/api/temporadas?mes=&estado=` | Ingredientes en temporada (catálogo + registros validados + alertas) |
| GET / POST / PUT / DELETE | `/api/temporadas/registros[/mios\|/:id]` | Registros de temporada propios (recolector) |
| GET / PATCH | `/api/temporadas/registros/pendientes`, `.../:id/validacion` | Validar registros (moderador) |
| GET | `/api/alertas?mes=` | Alertas de veda y riesgo activas |
| GET / POST / PUT / DELETE | `/api/alertas/todas`, `/api/alertas[/:id]` | Gestionar alertas (administrador) |
| GET / PATCH | `/api/admin/resumen`, `/api/admin/usuarios[/:id/rol]` | Resumen y cambio de rol (administrador) |
| GET / PUT / DELETE | `/api/admin/ubicaciones[/:idReceta]` | Ocultar o mostrar el punto exacto (administrador) |
| GET | `/api/investigacion/resumen` | Indicadores para investigación (investigador) |
| POST | `/api/auth/renovar` | Renueva el token con el rol vigente |
| GET | `/api/datos-abiertos/recetas.geojson`, `.../recetas.csv`, `.../temporadas.csv` | Datos abiertos |
| GET / PATCH | `/api/usuarios/:id`, `/api/usuarios/yo` | Perfil público y editar el propio |
| GET / PUT / DELETE | `/api/usuarios/yo/favoritos[/:idReceta]` | Mis favoritos (tabla `favorito`) |
| GET | `/api/usuarios/yo/recetas` | Mis aportes |
| POST | `/api/usuarios/yo/portador` | Pasar a portador de saberes |
| POST | `/api/uploads` | Subir fotografía (campo `foto`) |
| GET | `/api/salud` | Estado del servicio y de la base |

## Base de datos

Modelo relacional en **tercera forma normal** con 18 tablas: catálogos (`tipo_usuario`, `estado`, `municipio` con los
2,475 municipios del INEGI, `region`, `lengua`, `ingrediente`), entidades (`usuario`, `receta`), dependientes
(`paso`, `comentario`) y asociativas (`receta_ingrediente`, `favorito`), más dos vistas. Los roles agregan
`recolector` e `investigador` (datos propios de cada rol, 1:1 con `usuario`), `registro_temporada`,
`alerta_ingrediente`, `registro_asistido` y `ubicacion_restringida` (`database/roles.sql`). Llaves primarias y foráneas
con acciones referenciales, restricciones CHECK y UNIQUE, índices y transacciones.

Diccionario de datos, diagrama E-R, justificación de las formas normales y reglas de integridad:
**[docs/BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md)** (imagen del E-R en `docs/img/modelo-er.png`).

Si tienes una base creada con una versión anterior del proyecto, la API te avisará al arrancar: ejecuta
`npm run db:reiniciar` en `backend` para crear las tablas nuevas. Las tablas de los roles no necesitan eso:
`roles.sql` se aplica solo en cada arranque y no borra datos.

## Créditos

- Fronteras: Marco Geoestadístico de INEGI (versión de CONABIO). Mapas: © OpenStreetMap y Esri.
- Fotografías: Wikimedia Commons, con autor y licencia en la página **Créditos** del sitio.
- Tipografías Inter y Lora (SIL Open Font License), incluidas en `frontend/assets/fuentes`.
- Las traducciones al maya y al náhuatl son una primera versión que deben revisar hablantes de cada lengua.
