-- =====================================================================
-- SIGEPA · Extensión de roles: recolector, investigador y administrador
--
-- Completa RF14 (seis roles) y agrega lo que cada rol necesita para trabajar:
--   recolector ............ subtipo de usuario: estado y zona de trabajo
--   investigador .......... subtipo de usuario: institución
--   registro_temporada .... ingredientes y temporadas que registra un recolector (CU08, RF05, RF15)
--   registro_asistido ..... recetas que un investigador captura a nombre de un portador (CU07 asistido)
--   alerta_ingrediente .... vedas y niveles de riesgo que publica el administrador (CU14, RF10, RF11)
--   ubicacion_restringida . recetas cuyo punto exacto no se publica (CU15, RF12)
--
-- Herencia del diagrama de clases → tabla por subtipo: recolector e investigador comparten la PK
-- de usuario (1:1) y solo guardan sus atributos propios; el rol sigue en usuario.tipoUsu.
--
-- Todo el archivo es idempotente (CREATE TABLE IF NOT EXISTS, INSERT IGNORE): la API lo ejecuta en
-- cada arranque, así se aplica igual a una base nueva que a la de producción sin borrar datos.
-- Diccionario de datos: docs/BASE_DE_DATOS.md, apartado 3.
-- =====================================================================

SET NAMES utf8mb4;

-- Roles nuevos del catálogo (1 a 3 ya existen).
INSERT IGNORE INTO tipo_usuario (idTipo, nomTipo, descripcion) VALUES
 (4, 'Recolector', 'Registra ingredientes, su temporada y dónde se obtienen en su zona de trabajo.'),
 (5, 'Investigador', 'Documenta saberes y registra recetas a nombre de portadores que no usan la plataforma.'),
 (6, 'Administrador', 'Gestiona usuarios y roles, alertas de veda y riesgo, y ubicaciones sensibles.');

-- ---------------------------------------------------------------------
-- Subtipos de usuario (1:1 con usuario)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS recolector (
  idUs         INT          NOT NULL,
  idEstado     TINYINT      NOT NULL,   -- estado donde recolecta o produce
  zonaTrabajo  VARCHAR(80)  NOT NULL,   -- región, ejido o comunidad (nunca un domicilio)
  CONSTRAINT pk_recolector PRIMARY KEY (idUs),
  CONSTRAINT fk_recolector_usuario FOREIGN KEY (idUs)
    REFERENCES usuario (idUs) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_recolector_estado FOREIGN KEY (idEstado)
    REFERENCES estado (idEstado) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX ix_recolector_estado (idEstado)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS investigador (
  idUs         INT          NOT NULL,
  institucion  VARCHAR(80)  NOT NULL,
  CONSTRAINT pk_investigador PRIMARY KEY (idUs),
  CONSTRAINT fk_investigador_usuario FOREIGN KEY (idUs)
    REFERENCES usuario (idUs) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Registros de temporada del recolector (pasan por moderación, RF07)
-- ---------------------------------------------------------------------

-- Los meses son 1 a 12; el rango puede cruzar el año (noviembre a febrero).
-- fuente + fechaVerificacion + idUs cumplen RF15 (fuente, fecha y responsable de cada dato).
CREATE TABLE IF NOT EXISTS registro_temporada (
  idRegistro         INT           NOT NULL AUTO_INCREMENT,
  idUs               INT           NOT NULL,   -- recolector responsable
  idIngrediente      INT           NOT NULL,
  idEstado           TINYINT       NOT NULL,
  tipoObtencion      VARCHAR(12)   NOT NULL,
  mesInicio          TINYINT       NOT NULL,
  mesFin             TINYINT       NOT NULL,
  donde              VARCHAR(300)  NOT NULL,   -- cómo y dónde se obtiene, sin coordenadas
  cuidado            VARCHAR(300)  NULL,       -- recomendación de recolección responsable
  fuente             VARCHAR(120)  NOT NULL,
  fechaVerificacion  DATE          NOT NULL,
  fechaRegistro      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estadoValidacion   VARCHAR(20)   NOT NULL DEFAULT 'pendiente',
  CONSTRAINT pk_registro_temporada PRIMARY KEY (idRegistro),
  CONSTRAINT fk_rt_usuario FOREIGN KEY (idUs)
    REFERENCES usuario (idUs) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_rt_ingrediente FOREIGN KEY (idIngrediente)
    REFERENCES ingrediente (idIngrediente) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_rt_estado FOREIGN KEY (idEstado)
    REFERENCES estado (idEstado) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT ck_rt_tipo CHECK (tipoObtencion IN ('recoleccion', 'cultivo', 'pesca', 'crianza')),
  CONSTRAINT ck_rt_meses CHECK (mesInicio BETWEEN 1 AND 12 AND mesFin BETWEEN 1 AND 12),
  CONSTRAINT ck_rt_validacion CHECK (estadoValidacion IN ('pendiente', 'validada', 'rechazada')),
  INDEX ix_rt_validacion (estadoValidacion, fechaRegistro),
  INDEX ix_rt_usuario (idUs),
  INDEX ix_rt_ingrediente (idIngrediente),
  INDEX ix_rt_estado (idEstado)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Registro asistido: receta capturada por un investigador (1:1 con receta)
-- ---------------------------------------------------------------------

-- receta.idUsuario es la cuenta que capturó (el investigador); aquí queda quién es el
-- portador o portadora del saber, su comunidad y cómo dio su consentimiento.
CREATE TABLE IF NOT EXISTS registro_asistido (
  idReceta             INT          NOT NULL,
  nombrePortador       VARCHAR(80)  NOT NULL,
  comunidad            VARCHAR(80)  NOT NULL,
  medioConsentimiento  VARCHAR(12)  NOT NULL,
  fechaConsentimiento  DATE         NOT NULL,
  CONSTRAINT pk_registro_asistido PRIMARY KEY (idReceta),
  CONSTRAINT fk_ra_receta FOREIGN KEY (idReceta)
    REFERENCES receta (idReceta) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT ck_ra_medio CHECK (medioConsentimiento IN ('verbal', 'escrito', 'grabacion'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Alertas de veda y riesgo (administrador)
-- ---------------------------------------------------------------------

-- idEstado NULL = aplica en todo el país. Sin meses de veda = solo nivel de riesgo.
CREATE TABLE IF NOT EXISTS alerta_ingrediente (
  idAlerta           INT           NOT NULL AUTO_INCREMENT,
  idIngrediente      INT           NOT NULL,
  idEstado           TINYINT       NULL,
  nivelRiesgo        VARCHAR(5)    NOT NULL,
  mesInicioVeda      TINYINT       NULL,
  mesFinVeda         TINYINT       NULL,
  motivo             VARCHAR(300)  NOT NULL,
  fuente             VARCHAR(120)  NOT NULL,
  fechaVerificacion  DATE          NOT NULL,
  activa             BOOLEAN       NOT NULL DEFAULT TRUE,
  idUs               INT           NOT NULL,   -- administrador responsable
  fechaRegistro      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_alerta_ingrediente PRIMARY KEY (idAlerta),
  CONSTRAINT fk_alerta_ingrediente FOREIGN KEY (idIngrediente)
    REFERENCES ingrediente (idIngrediente) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_alerta_estado FOREIGN KEY (idEstado)
    REFERENCES estado (idEstado) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_alerta_usuario FOREIGN KEY (idUs)
    REFERENCES usuario (idUs) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT ck_alerta_nivel CHECK (nivelRiesgo IN ('bajo', 'medio', 'alto')),
  -- Los dos meses de veda van juntos, o ninguno.
  CONSTRAINT ck_alerta_veda CHECK (
    (mesInicioVeda IS NULL AND mesFinVeda IS NULL)
    OR (mesInicioVeda BETWEEN 1 AND 12 AND mesFinVeda BETWEEN 1 AND 12)),
  INDEX ix_alerta_activa (activa),
  INDEX ix_alerta_ingrediente (idIngrediente),
  INDEX ix_alerta_estado (idEstado),
  INDEX ix_alerta_usuario (idUs)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Ubicaciones restringidas (1:1 con receta)
-- ---------------------------------------------------------------------

-- Si existe la fila, la API no publica latitud ni longitud de la receta:
-- solo localidad y municipio (RF12). El autor y el equipo siguen viendo el punto.
CREATE TABLE IF NOT EXISTS ubicacion_restringida (
  idReceta     INT           NOT NULL,
  motivo       VARCHAR(200)  NOT NULL,
  idUs         INT           NOT NULL,   -- administrador que la restringió
  fecha        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_ubicacion_restringida PRIMARY KEY (idReceta),
  CONSTRAINT fk_ur_receta FOREIGN KEY (idReceta)
    REFERENCES receta (idReceta) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_ur_usuario FOREIGN KEY (idUs)
    REFERENCES usuario (idUs) ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX ix_ur_usuario (idUs)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Cuentas de prueba de los roles nuevos (contraseña Sigepa2026, solo el hash bcrypt)
-- ---------------------------------------------------------------------

INSERT IGNORE INTO usuario (usuario, contrasenia, nombre, apPat, apMat, tipoUsu, email) VALUES
 ('recolector', '$2a$10$tZK9REmg.lxTv0IagsKC4./Nb8JSuJOC0wAs.f3tkU37We.wdEtoy', 'Tomás', 'Reyes', NULL, 4, 'recolector@sigepa.mx'),
 ('investigador', '$2a$10$tZK9REmg.lxTv0IagsKC4./Nb8JSuJOC0wAs.f3tkU37We.wdEtoy', 'Laura', 'Méndez', NULL, 5, 'investigador@sigepa.mx'),
 ('administrador', '$2a$10$tZK9REmg.lxTv0IagsKC4./Nb8JSuJOC0wAs.f3tkU37We.wdEtoy', 'Administración', 'SIGEPA', NULL, 6, 'administrador@sigepa.mx');

INSERT IGNORE INTO recolector (idUs, idEstado, zonaTrabajo)
  SELECT idUs, 13, 'Valle del Mezquital' FROM usuario WHERE email = 'recolector@sigepa.mx' AND tipoUsu = 4;
INSERT IGNORE INTO investigador (idUs, institucion)
  SELECT idUs, 'ESCOM-IPN (cuenta de prueba)' FROM usuario WHERE email = 'investigador@sigepa.mx' AND tipoUsu = 5;
