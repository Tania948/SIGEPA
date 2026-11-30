// Roles de SIGEPA (espejo del catálogo tipo_usuario de la base) y lo que cada uno puede hacer en el front.
// El servidor vuelve a revisar el rol en cada acción; esto solo decide qué pantallas y botones mostrar.
export const ROL = { MODERADOR: 1, USUARIO: 2, PORTADOR: 3, RECOLECTOR: 4, INVESTIGADOR: 5, ADMINISTRADOR: 6 };

export const ROLES = {
  1: { nombre: "Moderador(a)", icono: "shield-check", clase: "equipo", descripcion: "Revisa recetas y registros de temporada antes de publicarlos." },
  2: { nombre: "Usuario", icono: "user-round", clase: "", descripcion: "Explora el mapa, guarda favoritas y comenta." },
  3: { nombre: "Portador(a) de saberes", icono: "heart-handshake", clase: "portador", descripcion: "Comparte recetas de su familia o comunidad." },
  4: { nombre: "Recolector(a)", icono: "sprout", clase: "recolector", descripcion: "Registra ingredientes, su temporada y dónde se obtienen." },
  5: { nombre: "Investigador(a)", icono: "book-open-text", clase: "investigador", descripcion: "Documenta saberes y registra recetas a nombre de portadores." },
  6: { nombre: "Administrador(a)", icono: "users", clase: "equipo", descripcion: "Gestiona usuarios y roles, alertas y ubicaciones sensibles." },
};

export const esEquipo = (t) => t === ROL.MODERADOR || t === ROL.ADMINISTRADOR;
/** Quién publica recetas: portadores, investigadores (registro asistido) y el equipo. */
export const puedePublicar = (t) => [ROL.PORTADOR, ROL.INVESTIGADOR, ROL.MODERADOR, ROL.ADMINISTRADOR].includes(t);

export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** "Marzo a mayo", "Agosto" o "Todo el año" (meses 1–12, el rango puede cruzar el año). */
export function textoMeses(inicio, fin) {
  if (!inicio || !fin) return "";
  if ((fin - inicio + 12) % 12 === 11) return "Todo el año";
  return inicio === fin ? MESES[inicio - 1] : `${MESES[inicio - 1]} a ${MESES[fin - 1].toLowerCase()}`;
}

/** Fecha corta en español: "20 nov 2026". */
export const fechaCorta = (f) => (f ? new Date(String(f).length === 10 ? `${f}T12:00:00` : f)
  .toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Hoy en formato YYYY-MM-DD (para el máximo de los campos de fecha). */
export const hoyISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Primera letra en mayúscula (los nombres de ingredientes se guardan en minúsculas). */
export const capital = (t = "") => t.charAt(0).toUpperCase() + t.slice(1);
