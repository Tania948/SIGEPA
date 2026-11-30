# Base de datos de SIGEPA

Modelo relacional normalizado a **tercera forma normal (3FN)**, implementado en MySQL 8 (compatible con MariaDB 10.4+
y TiDB Cloud). El script está en [`database/esquema.sql`](../database/esquema.sql) y los datos en
[`database/datos.sql`](../database/datos.sql). Las tablas de los roles recolector, investigador y administrador
están en [`database/roles.sql`](../database/roles.sql), que la API aplica en cada arranque sin borrar datos.

| Tipo | Tablas |
|---|---|
| Catálogos | `tipo_usuario`, `estado`, `municipio`, `region`, `lengua`, `ingrediente` |
| Entidades principales | `usuario`, `receta` |
| Dependientes | `paso` (composición 1:N de receta), `comentario` |
| Asociativas (M:N) | `receta_ingrediente`, `favorito` |
| Datos de rol (1:1 con usuario) | `recolector`, `investigador` |
| Roles (`roles.sql`) | `registro_temporada`, `alerta_ingrediente`, `registro_asistido`, `ubicacion_restringida` |
| Vistas | `v_recetas_por_estado`, `v_receta_ficha` |

Datos de ejemplo: 6 roles, 32 estados, 2,475 municipios (INEGI), 48 regiones, 15 lenguas, 196 ingredientes,
24 cuentas, 68 recetas con 327 ingredientes y 208 pasos, 4 comentarios y 6 favoritos.

---

## 1. Identificación de entidades, atributos y relaciones

| Entidad | Descripción | Llave primaria | Llaves foráneas | Relaciones y cardinalidad |
|---|---|---|---|---|
| tipo_usuario | Catálogo de roles del sistema. | idTipo | — | tipo_usuario 1:N usuario |
| estado | Entidades federativas (clave INEGI). | idEstado | — | estado 1:N municipio; estado 1:N region |
| municipio | Municipios del Marco Geoestadístico del INEGI. | cveMun | idEstado | municipio 1:N receta |
| region | Regiones culturales de cada estado. | idRegion | idEstado | region 1:N receta (opcional) |
| lengua | Lenguas originarias en que se nombra un platillo. | idLengua | — | lengua 1:N receta (opcional) |
| ingrediente | Catálogo de ingredientes. | idIngrediente | — | ingrediente 1:N receta_ingrediente |
| usuario | Cuenta de moderador, usuario o portador(a) de saberes. | idUs | tipoUsu | usuario 1:N receta; 1:N comentario; 1:N favorito |
| receta | Saber culinario compartido por un portador, ubicado en su municipio. | idReceta | idUsuario, cveMun, idRegion, idLengua | receta 1:N receta_ingrediente; 1:N paso; 1:N comentario; 1:N favorito |
| receta_ingrediente | Ingrediente usado en una receta, con cantidad y unidad (resuelve receta M:N ingrediente). | (idReceta, idIngrediente) | idReceta, idIngrediente | receta 1:N; ingrediente 1:N |
| paso | Paso de preparación de una receta. | (idReceta, numPaso) | idReceta | receta 1:N paso (composición) |
| comentario | Comentario de un usuario sobre una receta, con moderación. | idComentario | idReceta, idUsuario | receta 1:N; usuario 1:N |
| favorito | Receta que un usuario guarda (resuelve usuario M:N receta). | (idUs, idReceta) | idUs, idReceta | usuario 1:N; receta 1:N |
| recolector | Datos propios de una cuenta recolectora: estado y zona de trabajo. | idUs | idUs, idEstado | usuario 1:1 recolector |
| investigador | Datos propios de una cuenta investigadora: institución. | idUs | idUs | usuario 1:1 investigador |
| registro_temporada | Cuándo y cómo se obtiene un ingrediente en un estado, con fuente y fecha (RF15). | idRegistro | idUs, idIngrediente, idEstado | usuario 1:N; ingrediente 1:N; estado 1:N |
| alerta_ingrediente | Alerta de veda o riesgo de un ingrediente, nacional o por estado. | idAlerta | idIngrediente, idEstado, idUs | ingrediente 1:N; estado 1:N (opcional) |
| registro_asistido | Receta que un investigador registró por un portador que no usa la plataforma. | idReceta | idReceta | receta 1:1 (opcional) |
| ubicacion_restringida | Receta cuyo punto exacto se oculta al público. | idReceta | idReceta, idUs | receta 1:1 (opcional) |

Las dos relaciones muchos a muchos del dominio (una receta tiene muchos ingredientes y un ingrediente aparece en
muchas recetas; un usuario guarda muchas recetas y una receta la guardan muchos usuarios) se resuelven con tablas
asociativas con llave primaria compuesta. `receta_ingrediente` además lleva los atributos propios de la relación:
cantidad, unidad, orden y nota.

---

## 2. Diagrama Entidad-Relación

```mermaid
erDiagram
    TIPO_USUARIO ||--o{ USUARIO : "clasifica"
    ESTADO ||--o{ MUNICIPIO : "contiene"
    ESTADO ||--o{ REGION : "se divide en"
    MUNICIPIO ||--o{ RECETA : "es origen de"
    REGION |o--o{ RECETA : "ubica"
    LENGUA |o--o{ RECETA : "nombra"
    USUARIO ||--o{ RECETA : "comparte"
    RECETA ||--|{ RECETA_INGREDIENTE : "lleva"
    INGREDIENTE ||--o{ RECETA_INGREDIENTE : "se usa en"
    RECETA ||--|{ PASO : "se prepara con"
    RECETA ||--o{ COMENTARIO : "recibe"
    USUARIO ||--o{ COMENTARIO : "escribe"
    USUARIO ||--o{ FAVORITO : "guarda"
    USUARIO ||--o| RECOLECTOR : "es"
    USUARIO ||--o| INVESTIGADOR : "es"
    USUARIO ||--o{ REGISTRO_TEMPORADA : "registra"
    INGREDIENTE ||--o{ REGISTRO_TEMPORADA : "se obtiene"
    ESTADO ||--o{ REGISTRO_TEMPORADA : "ubica"
    INGREDIENTE ||--o{ ALERTA_INGREDIENTE : "tiene"
    RECETA ||--o| REGISTRO_ASISTIDO : "se registró por"
    RECETA ||--o| UBICACION_RESTRINGIDA : "oculta"
    RECETA ||--o{ FAVORITO : "es guardada"

    TIPO_USUARIO {
        TINYINT idTipo PK
        VARCHAR nomTipo UK "NOT NULL"
        VARCHAR descripcion "NOT NULL"
    }
    ESTADO {
        TINYINT idEstado PK "clave INEGI 1-32"
        VARCHAR nomEstado UK "NOT NULL"
    }
    MUNICIPIO {
        CHAR cveMun PK "5 dígitos INEGI"
        TINYINT idEstado FK "NOT NULL"
        VARCHAR nomMunicipio "NOT NULL"
    }
    REGION {
        INT idRegion PK
        TINYINT idEstado FK "UNIQUE con nomRegion"
        VARCHAR nomRegion "NOT NULL"
    }
    LENGUA {
        INT idLengua PK
        VARCHAR nomLengua UK "NOT NULL"
    }
    INGREDIENTE {
        INT idIngrediente PK
        VARCHAR nomIngrediente UK "NOT NULL"
    }
    USUARIO {
        INT idUs PK
        VARCHAR usuario UK "NOT NULL"
        VARCHAR contrasenia "hash bcrypt"
        VARCHAR nombre "NOT NULL"
        VARCHAR apPat "NOT NULL"
        VARCHAR apMat
        TINYINT tipoUsu FK "NOT NULL"
        VARCHAR email UK "NOT NULL"
    }
    RECETA {
        INT idReceta PK
        INT idUsuario FK "NOT NULL"
        CHAR cveMun FK "NOT NULL"
        INT idRegion FK
        INT idLengua FK
        VARCHAR nombreReceta "NOT NULL"
        VARCHAR nombreLengua
        TEXT descripcion "NOT NULL"
        TINYINT porciones "1-200"
        SMALLINT tiempoTotal "1-4320 min"
        VARCHAR dificultad "CHECK"
        VARCHAR tipoPlatillo "CHECK"
        VARCHAR localidad "NOT NULL"
        DECIMAL latitud "14 a 33"
        DECIMAL longitud "-119 a -86"
        TEXT historia
        TEXT consejo
        VARCHAR urlImagen
        VARCHAR licencia "CHECK"
        BOOLEAN consentimiento "NOT NULL"
        DATETIME fechaRegistro "NOT NULL"
        VARCHAR estadoValidacion "CHECK"
    }
    RECETA_INGREDIENTE {
        INT idReceta PK, FK
        INT idIngrediente PK, FK
        TINYINT orden "UNIQUE por receta"
        DECIMAL cantidad "mayor a 0 o NULL"
        VARCHAR unidad
        VARCHAR nota
    }
    PASO {
        INT idReceta PK, FK
        TINYINT numPaso PK "1 o más"
        VARCHAR titulo
        TEXT texto "NOT NULL"
    }
    COMENTARIO {
        INT idComentario PK
        INT idReceta FK "NOT NULL"
        INT idUsuario FK "NOT NULL"
        TEXT comentario "NOT NULL"
        DATETIME fechaComentario "NOT NULL"
        VARCHAR estadoComentario "CHECK"
    }
    FAVORITO {
        INT idUs PK, FK
        INT idReceta PK, FK
        DATETIME fechaFavorito "NOT NULL"
    }
```

La imagen del diagrama para documentos está en [`docs/img/modelo-er.png`](img/modelo-er.png).

---

## 3. Diccionario de datos

Convención: tablas en minúsculas y en singular; atributos en camelCase; restricciones con prefijo
`pk_`, `fk_`, `uq_`, `ck_` e índices con `ix_`. Juego de caracteres `utf8mb4` (acentos, ñ y lenguas originarias).

### tipo_usuario

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idTipo | TINYINT | PK, NOT NULL | 1 = Moderador, 2 = Usuario, 3 = Portador de saberes, 4 = Recolector, 5 = Investigador, 6 = Administrador. |
| nomTipo | VARCHAR(30) | NOT NULL, UNIQUE | Nombre del rol. |
| descripcion | VARCHAR(150) | NOT NULL | Qué puede hacer el rol. |

### estado

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idEstado | TINYINT | PK, NOT NULL, CHECK 1–32 | Clave de entidad federativa del INEGI. |
| nomEstado | VARCHAR(20) | NOT NULL, UNIQUE | Nombre del estado. |

### municipio

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| cveMun | CHAR(5) | PK, NOT NULL, CHECK 5 dígitos | Clave geoestadística INEGI: 2 dígitos de entidad + 3 de municipio. |
| idEstado | TINYINT | FK → estado, NOT NULL, CHECK = 2 primeros dígitos de cveMun | Estado al que pertenece. |
| nomMunicipio | VARCHAR(80) | NOT NULL | Nombre oficial del municipio. |

### region

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idRegion | INT | PK, AUTO_INCREMENT | Identificador de la región. |
| idEstado | TINYINT | FK → estado, NOT NULL | Estado al que pertenece. |
| nomRegion | VARCHAR(60) | NOT NULL; UNIQUE (idEstado, nomRegion) | Nombre de la región cultural (Valles Centrales, Huasteca…). |

### lengua

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idLengua | INT | PK, AUTO_INCREMENT | Identificador de la lengua. |
| nomLengua | VARCHAR(40) | NOT NULL, UNIQUE | Nombre de la lengua originaria (Náhuatl, Maya yucateco…). |

### ingrediente

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idIngrediente | INT | PK, AUTO_INCREMENT | Identificador del ingrediente. |
| nomIngrediente | VARCHAR(80) | NOT NULL, UNIQUE | Nombre del ingrediente; cada nombre se registra una sola vez. |

### usuario

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idUs | INT | PK, AUTO_INCREMENT | Identificador del usuario. |
| usuario | VARCHAR(40) | NOT NULL, UNIQUE | Nombre de usuario. |
| contrasenia | VARCHAR(255) | NOT NULL | Hash bcrypt de la contraseña (nunca texto plano). |
| nombre | VARCHAR(20) | NOT NULL | Nombre(s). |
| apPat | VARCHAR(20) | NOT NULL | Apellido paterno. |
| apMat | VARCHAR(20) | NULL | Apellido materno. |
| tipoUsu | TINYINT | FK → tipo_usuario, NOT NULL, DEFAULT 2 | Rol del usuario. |
| email | VARCHAR(40) | NOT NULL, UNIQUE, CHECK formato | Correo con el que inicia sesión. |

### receta

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idReceta | INT | PK, AUTO_INCREMENT | Identificador de la receta. |
| idUsuario | INT | FK → usuario, NOT NULL | Portador(a) que la comparte. |
| cveMun | CHAR(5) | FK → municipio, NOT NULL | Municipio de origen (de él se obtiene el estado). |
| idRegion | INT | FK → region, NULL | Región cultural, si se indica. |
| idLengua | INT | FK → lengua, NULL | Lengua del nombre originario. |
| nombreReceta | VARCHAR(30) | NOT NULL | Nombre del platillo en español. |
| nombreLengua | VARCHAR(60) | NULL | Nombre del platillo en su lengua originaria. |
| descripcion | TEXT | NOT NULL | Presentación de la receta. |
| porciones | TINYINT UNSIGNED | NULL, CHECK 1–200 | Número de porciones. |
| tiempoTotal | SMALLINT UNSIGNED | NULL, CHECK 1–4320 | Tiempo total en minutos. |
| dificultad | VARCHAR(10) | NULL, CHECK (Fácil, Intermedia, Avanzada) | Nivel de dificultad. |
| tipoPlatillo | VARCHAR(20) | NULL, CHECK (8 tipos) | Plato fuerte, sopa o caldo, antojito, tamal, salsa o mole, guarnición, postre o bebida. |
| localidad | VARCHAR(80) | NOT NULL | Comunidad de origen (nunca un domicilio). |
| latitud | DECIMAL(8,5) | NULL, CHECK 14–33 | Coordenada del punto en el mapa. |
| longitud | DECIMAL(8,5) | NULL, CHECK −119 a −86; ambas o ninguna | Coordenada del punto en el mapa. |
| historia | TEXT | NULL | Historia detrás del platillo. |
| consejo | TEXT | NULL | Consejo de quien la comparte. |
| urlImagen | VARCHAR(255) | NULL | Foto subida (/uploads/…) o enlace https con licencia libre. |
| licencia | VARCHAR(20) | NOT NULL, CHECK, DEFAULT saber-comunitario | Uso permitido: saber-comunitario o cc-by-nc-sa. |
| consentimiento | BOOLEAN | NOT NULL, DEFAULT FALSE | La comunidad está de acuerdo en compartir el saber. |
| fechaRegistro | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Fecha de publicación. |
| estadoValidacion | VARCHAR(20) | NOT NULL, CHECK, DEFAULT pendiente | pendiente, validada o rechazada. Solo se valida con consentimiento. |

### receta_ingrediente

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idReceta | INT | PK, FK → receta (ON DELETE CASCADE) | Receta. |
| idIngrediente | INT | PK, FK → ingrediente (ON DELETE RESTRICT) | Ingrediente. |
| orden | TINYINT UNSIGNED | NOT NULL, CHECK ≥ 1; UNIQUE (idReceta, orden) | Posición en la lista. |
| cantidad | DECIMAL(8,2) | NULL, CHECK > 0 | Cantidad; NULL significa "al gusto". |
| unidad | VARCHAR(20) | NULL | g, kg, tazas, piezas… |
| nota | VARCHAR(60) | NULL | Cómo se prepara el ingrediente ("sin semillas", "en cubos"). |

### paso

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idReceta | INT | PK, FK → receta (ON DELETE CASCADE) | Receta. |
| numPaso | TINYINT UNSIGNED | PK, CHECK ≥ 1 | Número del paso. |
| titulo | VARCHAR(80) | NULL | Título corto del paso. |
| texto | TEXT | NOT NULL | Instrucción. |

### comentario

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idComentario | INT | PK, AUTO_INCREMENT | Identificador del comentario. |
| idReceta | INT | FK → receta (ON DELETE CASCADE), NOT NULL | Receta comentada. |
| idUsuario | INT | FK → usuario (ON DELETE RESTRICT), NOT NULL | Autor del comentario. |
| comentario | TEXT | NOT NULL | Texto del comentario. |
| fechaComentario | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Fecha. |
| estadoComentario | VARCHAR(20) | NOT NULL, CHECK, DEFAULT publicado | publicado, oculto o eliminado (moderación). |

### favorito

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idUs | INT | PK, FK → usuario (ON DELETE CASCADE) | Usuario que guarda. |
| idReceta | INT | PK, FK → receta (ON DELETE CASCADE) | Receta guardada. |
| fechaFavorito | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Cuándo la guardó. |

### recolector

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idUs | INT | PK, FK → usuario (ON DELETE CASCADE) | Cuenta recolectora. |
| idEstado | TINYINT | FK → estado, NOT NULL | Estado donde recolecta o produce. |
| zonaTrabajo | VARCHAR(80) | NOT NULL | Región, ejido o comunidad (nunca un domicilio). |

### investigador

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idUs | INT | PK, FK → usuario (ON DELETE CASCADE) | Cuenta investigadora. |
| institucion | VARCHAR(80) | NOT NULL | Institución o proyecto al que pertenece. |

### registro_temporada

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idRegistro | INT | PK, AUTO_INCREMENT | Identificador. |
| idUs | INT | FK → usuario (RESTRICT), NOT NULL | Recolector responsable. |
| idIngrediente | INT | FK → ingrediente, NOT NULL | Ingrediente registrado. |
| idEstado | TINYINT | FK → estado, NOT NULL | Estado donde se obtiene. |
| tipoObtencion | VARCHAR(12) | NOT NULL, CHECK | recoleccion, cultivo, pesca o crianza. |
| mesInicio, mesFin | TINYINT | NOT NULL, CHECK 1–12 | Meses de la temporada (puede cruzar el año, p. ej. 11 a 2). |
| donde | VARCHAR(300) | NOT NULL | Cómo y dónde se obtiene, sin coordenadas. |
| cuidado | VARCHAR(300) | NULL | Recomendación de recolección responsable. |
| fuente | VARCHAR(120) | NOT NULL | De dónde viene el dato (RF15). |
| fechaVerificacion | DATE | NOT NULL | Cuándo se verificó (no puede ser futura). |
| fechaRegistro | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Cuándo se capturó. |
| estadoValidacion | VARCHAR(20) | NOT NULL, CHECK, DEFAULT pendiente | pendiente, validada o rechazada. Al editarlo vuelve a pendiente. |

### alerta_ingrediente

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idAlerta | INT | PK, AUTO_INCREMENT | Identificador. |
| idIngrediente | INT | FK → ingrediente, NOT NULL | Ingrediente en riesgo o veda. |
| idEstado | TINYINT | FK → estado, NULL | Estado al que aplica; NULL = todo el país. |
| nivelRiesgo | VARCHAR(5) | NOT NULL, CHECK | bajo, medio o alto. |
| mesInicioVeda, mesFinVeda | TINYINT | NULL, CHECK 1–12, los dos o ninguno | Meses de veda. |
| motivo | VARCHAR(300) | NOT NULL | Por qué se emite la alerta. |
| fuente | VARCHAR(120) | NOT NULL | Norma o institución que la respalda (RF15). |
| fechaVerificacion | DATE | NOT NULL | Cuándo se verificó. |
| activa | BOOLEAN | NOT NULL, DEFAULT TRUE | Si se muestra al público. |
| idUs | INT | FK → usuario, NOT NULL | Administrador responsable. |
| fechaRegistro | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Cuándo se publicó. |

### registro_asistido

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idReceta | INT | PK, FK → receta (ON DELETE CASCADE) | Receta registrada por un investigador. |
| nombrePortador | VARCHAR(80) | NOT NULL | Persona portadora a quien se atribuye el saber. |
| comunidad | VARCHAR(80) | NOT NULL | Comunidad de la persona portadora. |
| medioConsentimiento | VARCHAR(12) | NOT NULL, CHECK | verbal, escrito o grabacion. |
| fechaConsentimiento | DATE | NOT NULL | Cuándo dio su consentimiento. |

### ubicacion_restringida

| Atributo | Tipo de dato | Restricción | Descripción |
|---|---|---|---|
| idReceta | INT | PK, FK → receta (ON DELETE CASCADE) | Receta con el punto oculto. |
| motivo | VARCHAR(200) | NOT NULL | Por qué se oculta (lugar sagrado, de recolección, etc.). |
| idUs | INT | FK → usuario, NOT NULL | Administrador que la restringió. |
| fecha | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP | Cuándo se restringió. |

---

## 4. Normalización

**Primera forma normal (1FN): valores atómicos, sin grupos repetidos.**
La lista de ingredientes y la lista de pasos ya no se guardan como texto dentro de la receta: cada ingrediente es
una fila de `receta_ingrediente` y cada paso una fila de `paso`. Los ingredientes compuestos se separaron
("clavo y canela" → clavo, canela) y la forma de preparación pasó a su propia columna
("chiles guajillo, sin semillas" → ingrediente *chiles guajillo*, nota *sin semillas*). La cantidad es un número
(`DECIMAL`), no texto: "½" se guarda como 0.50.

**Segunda forma normal (2FN): sin dependencias parciales de una llave compuesta.**
En `receta_ingrediente` la cantidad, la unidad, el orden y la nota dependen de la receta *y* del ingrediente
juntos; el nombre del ingrediente, que depende solo de `idIngrediente`, vive en `ingrediente`. En `paso` el texto
depende de (idReceta, numPaso), y en `favorito` la fecha depende del par (idUs, idReceta).

**Tercera forma normal (3FN): sin dependencias transitivas.**
- La receta guarda su municipio y **no** su estado: `idReceta → cveMun → idEstado`. Guardar los dos permitiría una
  receta "en Mitla, Yucatán". El estado se obtiene con un JOIN (o con la vista `v_receta_ficha`).
- El nombre del rol no se repite en cada usuario: `usuario.tipoUsu` apunta a `tipo_usuario`.
- Los nombres de municipio, región, lengua e ingrediente se escriben una vez en su catálogo y las recetas los
  referencian por llave.

---

## 5. Integridad referencial

| Llave foránea | Al borrar el padre | Motivo |
|---|---|---|
| receta → usuario | RESTRICT | No se pierde el saber de una comunidad al borrar una cuenta. |
| receta → municipio | RESTRICT | El catálogo INEGI no se borra si tiene recetas. |
| receta → region, lengua | SET NULL | Son datos opcionales de la receta. |
| receta_ingrediente, paso → receta | CASCADE | No existen sin su receta (composición). |
| receta_ingrediente → ingrediente | RESTRICT | No se borra un ingrediente que usan recetas. |
| comentario → receta | CASCADE | Al borrar la receta se van sus comentarios. |
| comentario → usuario | RESTRICT | Conserva el historial de moderación. |
| favorito → usuario, receta | CASCADE | Un favorito no tiene sentido sin alguna de las dos partes. |
| municipio, region → estado | RESTRICT (también al actualizar) | Las claves INEGI no cambian. |
| usuario → tipo_usuario | RESTRICT | No se borra un rol en uso. |
| recolector, investigador → usuario | CASCADE | Los datos del rol no existen sin la cuenta. |
| registro_temporada → usuario, ingrediente | RESTRICT | Conserva quién registró el dato (RF15). |
| alerta_ingrediente → ingrediente, usuario | RESTRICT | Conserva el responsable de la alerta. |
| registro_asistido, ubicacion_restringida → receta | CASCADE | Son extensiones de la receta. |

## 6. Reglas de negocio

En la base (CHECK, UNIQUE y llaves foráneas):

- Los dos primeros dígitos de `municipio.cveMun` son su `idEstado`.
- Latitud y longitud van juntas y dentro del territorio nacional.
- Porciones de 1 a 200, tiempo de 1 a 4,320 minutos, cantidades mayores a cero.
- Dificultad, tipo de platillo, licencia, estado de validación y estado de comentario solo aceptan sus valores.
- Una receta **solo puede estar validada si tiene consentimiento** (`ck_receta_consentimiento`).
- Un ingrediente no se repite en la misma receta (PK compuesta) y cada posición de la lista es única.
- Un usuario no guarda dos veces la misma receta (PK compuesta de `favorito`).
- Registros de temporada y alertas solo aceptan meses de 1 a 12; una veda lleva sus dos meses o ninguno.
- El medio de consentimiento de un registro asistido es verbal, escrito o grabación.

En la API (`backend/src/modulos/recetas/recetas.service.ts`), porque dependen de varias tablas:

- La región elegida debe ser del mismo estado que el municipio.
- El municipio debe pertenecer al estado que eligió la persona.
- Receta, ingredientes y pasos se guardan en **una transacción**: o se guarda todo o nada.
- Una receta publicada por un investigador **debe** traer su registro asistido (portador, comunidad y
  consentimiento); se guarda en la misma transacción.
- La cuenta recolectora o investigadora se crea junto con su fila en `recolector` o `investigador`; el administrador
  no puede cambiarse su propio rol.
- Si una receta tiene `ubicacion_restringida`, la API devuelve latitud y longitud en `null` a todos menos a su
  autor y al equipo (moderador y administrador); ni el mapa ni el GeoJSON de datos abiertos muestran su punto.
- Si una región, lengua o ingrediente nuevo no existe en su catálogo, se agrega (el catálogo crece con la comunidad
  y el moderador lo revisa al validar la receta).

> TiDB Cloud solo aplica los CHECK con `tidb_enable_check_constraint = ON`; la API intenta activarla antes de crear las
> tablas y, por si el servicio no lo permite, también valida esas reglas (`receta.dto.ts`). MySQL 8 y MariaDB los
> aplican siempre.

## 7. Índices y vistas

| Índice | Para qué |
|---|---|
| ix_receta_validacion (estadoValidacion, fechaRegistro) | Listado público ordenado por fecha. |
| ix_receta_municipio, ix_municipio_estado | Filtro por estado y municipio en el mapa. |
| ix_ri_ingrediente | Búsqueda de recetas por ingrediente. |
| ix_receta_usuario, ix_comentario_receta, ix_favorito_receta | Perfil, comentarios y favoritos. |

- `v_recetas_por_estado`: número de recetas validadas por estado (la usa `GET /api/estados` para el mapa).
- `v_receta_ficha`: cada receta con estado, municipio, región, lengua, autor y totales de ingredientes, pasos y
  favoritos (para reportes y consultas del moderador).

Ejemplo de consulta:

```sql
-- Recetas de Oaxaca que llevan hierba santa
SELECT f.nombreReceta, f.nomMunicipio, f.autor
FROM v_receta_ficha f
WHERE f.idEstado = 20 AND f.estadoValidacion = 'validada'
  AND EXISTS (SELECT 1 FROM receta_ingrediente ri JOIN ingrediente i USING (idIngrediente)
              WHERE ri.idReceta = f.idReceta AND i.nomIngrediente LIKE '%hierba santa%');
```

---

## 8. Cambios respecto al diccionario de datos original (10.2)

| No. | Elemento | Antes | Ahora | Razón |
|---|---|---|---|---|
| 1 | receta.ingredientes | TEXT con la lista completa | Tablas `ingrediente` y `receta_ingrediente` | 1FN: un valor por campo; permite buscar por ingrediente con SQL. |
| 2 | receta.preparacion | TEXT con pasos y datos de la receta | Tabla `paso` y columnas propias en `receta` | 1FN; cada dato con su tipo y su CHECK. |
| 3 | receta.idEstado | FK a estado | Se reemplaza por `cveMun` (FK a municipio) | 3FN: el estado depende del municipio. |
| 4 | Municipio | Texto dentro de la receta | Catálogo `municipio` con los 2,475 del INEGI | Integridad: solo municipios reales. |
| 5 | Región y lengua | Texto libre | Catálogos `region` y `lengua` | Evita variantes del mismo nombre. |
| 6 | usuario.tipoUsu | INT con valores 1, 2, 3 | FK al catálogo `tipo_usuario` | El diccionario pedía "definir catálogo de roles". |
| 7 | Favoritos | Solo en el navegador | Tabla asociativa `favorito` | Se conservan entre dispositivos. |
| 8 | Licencia y consentimiento | No existían | Columnas en `receta` con CHECK | Respeto al saber comunitario. |
| 9 | Restricciones | PK y FK | Además CHECK, UNIQUE compuestos, índices y vistas | Reglas de negocio en la base. |
