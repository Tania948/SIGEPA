// Pantalla: Moderación (CU13, RF07): recetas y registros de temporada por revisar.
// Para moderador y administrador (tipoUsu 1 y 6). Usa /api/recetas/pendientes, /api/recetas/:id/validacion,
// /api/temporadas/registros/pendientes y /api/temporadas/registros/:id/validacion.
import { api, esc, parametro, requerirSesion, sesion } from "../nucleo/api.js";
import { capital, esEquipo, fechaCorta } from "../nucleo/roles.js";
import { cargando, estadoVacio, fotoVacia, mostrarAlerta } from "../componentes/componentes.js";
import { hydrateIcons, icon } from "../nucleo/icons.js";
import { montarLayout, ruta } from "../componentes/layout.js";
import { tamanoFoto } from "../nucleo/fotos.js";

montarLayout("moderacion");
if (!requerirSesion()) throw new Error("Sin sesión");
const $ = (s) => document.querySelector(s);
$("[data-ruta]").outerHTML = ruta([["Inicio", "index.html"], ["Moderación"]]);
const caja = $("[data-cola]");
const alerta = $("[data-alerta]");
const contador = $("[data-contador]");

if (!esEquipo(sesion.usuario?.tipoUsu)) {
  contador.textContent = "Esta sección es solo para el equipo de moderación de SIGEPA.";
  document.querySelectorAll(".mod-guia, [data-actualizar], [data-pestanas]").forEach((e) => { e.hidden = true; });
  caja.innerHTML = estadoVacio("Tu cuenta no tiene permisos de moderación.", `<a class="btn btn--secundario" href="index.html">Volver al inicio</a>`);
  throw new Error("Sin permisos");
}

const LICENCIAS = { "saber-comunitario": "Saber comunitario", "cc-by-nc-sa": "CC BY-NC-SA 4.0" };
const fecha = (f) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const dias = (f) => {
  const n = Math.floor((Date.now() - new Date(f).getTime()) / 86400000);
  return n <= 0 ? "hoy" : n === 1 ? "hace 1 día" : `hace ${n} días`;
};
const recorte = (t, n = 220) => (t && t.length > n ? `${t.slice(0, n).trimEnd()}…` : t ?? "");
const dato = (ok, texto) => `<li class="${ok ? "mod-dato--ok" : "mod-dato--falta"}">${icon(ok ? "circle-check" : "x", 16)}<span>${texto}</span></li>`;

let cola = [];
let registros = [];
let vista = parametro("pestana") === "temporadas" ? "temporadas" : "recetas";

function tarjeta(r) {
  const url = `receta.html?id=${r.idReceta}`;
  const lugar = [...new Set([r.localidad, r.municipio, r.estado?.nomEstado].filter(Boolean))].join(", ");
  const foto = r.urlImagen ? `<img src="${esc(tamanoFoto(r.urlImagen, 400))}" alt="" loading="lazy">` : fotoVacia(r);
  return `
    <article class="panel mod-item" data-id="${r.idReceta}">
      <a class="mod-item__foto" href="${url}" target="_blank" rel="noopener" aria-label="Ver ${esc(r.nombreReceta)}">${foto}</a>
      <div class="mod-item__info">
        <p class="eyebrow eyebrow--gris">Enviada el ${fecha(r.fechaRegistro)} · ${dias(r.fechaRegistro)}</p>
        <h2 class="mod-item__titulo">${esc(r.nombreReceta)}</h2>
        <p class="texto-sm">Por <b>${esc(r.autor?.nombre ?? "Autor desconocido")}</b> · ${esc(lugar)}</p>
        <p class="mod-item__desc">${esc(recorte(r.descripcion))}</p>
        <ul class="mod-datos">
          ${dato(r.consentimiento !== false, r.consentimiento !== false ? "Con consentimiento de la comunidad" : "Sin consentimiento: no se puede aprobar")}
          ${dato(true, `Licencia: ${esc(LICENCIAS[r.licencia] ?? r.licencia)}`)}
          ${dato(r.ingredientes?.length > 0 && r.pasos?.length > 0, `${r.ingredientes?.length ?? 0} ingredientes · ${r.pasos?.length ?? 0} pasos`)}
          ${dato(Boolean(r.urlImagen), r.urlImagen ? "Con fotografía" : "Sin fotografía")}
          ${dato(r.latitud != null, r.latitud != null ? "Con punto en el mapa" : "Sin punto en el mapa")}
        </ul>
      </div>
      <div class="mod-item__acciones">
        <a class="btn btn--secundario" href="${url}" target="_blank" rel="noopener">${icon("eye", 18)}Ver receta completa</a>
        <button class="btn btn--primario" type="button" data-decidir="validada"${r.consentimiento === false ? " disabled" : ""}>${icon("check", 18)}Aprobar y publicar</button>
        <button class="btn btn--rechazar" type="button" data-decidir="rechazada">${icon("x", 18)}Rechazar</button>
      </div>
    </article>`;
}

const ICONO_TIPO = { recoleccion: "sprout", cultivo: "wheat", pesca: "fish", crianza: "drumstick" };
function tarjetaRegistro(r) {
  const nombre = r.ingrediente.charAt(0).toUpperCase() + r.ingrediente.slice(1);
  return `
    <article class="panel mod-item mod-item--registro" data-id="${r.idRegistro}">
      <span class="mod-item__icono">${icon(ICONO_TIPO[r.tipoObtencion] ?? "leaf", 34)}</span>
      <div class="mod-item__info">
        <p class="eyebrow eyebrow--gris">Enviado el ${fecha(r.fechaRegistro)} · ${dias(r.fechaRegistro)}</p>
        <h2 class="mod-item__titulo">${esc(nombre)}</h2>
        <p class="texto-sm">Por <b>${esc(r.autor?.nombre ?? "Recolector")}</b>${r.autor?.zonaTrabajo ? ` · zona: ${esc(r.autor.zonaTrabajo)}` : ""}</p>
        <p class="mod-item__desc"><b>${esc(r.tipoTexto)}</b> en ${esc(r.nomEstado ?? "")} · <b>${esc(r.temporada)}</b></p>
        <p class="mod-item__desc">${esc(r.donde)}</p>
        ${r.cuidado ? `<p class="cuidado">${icon("info", 16)} ${esc(r.cuidado)}</p>` : ""}
        <ul class="mod-datos">
          ${dato(true, `Fuente: ${esc(r.fuente)}`)}
          ${dato(true, `Verificado el ${fechaCorta(r.fechaVerificacion)}`)}
        </ul>
      </div>
      <div class="mod-item__acciones">
        <a class="btn btn--secundario" href="temporadas.html?mes=${r.mesInicio - 1}&estado=${r.idEstado}" target="_blank" rel="noopener">${icon("calendar-days", 18)}Ver el calendario</a>
        <button class="btn btn--primario" type="button" data-decidir="validada">${icon("check", 18)}Aprobar y publicar</button>
        <button class="btn btn--rechazar" type="button" data-decidir="rechazada">${icon("x", 18)}Rechazar</button>
      </div>
    </article>`;
}

function pintar() {
  const lista = vista === "recetas" ? cola : registros;
  const n = lista.length;
  document.querySelector("[data-n=\"recetas\"]").textContent = cola.length ? `(${cola.length})` : "";
  document.querySelector("[data-n=\"temporadas\"]").textContent = registros.length ? `(${registros.length})` : "";
  if (vista === "recetas") {
    contador.textContent = n
      ? `${n} ${n === 1 ? "receta espera" : "recetas esperan"} revisión. Se muestran de la más antigua a la más reciente.`
      : "No hay recetas pendientes.";
    caja.innerHTML = n ? cola.map(tarjeta).join("")
      : estadoVacio("La cola está vacía. Cuando alguien publique o edite una receta, aparecerá aquí.");
  } else {
    contador.textContent = n
      ? `${n} ${n === 1 ? "registro de temporada espera" : "registros de temporada esperan"} revisión.`
      : "No hay registros de temporada pendientes.";
    caja.innerHTML = n ? registros.map(tarjetaRegistro).join("")
      : estadoVacio("No hay registros pendientes. Cuando un recolector registre un ingrediente, aparecerá aquí.");
  }
  hydrateIcons();
}

function mostrarVista(v) {
  vista = v;
  history.replaceState(null, "", v === "temporadas" ? "moderacion.html?pestana=temporadas" : "moderacion.html");
  $("[data-titulo]").textContent = v === "temporadas" ? "Registros de temporada por revisar" : "Recetas por revisar";
  document.querySelectorAll("[data-pestana]").forEach((a) => {
    if (a.dataset.pestana === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.querySelectorAll("[data-guia]").forEach((g) => { g.hidden = g.dataset.guia !== v; });
  alerta.hidden = true;
  pintar();
}
$("[data-pestanas]").addEventListener("click", (e) => {
  const a = e.target.closest("[data-pestana]");
  if (!a) return;
  e.preventDefault();
  mostrarVista(a.dataset.pestana);
});

async function cargar() {
  caja.innerHTML = cargando();
  try {
    [cola, registros] = await Promise.all([api("/recetas/pendientes"), api("/temporadas/registros/pendientes")]);
    mostrarVista(vista);
  } catch (err) {
    contador.textContent = "";
    caja.innerHTML = estadoVacio(err.message);
  }
}

caja.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-decidir]");
  if (!btn) return;
  const item = btn.closest("[data-id]");
  const id = Number(item.dataset.id);
  const esReceta = vista === "recetas";
  const r = esReceta ? cola.find((x) => x.idReceta === id) : registros.find((x) => x.idRegistro === id);
  const nombre = esReceta ? r.nombreReceta : capital(r.ingrediente);
  const decision = btn.dataset.decidir;

  // Rechazar pide confirmación con un segundo clic.
  if (decision === "rechazada" && !btn.dataset.confirmar) {
    btn.dataset.confirmar = "1";
    btn.innerHTML = `${icon("x", 18)}Confirmar rechazo`;
    setTimeout(() => {
      if (!btn.isConnected) return;
      delete btn.dataset.confirmar;
      btn.innerHTML = `${icon("x", 18)}Rechazar`;
    }, 5000);
    return;
  }

  item.querySelectorAll("button").forEach((b) => { b.disabled = true; });
  try {
    const ruta = esReceta ? `/recetas/${id}/validacion` : `/temporadas/registros/${id}/validacion`;
    await api(ruta, { metodo: "PATCH", cuerpo: { estadoValidacion: decision } });
    if (esReceta) cola = cola.filter((x) => x.idReceta !== id);
    else registros = registros.filter((x) => x.idRegistro !== id);
    const dondeAparece = esReceta ? "ya aparece en el mapa y en la búsqueda" : "ya aparece en el Calendario de temporada";
    mostrarAlerta(alerta, decision === "validada"
      ? `«${nombre}» quedó aprobado: ${dondeAparece}.`
      : `«${nombre}» quedó rechazado: solo su autor lo ve y, al corregirlo, volverá a esta cola.`, "ok");
    item.classList.add("mod-item--saliendo");
    setTimeout(pintar, 250);
  } catch (err) {
    mostrarAlerta(alerta, err.message);
    item.querySelectorAll("button").forEach((b) => { b.disabled = esReceta && b.dataset.decidir === "validada" && r.consentimiento === false; });
  }
});

$("[data-actualizar]").addEventListener("click", () => { alerta.hidden = true; cargar(); });
cargar();
