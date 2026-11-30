// Pantalla: Panel de investigación (investigador · registro asistido y consulta del acervo).
// Usa GET /api/investigacion/resumen y GET /api/usuarios/yo/recetas (recetas con registro asistido).
import { api, esc, requerirSesion, sesion } from "../nucleo/api.js";
import { activarOpciones, cargando, estadoVacio, tarjetaReceta } from "../componentes/componentes.js";
import { hydrateIcons, icon } from "../nucleo/icons.js";
import { montarLayout, ruta } from "../componentes/layout.js";
import { ROL, esEquipo } from "../nucleo/roles.js";

montarLayout("investigacion");
if (!requerirSesion()) throw new Error("Sin sesión");
const $ = (s) => document.querySelector(s);
$("[data-ruta]").outerHTML = ruta([["Inicio", "index.html"], ["Panel de investigación"]]);
const t = sesion.usuario?.tipoUsu;

if (t !== ROL.INVESTIGADOR && !esEquipo(t)) {
  $("[data-contenido]").innerHTML = estadoVacio(
    "Esta sección es para cuentas de investigación. Si documentas saberes con comunidades, pide al equipo de SIGEPA que cambie tu cuenta a investigador.",
    `<a class="btn btn--secundario" href="sobre.html#datos-abiertos">Ver los datos abiertos</a>`);
  throw new Error("Sin permisos");
}

const numero = (n) => Number(n ?? 0).toLocaleString("es-MX");

function metrica(valor, texto, ico) {
  return `<div class="metrica panel">${icon(ico, 22)}<strong>${numero(valor)}</strong><span>${esc(texto)}</span></div>`;
}

/** Barras horizontales accesibles: cada fila lleva su número escrito. */
function barras(filas, { etiqueta, valor = "total", enlace } = {}) {
  if (!filas.length) return `<p class="texto-sm">Aún no hay datos.</p>`;
  const max = Math.max(...filas.map((f) => f[valor]), 1);
  return filas.map((f) => {
    const nombre = esc(f[etiqueta].charAt(0).toUpperCase() + f[etiqueta].slice(1));
    return `<div class="barra">
      <span class="barra__etiqueta">${enlace ? `<a href="${enlace(f)}">${nombre}</a>` : nombre}</span>
      <span class="barra__pista"><span class="barra__relleno" style="width:${Math.max(3, (f[valor] / max) * 100)}%"></span></span>
      <span class="barra__valor">${numero(f[valor])}</span>
    </div>`;
  }).join("");
}

let datos = null;
let asistidas = [];
function pintarMios() {
  $("[data-mios]").innerHTML = asistidas.length
    ? asistidas.map((r) => tarjetaReceta(r, { modo: "propia" })).join("")
    : estadoVacio("Cuando hagas un registro asistido aparecerá aquí con su estado de revisión.",
      `<a class="btn btn--primario" href="publicar.html">Hacer un registro asistido</a>`);
  hydrateIcons();
}
activarOpciones($("[data-mios]"), {
  alEliminar: async (id) => {
    const r = asistidas.find((x) => x.idReceta === Number(id));
    if (!confirm(`¿Eliminar “${r?.nombreReceta}”? Esta acción no se puede deshacer.`)) return;
    try { await api(`/recetas/${id}`, { metodo: "DELETE" }); } catch (err) { alert(err.message); return; }
    asistidas = asistidas.filter((x) => x.idReceta !== Number(id));
    pintarMios();
  },
});
let todosLosEstados = false;
function pintarEstados() {
  const filas = todosLosEstados ? datos.porEstado : datos.porEstado.slice(0, 10);
  $("[data-estados]").innerHTML = barras(filas, { etiqueta: "nomEstado", enlace: (f) => `estado.html?id=${f.idEstado}` });
  $("[data-ver-estados]").textContent = todosLosEstados ? "Ver solo los 10 primeros" : "Ver los 32 estados";
}
$("[data-ver-estados]").addEventListener("click", () => { todosLosEstados = !todosLosEstados; pintarEstados(); });

(async () => {
  $("[data-metricas]").innerHTML = cargando();
  $("[data-mios]").innerHTML = cargando();
  try {
    const [resumen, yo, mias] = await Promise.all([api("/investigacion/resumen"), api("/auth/yo"), api("/usuarios/yo/recetas")]);
    datos = resumen;
    if (yo.investigador) {
      const caja = $("[data-institucion]");
      caja.hidden = false;
      caja.innerHTML = `${icon("book-open-text", 20)}<div><p class="eyebrow eyebrow--gris">MI INSTITUCIÓN</p>
        <strong>${esc(yo.investigador.institucion)}</strong><a class="enlace texto-sm" href="mi-perfil.html?editar=1">Cambiar</a></div>`;
    }
    const tt = resumen.totales;
    $("[data-metricas]").innerHTML = [
      metrica(tt.recetas, "recetas validadas", "cooking-pot"),
      metrica(tt.estados, "estados con recetas", "map"),
      metrica(tt.municipios, "municipios de origen", "map-pin"),
      metrica(tt.conLengua, "con nombre en lengua originaria", "languages"),
      metrica(tt.asistidas, "registros asistidos publicados", "notebook-pen"),
      metrica(tt.registrosTemporada, "registros de temporada", "calendar-days"),
      metrica(tt.alertas, "alertas de veda o riesgo", "triangle-alert"),
    ].join("");
    pintarEstados();
    $("[data-ingredientes]").innerHTML = barras(resumen.ingredientes, { etiqueta: "ingrediente" });
    $("[data-tipos]").innerHTML = barras(resumen.porTipo, { etiqueta: "tipo" });
    $("[data-lenguas]").innerHTML = barras(resumen.porLengua, { etiqueta: "lengua" });

    asistidas = mias.filter((r) => r.registroAsistido);
    const m = resumen.misAsistidos;
    $("[data-resumen-mios]").textContent = m.total
      ? `${m.total} en total · ${m.validadas} publicadas · ${m.pendientes} en revisión.`
      : "Aún no capturas recetas a nombre de otra persona.";
    pintarMios();
  } catch (err) {
    $("[data-metricas]").innerHTML = estadoVacio(err.message);
    $("[data-mios]").innerHTML = "";
  }
})();
