// Pantalla: Mis registros de temporada (recolector · CU08, RF05, RF15).
// Usa /api/temporadas/registros (crear, editar, borrar y listar los propios). El moderador los valida.
import { api, esc, requerirSesion, sesion } from "../nucleo/api.js";
import { cargando, estadoVacio, mostrarAlerta } from "../componentes/componentes.js";
import { hydrateIcons, icon } from "../nucleo/icons.js";
import { montarLayout, ruta } from "../componentes/layout.js";
import { MESES, ROL, capital, fechaCorta, hoyISO, textoMeses } from "../nucleo/roles.js";

montarLayout("recolector");
if (!requerirSesion()) throw new Error("Sin sesión");
const $ = (s) => document.querySelector(s);
$("[data-ruta]").outerHTML = ruta([["Inicio", "index.html"], ["Mis registros de temporada"]]);

const form = $("[data-form]");
const alerta = $("[data-alerta]");
const alertaLista = $("[data-alerta-lista]");
const caja = $("[data-registros]");
const t = sesion.usuario?.tipoUsu;

if (t !== ROL.RECOLECTOR && t !== ROL.ADMINISTRADOR) {
  $("[data-trabajo]").innerHTML = estadoVacio(
    "Esta sección es para cuentas de recolector. Si recolectas, cultivas, pescas o crías ingredientes tradicionales, pide al equipo de SIGEPA que cambie tu cuenta a recolector.",
    `<a class="btn btn--secundario" href="temporadas.html">Ver el calendario de temporada</a>`);
  throw new Error("Sin permisos");
}

const ESTADOS_TEXTO = { pendiente: "En revisión", validada: "Publicado", rechazada: "Rechazado" };
const ICONO_TIPO = { recoleccion: "sprout", cultivo: "wheat", pesca: "fish", crianza: "drumstick" };
let registros = [];
let editando = null;
let filtro = "todos";
let miEstado = "";

/* ---------- Formulario ---------- */
document.querySelectorAll("[data-mes]").forEach((sel) => {
  sel.innerHTML = MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
});
const mesActual = new Date().getMonth() + 1;
form.mesInicio.value = String(mesActual);
form.mesFin.value = String(mesActual);
form.fechaVerificacion.max = hoyISO();
form.fechaVerificacion.value = hoyISO();

function pintarTemporada() {
  $("[data-texto-temporada]").textContent = `Temporada: ${textoMeses(Number(form.mesInicio.value), Number(form.mesFin.value))}. Si cruza el año, elige por ejemplo de noviembre a febrero.`;
}
form.mesInicio.addEventListener("change", pintarTemporada);
form.mesFin.addEventListener("change", pintarTemporada);
pintarTemporada();

["donde", "cuidado"].forEach((n) => form[n].addEventListener("input", () => {
  $(`[data-cuenta="${n}"]`).textContent = form[n].value.length;
}));

function limpiarFormulario() {
  editando = null;
  form.reset();
  form.idEstado.value = miEstado;
  form.mesInicio.value = String(mesActual);
  form.mesFin.value = String(mesActual);
  form.fechaVerificacion.value = hoyISO();
  $("[data-titulo-form]").textContent = "Nuevo registro";
  $("[data-cancelar]").hidden = true;
  $("[data-enviar]").innerHTML = `${icon("send", 18)}Enviar a revisión`;
  ["donde", "cuidado"].forEach((n) => { $(`[data-cuenta="${n}"]`).textContent = "0"; });
  alerta.hidden = true;
  pintarTemporada();
}

function editar(r) {
  editando = r.idRegistro;
  form.ingrediente.value = r.ingrediente;
  form.querySelector(`[name="tipoObtencion"][value="${r.tipoObtencion}"]`).checked = true;
  form.idEstado.value = String(r.idEstado);
  form.mesInicio.value = String(r.mesInicio);
  form.mesFin.value = String(r.mesFin);
  form.donde.value = r.donde;
  form.cuidado.value = r.cuidado ?? "";
  form.fuente.value = r.fuente;
  form.fechaVerificacion.value = r.fechaVerificacion;
  ["donde", "cuidado"].forEach((n) => { $(`[data-cuenta="${n}"]`).textContent = form[n].value.length; });
  $("[data-titulo-form]").textContent = `Editar: ${capital(r.ingrediente)}`;
  $("[data-cancelar]").hidden = false;
  $("[data-enviar]").innerHTML = `${icon("send", 18)}Guardar y enviar a revisión`;
  pintarTemporada();
  alerta.hidden = true;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.ingrediente.focus({ preventScroll: true });
}
$("[data-cancelar]").addEventListener("click", limpiarFormulario);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  const faltan = [];
  if (d.ingrediente.trim().length < 2) faltan.push("el ingrediente");
  if (!d.idEstado) faltan.push("el estado");
  if (d.donde.trim().length < 10) faltan.push("dónde y cómo se obtiene (al menos 10 caracteres)");
  if (d.fuente.trim().length < 3) faltan.push("la fuente del dato");
  if (!d.fechaVerificacion) faltan.push("la fecha de verificación");
  if (faltan.length) return mostrarAlerta(alerta, `Falta: ${faltan.join(", ")}.`);
  if (d.fechaVerificacion > hoyISO()) return mostrarAlerta(alerta, "La fecha de verificación no puede ser futura.");

  const cuerpo = {
    ingrediente: d.ingrediente.trim(), idEstado: Number(d.idEstado), tipoObtencion: d.tipoObtencion,
    mesInicio: Number(d.mesInicio), mesFin: Number(d.mesFin), donde: d.donde.trim(),
    cuidado: d.cuidado.trim() || undefined, fuente: d.fuente.trim(), fechaVerificacion: d.fechaVerificacion,
  };
  const btn = $("[data-enviar]");
  btn.disabled = true;
  try {
    const r = await api(editando ? `/temporadas/registros/${editando}` : "/temporadas/registros", { metodo: editando ? "PUT" : "POST", cuerpo });
    registros = [r, ...registros.filter((x) => x.idRegistro !== r.idRegistro)];
    const fueEdicion = Boolean(editando);
    limpiarFormulario();
    mostrarAlerta(alertaLista, fueEdicion
      ? `Guardamos los cambios de «${capital(r.ingrediente)}». Volvió a revisión del equipo de moderación.`
      : `Enviamos «${capital(r.ingrediente)}» a revisión. Cuando lo aprueben aparecerá en el Calendario de temporada.`, "ok");
    filtro = "todos";
    pintar();
  } catch (err) {
    mostrarAlerta(alerta, err.message);
  } finally {
    btn.disabled = false;
  }
});

/* ---------- Lista de mis registros ---------- */
function tarjeta(r) {
  const nombre = capital(r.ingrediente);
  return `
    <article class="panel rol-tarjeta" data-id="${r.idRegistro}">
      <header class="rol-tarjeta__encabezado">
        <span class="icono-circulo icono-circulo--chico">${icon(ICONO_TIPO[r.tipoObtencion] ?? "leaf", 18)}</span>
        <div>
          <h3>${esc(nombre)}</h3>
          <p class="texto-xs">${esc(r.tipoTexto)} · ${esc(r.nomEstado ?? "")} · ${esc(r.temporada)}</p>
        </div>
        <span class="estado-chip estado-chip--${r.estadoValidacion}">${ESTADOS_TEXTO[r.estadoValidacion]}</span>
      </header>
      <p class="texto-sm">${esc(r.donde)}</p>
      ${r.cuidado ? `<p class="cuidado">${icon("info", 16)} ${esc(r.cuidado)}</p>` : ""}
      <p class="texto-xs">Fuente: ${esc(r.fuente)} · Verificado el ${fechaCorta(r.fechaVerificacion)} · Enviado el ${fechaCorta(r.fechaRegistro)}</p>
      ${r.estadoValidacion === "rechazada" ? `<p class="texto-xs rol-tarjeta__nota">${icon("info", 14)} El equipo de moderación lo rechazó. Revisa los datos, corrígelos y vuelve a enviarlo.</p>` : ""}
      <div class="rol-tarjeta__acciones">
        <button class="btn btn--secundario btn--chico" type="button" data-editar>${icon("pencil", 16)}Editar</button>
        <button class="btn btn--rechazar btn--chico" type="button" data-borrar>${icon("trash-2", 16)}Eliminar</button>
      </div>
    </article>`;
}

function pintar() {
  const cuenta = (e) => registros.filter((r) => r.estadoValidacion === e).length;
  $("[data-filtros]").innerHTML = [
    ["todos", `Todos (${registros.length})`], ["pendiente", `En revisión (${cuenta("pendiente")})`],
    ["validada", `Publicados (${cuenta("validada")})`], ["rechazada", `Rechazados (${cuenta("rechazada")})`],
  ].map(([v, txt]) => `<button type="button" class="pildora${v === filtro ? " pildora--activa" : ""}" data-filtro="${v}">${txt}</button>`).join("");
  const lista = filtro === "todos" ? registros : registros.filter((r) => r.estadoValidacion === filtro);
  caja.innerHTML = lista.length ? lista.map(tarjeta).join("")
    : estadoVacio(registros.length ? "No hay registros con este filtro." : "Todavía no registras ingredientes. Usa el formulario para agregar el primero.");
  hydrateIcons();
}

$("[data-filtros]").addEventListener("click", (e) => {
  const b = e.target.closest("[data-filtro]");
  if (b) { filtro = b.dataset.filtro; pintar(); }
});

caja.addEventListener("click", async (e) => {
  const item = e.target.closest("[data-id]");
  if (!item) return;
  const r = registros.find((x) => x.idRegistro === Number(item.dataset.id));
  if (e.target.closest("[data-editar]")) return editar(r);
  const btn = e.target.closest("[data-borrar]");
  if (!btn) return;
  // Eliminar pide un segundo clic para confirmar.
  if (!btn.dataset.confirmar) {
    btn.dataset.confirmar = "1";
    btn.innerHTML = `${icon("trash-2", 16)}Confirmar eliminación`;
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.confirmar; btn.innerHTML = `${icon("trash-2", 16)}Eliminar`; } }, 5000);
    return;
  }
  btn.disabled = true;
  try {
    await api(`/temporadas/registros/${r.idRegistro}`, { metodo: "DELETE" });
    registros = registros.filter((x) => x.idRegistro !== r.idRegistro);
    if (editando === r.idRegistro) limpiarFormulario();
    mostrarAlerta(alertaLista, `Eliminamos el registro de «${capital(r.ingrediente)}».`, "ok");
    pintar();
  } catch (err) {
    btn.disabled = false;
    mostrarAlerta(alertaLista, err.message);
  }
});

/* ---------- Carga inicial ---------- */
(async () => {
  caja.innerHTML = cargando();
  try {
    const [yo, estados, nombres, mios] = await Promise.all([
      api("/auth/yo"), api("/estados"), api("/temporadas/registros/ingredientes").catch(() => []), api("/temporadas/registros/mios"),
    ]);
    form.idEstado.insertAdjacentHTML("beforeend", estados.map((e) => `<option value="${e.idEstado}">${esc(e.nomEstado)}</option>`).join(""));
    $("[data-lista-ingredientes]").innerHTML = nombres.map((n) => `<option value="${esc(n)}"></option>`).join("");
    if (yo.recolector) {
      miEstado = String(yo.recolector.idEstado);
      form.idEstado.value = miEstado;
      const zona = $("[data-zona]");
      zona.hidden = false;
      zona.innerHTML = `${icon("map-pin", 20)}<div><p class="eyebrow eyebrow--gris">MI ZONA DE TRABAJO</p>
        <strong>${esc(yo.recolector.zonaTrabajo)}, ${esc(yo.recolector.nomEstado)}</strong>
        <a class="enlace texto-sm" href="mi-perfil.html?editar=1">Cambiar zona</a></div>`;
    }
    registros = mios;
    pintar();
  } catch (err) {
    caja.innerHTML = estadoVacio(err.message);
  }
})();
