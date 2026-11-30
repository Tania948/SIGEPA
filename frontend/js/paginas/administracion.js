// Pantalla: Panel de administración (administrador · CU14, CU15, CU16).
// Usuarios y roles (/api/admin/usuarios), alertas de veda y riesgo (/api/alertas) y ubicaciones (/api/admin/ubicaciones).
import { api, esc, parametro, requerirSesion, sesion } from "../nucleo/api.js";
import { cargando, estadoVacio, mostrarAlerta, paginacion } from "../componentes/componentes.js";
import { hydrateIcons, icon } from "../nucleo/icons.js";
import { montarLayout, ruta } from "../componentes/layout.js";
import { MESES, ROL, ROLES, capital, fechaCorta, hoyISO } from "../nucleo/roles.js";

montarLayout("administracion");
if (!requerirSesion()) throw new Error("Sin sesión");
const $ = (s, raiz = document) => raiz.querySelector(s);
$("[data-ruta]").outerHTML = ruta([["Inicio", "index.html"], ["Administración"]]);
const alerta = $("[data-alerta]");

if (sesion.usuario?.tipoUsu !== ROL.ADMINISTRADOR) {
  $("[data-contenido]").innerHTML = estadoVacio("Esta sección es solo para la cuenta de administración de SIGEPA.",
    `<a class="btn btn--secundario" href="index.html">Volver al inicio</a>`);
  throw new Error("Sin permisos");
}

/* ---------- Pestañas ---------- */
const PESTANAS = ["resumen", "usuarios", "alertas", "ubicaciones"];
let pestana = PESTANAS.includes(parametro("pestana")) ? parametro("pestana") : "resumen";
const cargadas = new Set();
function mostrarPestana(p) {
  pestana = p;
  history.replaceState(null, "", `administracion.html?pestana=${p}`);
  document.querySelectorAll("[data-pestana]").forEach((a) => {
    if (a.dataset.pestana === p) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.querySelectorAll("[data-vista]").forEach((v) => { v.hidden = v.dataset.vista !== p; });
  alerta.hidden = true;
  if (!cargadas.has(p)) { cargadas.add(p); CARGAR[p](); }
}
$("[data-pestanas]").addEventListener("click", (e) => {
  const a = e.target.closest("[data-pestana]");
  if (!a) return;
  e.preventDefault();
  mostrarPestana(a.dataset.pestana);
});

let estados = [];
const opcionesEstados = (valor = "") => estados.map((e) => `<option value="${e.idEstado}"${String(e.idEstado) === String(valor) ? " selected" : ""}>${esc(e.nomEstado)}</option>`).join("");

/* ---------- Diálogo reutilizable (datos de rol y motivo de ocultar) ---------- */
const dialogo = $("[data-dialogo]");
const formDialogo = $("[data-form-dialogo]");
let alAceptar = null;
function preguntar({ titulo, texto, campos, aceptar = "Guardar" }) {
  $("[data-dialogo-titulo]").textContent = titulo;
  $("[data-dialogo-texto]").textContent = texto;
  $("[data-dialogo-campos]").innerHTML = campos;
  $("[data-dialogo-aceptar]").textContent = aceptar;
  $("[data-dialogo-alerta]").hidden = true;
  hydrateIcons();
  dialogo.showModal();
  return new Promise((resolver) => {
    alAceptar = (datos) => resolver(datos);
    dialogo.addEventListener("close", () => resolver(null), { once: true });
  });
}
$("[data-dialogo-cancelar]").addEventListener("click", () => dialogo.close());
formDialogo.addEventListener("submit", (e) => {
  e.preventDefault();
  const datos = Object.fromEntries(new FormData(formDialogo));
  const faltan = [...formDialogo.querySelectorAll("[required]")].filter((c) => !String(c.value).trim() || (c.minLength > 0 && c.value.trim().length < c.minLength));
  if (faltan.length) return mostrarAlerta($("[data-dialogo-alerta]"), "Completa los campos marcados con * (revisa el mínimo de caracteres).");
  alAceptar?.(datos);
  alAceptar = null;
  dialogo.close();
});

/* ---------- Resumen ---------- */
async function cargarResumen() {
  const cajaRoles = $("[data-metricas-roles]");
  cajaRoles.innerHTML = cargando();
  try {
    const r = await api("/admin/resumen");
    cajaRoles.innerHTML = Object.entries(ROLES).map(([t, rol]) => `
      <a class="metrica panel" href="?pestana=usuarios&rol=${t}" data-ir-rol="${t}">${icon(rol.icono, 22)}
        <strong>${(r.usuariosPorRol[t] ?? 0).toLocaleString("es-MX")}</strong><span>${rol.nombre}</span></a>`).join("");
    const p = (valor, texto, ico, href) => `<a class="metrica panel${valor ? " metrica--aviso" : ""}" href="${href}">${icon(ico, 22)}<strong>${valor}</strong><span>${texto}</span></a>`;
    $("[data-metricas-pendientes]").innerHTML = [
      p(r.recetasPendientes, "recetas por revisar", "cooking-pot", "moderacion.html"),
      p(r.registrosPendientes, "registros de temporada por revisar", "calendar-days", "moderacion.html?pestana=temporadas"),
      `<a class="metrica panel" href="?pestana=alertas" data-ir="alertas">${icon("triangle-alert", 22)}<strong>${r.alertasActivas}</strong><span>alertas activas</span></a>`,
      `<a class="metrica panel" href="?pestana=ubicaciones" data-ir="ubicaciones">${icon("lock", 22)}<strong>${r.ubicacionesRestringidas}</strong><span>ubicaciones ocultas</span></a>`,
    ].join("");
    hydrateIcons();
  } catch (err) {
    cajaRoles.innerHTML = estadoVacio(err.message);
  }
}
document.querySelector('[data-vista="resumen"]').addEventListener("click", (e) => {
  const a = e.target.closest("[data-ir-rol],[data-ir]");
  if (!a) return;
  e.preventDefault();
  if (a.dataset.irRol) { $("[data-filtro-rol]").value = a.dataset.irRol; cargadas.add("usuarios"); mostrarPestana("usuarios"); cargarUsuarios(1); }
  else mostrarPestana(a.dataset.ir);
});

/* ---------- Usuarios y roles (CU16) ---------- */
const formUsuarios = $("[data-buscar-usuarios]");
const cuerpoUsuarios = $("[data-tabla-usuarios] tbody");
$("[data-filtro-rol]").insertAdjacentHTML("beforeend", Object.entries(ROLES).map(([t, r]) => `<option value="${t}">${r.nombre}</option>`).join(""));
if (parametro("rol")) $("[data-filtro-rol]").value = parametro("rol");
let usuarios = [];
let paginaUsuarios = 1;

function filaUsuario(u) {
  const yo = u.idUs === sesion.usuario.idUs;
  const datosRol = u.zonaTrabajo ? `${icon("map-pin", 14)} ${esc(u.zonaTrabajo)}` : u.institucion ? `${icon("book-open-text", 14)} ${esc(u.institucion)}` : `<span class="texto-xs">—</span>`;
  return `<tr data-id="${u.idUs}">
    <td><strong>${esc(u.nombre)}</strong><span class="texto-xs tabla__sub">${esc(u.email)} · @${esc(u.usuario)}</span></td>
    <td><div class="entrada entrada--compacta"><select aria-label="Rol de ${esc(u.nombre)}" data-rol${yo ? " disabled" : ""}>
      ${Object.entries(ROLES).map(([t, r]) => `<option value="${t}"${Number(t) === u.tipoUsu ? " selected" : ""}>${r.nombre}</option>`).join("")}
    </select>${icon("chevron-down", 16)}</div>${yo ? `<span class="texto-xs tabla__sub">Tu cuenta</span>` : ""}</td>
    <td class="texto-sm">${datosRol}</td>
    <td>${u.totalRecetas}</td>
    <td><button class="btn btn--primario btn--chico" type="button" data-guardar-rol disabled>Guardar</button></td>
  </tr>`;
}

async function cargarUsuarios(pagina = paginaUsuarios) {
  paginaUsuarios = pagina;
  cuerpoUsuarios.innerHTML = `<tr><td colspan="5">${cargando()}</td></tr>`;
  const d = Object.fromEntries(new FormData(formUsuarios));
  try {
    const r = await api(`/admin/usuarios?q=${encodeURIComponent(d.q ?? "")}&rol=${d.rol ?? ""}&pagina=${pagina}`);
    usuarios = r.items;
    cuerpoUsuarios.innerHTML = usuarios.length ? usuarios.map(filaUsuario).join("")
      : `<tr><td colspan="5">${estadoVacio("No hay cuentas que coincidan con la búsqueda.")}</td></tr>`;
    $("[data-paginacion-usuarios]").innerHTML = `<p class="texto-xs">${r.total} ${r.total === 1 ? "cuenta" : "cuentas"}</p>${paginacion(r.pagina, r.paginas)}`;
    hydrateIcons();
  } catch (err) {
    cuerpoUsuarios.innerHTML = `<tr><td colspan="5">${estadoVacio(err.message)}</td></tr>`;
  }
}
formUsuarios.addEventListener("submit", (e) => { e.preventDefault(); cargarUsuarios(1); });
$("[data-filtro-rol]").addEventListener("change", () => cargarUsuarios(1));
$("[data-paginacion-usuarios]").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pagina]");
  if (b && !b.disabled) cargarUsuarios(Number(b.dataset.pagina));
});
cuerpoUsuarios.addEventListener("change", (e) => {
  const sel = e.target.closest("[data-rol]");
  if (!sel) return;
  const fila = sel.closest("tr");
  const u = usuarios.find((x) => x.idUs === Number(fila.dataset.id));
  $("[data-guardar-rol]", fila).disabled = Number(sel.value) === u.tipoUsu;
});
cuerpoUsuarios.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-guardar-rol]");
  if (!btn) return;
  const fila = btn.closest("tr");
  const u = usuarios.find((x) => x.idUs === Number(fila.dataset.id));
  const tipoUsu = Number($("[data-rol]", fila).value);
  const cuerpo = { tipoUsu };
  // Recolector e investigador necesitan los datos de su rol si aún no los tienen.
  if (tipoUsu === ROL.RECOLECTOR && !u.zonaTrabajo) {
    const d = await preguntar({
      titulo: "Zona de trabajo", aceptar: "Hacer recolector(a)",
      texto: `Para que ${u.nombre} registre temporadas, indica dónde recolecta o produce. Nunca escribas un domicilio.`,
      campos: `<div class="campo"><label for="d-estado">Estado *</label><div class="entrada"><select id="d-estado" name="idEstado" required><option value="">Elige el estado</option>${opcionesEstados()}</select>${icon("chevron-down", 18)}</div></div>
        <div class="campo"><label for="d-zona">Zona de trabajo *</label><div class="entrada"><input id="d-zona" name="zonaTrabajo" maxlength="80" minlength="3" placeholder="Región, ejido o comunidad" required></div></div>`,
    });
    if (!d) return;
    Object.assign(cuerpo, { idEstado: Number(d.idEstado), zonaTrabajo: d.zonaTrabajo.trim() });
  }
  if (tipoUsu === ROL.INVESTIGADOR && !u.institucion) {
    const d = await preguntar({
      titulo: "Institución", aceptar: "Hacer investigador(a)",
      texto: `Escribe la institución desde la que ${u.nombre} documenta saberes.`,
      campos: `<div class="campo"><label for="d-inst">Institución *</label><div class="entrada"><input id="d-inst" name="institucion" maxlength="80" minlength="3" placeholder="Universidad, museo, organización…" required></div></div>`,
    });
    if (!d) return;
    cuerpo.institucion = d.institucion.trim();
  }
  btn.disabled = true;
  try {
    await api(`/admin/usuarios/${u.idUs}/rol`, { metodo: "PATCH", cuerpo });
    mostrarAlerta(alerta, `${u.nombre} ahora es ${ROLES[tipoUsu].nombre.toLowerCase()}.`, "ok");
    await cargarUsuarios();
  } catch (err) {
    btn.disabled = false;
    mostrarAlerta(alerta, err.message);
  }
});

/* ---------- Alertas de veda y riesgo (CU14) ---------- */
const formAlerta = $("[data-form-alerta]");
const panelAlerta = $("[data-panel-alerta]");
const cajaAlertas = $("[data-alertas]");
let alertas = [];
let editandoAlerta = null;
formAlerta.querySelectorAll("[data-mes]").forEach((s) => { s.innerHTML = MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join(""); });
formAlerta.fechaVerificacion.max = hoyISO();
$("[data-con-veda]").addEventListener("change", (e) => { $("[data-meses-veda]").hidden = !e.target.checked; });

function abrirAlerta(a = null) {
  editandoAlerta = a?.idAlerta ?? null;
  formAlerta.reset();
  $("[data-titulo-alerta]").textContent = a ? `Editar alerta: ${capital(a.ingrediente)}` : "Nueva alerta";
  $("[data-alerta-form]").hidden = true;
  formAlerta.fechaVerificacion.value = a?.fechaVerificacion ?? hoyISO();
  if (a) {
    formAlerta.ingrediente.value = a.ingrediente;
    formAlerta.idEstado.value = a.idEstado ?? "";
    formAlerta.querySelector(`[name="nivelRiesgo"][value="${a.nivelRiesgo}"]`).checked = true;
    formAlerta.motivo.value = a.motivo;
    formAlerta.fuente.value = a.fuente;
    formAlerta.activa.checked = a.activa;
  }
  const conVeda = Boolean(a?.mesInicioVeda);
  formAlerta.conVeda.checked = conVeda;
  $("[data-meses-veda]").hidden = !conVeda;
  formAlerta.mesInicioVeda.value = String(a?.mesInicioVeda ?? new Date().getMonth() + 1);
  formAlerta.mesFinVeda.value = String(a?.mesFinVeda ?? new Date().getMonth() + 1);
  panelAlerta.hidden = false;
  panelAlerta.scrollIntoView({ behavior: "smooth", block: "start" });
  formAlerta.ingrediente.focus({ preventScroll: true });
}
const cerrarAlerta = () => { panelAlerta.hidden = true; editandoAlerta = null; };
$("[data-nueva-alerta]").addEventListener("click", () => abrirAlerta());
$("[data-cerrar-alerta]").addEventListener("click", cerrarAlerta);

formAlerta.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(formAlerta));
  const faltan = [];
  if (d.ingrediente.trim().length < 2) faltan.push("el ingrediente");
  if (d.motivo.trim().length < 10) faltan.push("el motivo (al menos 10 caracteres)");
  if (d.fuente.trim().length < 3) faltan.push("la fuente");
  if (!d.fechaVerificacion) faltan.push("la fecha de verificación");
  if (faltan.length) return mostrarAlerta($("[data-alerta-form]"), `Falta: ${faltan.join(", ")}.`);
  const veda = formAlerta.conVeda.checked;
  const cuerpo = {
    ingrediente: d.ingrediente.trim(), idEstado: d.idEstado ? Number(d.idEstado) : null, nivelRiesgo: d.nivelRiesgo,
    mesInicioVeda: veda ? Number(d.mesInicioVeda) : null, mesFinVeda: veda ? Number(d.mesFinVeda) : null,
    motivo: d.motivo.trim(), fuente: d.fuente.trim(), fechaVerificacion: d.fechaVerificacion, activa: formAlerta.activa.checked,
  };
  const btn = $("[data-guardar-alerta]");
  btn.disabled = true;
  try {
    const a = await api(editandoAlerta ? `/alertas/${editandoAlerta}` : "/alertas", { metodo: editandoAlerta ? "PUT" : "POST", cuerpo });
    alertas = [a, ...alertas.filter((x) => x.idAlerta !== a.idAlerta)];
    mostrarAlerta(alerta, `Guardamos la alerta de «${capital(a.ingrediente)}».${a.activa ? " Ya aparece en el Calendario de temporada." : " Está inactiva: no se muestra al público."}`, "ok");
    cerrarAlerta();
    pintarAlertas();
  } catch (err) {
    mostrarAlerta($("[data-alerta-form]"), err.message);
  } finally {
    btn.disabled = false;
  }
});

function tarjetaAlerta(a) {
  const nombre = a.ingrediente.charAt(0).toUpperCase() + a.ingrediente.slice(1);
  return `<article class="panel rol-tarjeta${a.activa ? "" : " rol-tarjeta--inactiva"}" data-id="${a.idAlerta}">
    <header class="rol-tarjeta__encabezado">
      <span class="icono-circulo icono-circulo--chico">${icon("triangle-alert", 18)}</span>
      <div><h3>${esc(nombre)}</h3><p class="texto-xs">${esc(a.nomEstado ?? "Todo el país")}</p></div>
      <span class="nivel nivel--${a.nivelRiesgo}">${esc(a.nivelTexto)}</span>
    </header>
    ${a.vedaTexto ? `<p class="texto-sm"><b>Veda:</b> ${esc(a.vedaTexto)}${a.vedaActiva ? ` <span class="nivel nivel--alto">En veda este mes</span>` : ""}</p>` : `<p class="texto-sm">Sin meses de veda.</p>`}
    <p class="texto-sm">${esc(a.motivo)}</p>
    <p class="texto-xs">Fuente: ${esc(a.fuente)} · Verificada el ${fechaCorta(a.fechaVerificacion)}${a.responsable ? ` · ${esc(a.responsable)}` : ""}</p>
    <div class="rol-tarjeta__acciones">
      <button class="btn btn--secundario btn--chico" type="button" data-editar>${icon("pencil", 16)}Editar</button>
      <button class="btn btn--secundario btn--chico" type="button" data-activar>${icon(a.activa ? "eye-off" : "eye", 16)}${a.activa ? "Desactivar" : "Activar"}</button>
      <button class="btn btn--rechazar btn--chico" type="button" data-borrar>${icon("trash-2", 16)}Eliminar</button>
    </div>
  </article>`;
}
function pintarAlertas() {
  cajaAlertas.innerHTML = alertas.length ? alertas.map(tarjetaAlerta).join("")
    : estadoVacio("No hay alertas. Crea una cuando una especie esté en veda o en riesgo por sobreexplotación.");
  hydrateIcons();
}
async function cargarAlertas() {
  cajaAlertas.innerHTML = cargando();
  try {
    const nombres = await api("/temporadas/registros/ingredientes").catch(() => []);
    $("[data-lista-ingredientes]").innerHTML = nombres.map((n) => `<option value="${esc(n)}"></option>`).join("");
    alertas = await api("/alertas/todas");
    pintarAlertas();
  } catch (err) {
    cajaAlertas.innerHTML = estadoVacio(err.message);
  }
}
cajaAlertas.addEventListener("click", async (e) => {
  const item = e.target.closest("[data-id]");
  if (!item) return;
  const a = alertas.find((x) => x.idAlerta === Number(item.dataset.id));
  if (e.target.closest("[data-editar]")) return abrirAlerta(a);
  if (e.target.closest("[data-activar]")) {
    try {
      const nueva = await api(`/alertas/${a.idAlerta}`, { metodo: "PUT", cuerpo: {
        ingrediente: a.ingrediente, idEstado: a.idEstado, nivelRiesgo: a.nivelRiesgo, mesInicioVeda: a.mesInicioVeda,
        mesFinVeda: a.mesFinVeda, motivo: a.motivo, fuente: a.fuente, fechaVerificacion: a.fechaVerificacion, activa: !a.activa,
      } });
      alertas = alertas.map((x) => (x.idAlerta === a.idAlerta ? nueva : x));
      mostrarAlerta(alerta, nueva.activa ? `La alerta de «${capital(a.ingrediente)}» está activa.` : `La alerta de «${capital(a.ingrediente)}» ya no se muestra al público.`, "ok");
      pintarAlertas();
    } catch (err) { mostrarAlerta(alerta, err.message); }
    return;
  }
  const btn = e.target.closest("[data-borrar]");
  if (!btn) return;
  if (!btn.dataset.confirmar) {
    btn.dataset.confirmar = "1";
    btn.innerHTML = `${icon("trash-2", 16)}Confirmar`;
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.confirmar; btn.innerHTML = `${icon("trash-2", 16)}Eliminar`; } }, 5000);
    return;
  }
  try {
    await api(`/alertas/${a.idAlerta}`, { metodo: "DELETE" });
    alertas = alertas.filter((x) => x.idAlerta !== a.idAlerta);
    mostrarAlerta(alerta, `Eliminamos la alerta de «${capital(a.ingrediente)}».`, "ok");
    pintarAlertas();
  } catch (err) { mostrarAlerta(alerta, err.message); }
});

/* ---------- Ubicaciones sensibles (CU15) ---------- */
const formUbic = $("[data-buscar-ubicaciones]");
const cuerpoUbic = $("[data-tabla-ubicaciones] tbody");
let ubicaciones = [];
function filaUbicacion(r) {
  const oculta = Boolean(r.restriccion);
  return `<tr data-id="${r.idReceta}">
    <td><a class="enlace" href="receta.html?id=${r.idReceta}" target="_blank" rel="noopener">${esc(r.nombreReceta)}</a>
      <span class="texto-xs tabla__sub">${esc(r.autor ?? "")}${r.estadoValidacion !== "validada" ? " · en revisión" : ""}</span></td>
    <td class="texto-sm">${esc(r.lugar)}</td>
    <td>${oculta
      ? `<span class="nivel nivel--alto">${icon("lock", 13)} Oculto</span><span class="texto-xs tabla__sub">${esc(r.restriccion.motivo)} · ${fechaCorta(r.restriccion.fecha)}</span>`
      : `<span class="nivel nivel--bajo">Visible</span><span class="texto-xs tabla__sub">${r.latitud.toFixed(3)}, ${r.longitud.toFixed(3)}</span>`}</td>
    <td>${oculta
      ? `<button class="btn btn--secundario btn--chico" type="button" data-mostrar>${icon("eye", 16)}Volver a mostrar</button>`
      : `<button class="btn btn--primario btn--chico" type="button" data-ocultar>${icon("eye-off", 16)}Ocultar punto</button>`}</td>
  </tr>`;
}
async function cargarUbicaciones() {
  cuerpoUbic.innerHTML = `<tr><td colspan="4">${cargando()}</td></tr>`;
  const d = Object.fromEntries(new FormData(formUbic));
  try {
    ubicaciones = await api(`/admin/ubicaciones?q=${encodeURIComponent(d.q ?? "")}${d.restringidas ? "&restringidas=1" : ""}`);
    cuerpoUbic.innerHTML = ubicaciones.length ? ubicaciones.map(filaUbicacion).join("")
      : `<tr><td colspan="4">${estadoVacio(d.restringidas ? "No hay ubicaciones ocultas." : "No hay recetas con punto en el mapa que coincidan.")}</td></tr>`;
    hydrateIcons();
  } catch (err) {
    cuerpoUbic.innerHTML = `<tr><td colspan="4">${estadoVacio(err.message)}</td></tr>`;
  }
}
formUbic.addEventListener("submit", (e) => { e.preventDefault(); cargarUbicaciones(); });
formUbic.restringidas.addEventListener("change", cargarUbicaciones);
cuerpoUbic.addEventListener("click", async (e) => {
  const fila = e.target.closest("[data-id]");
  if (!fila) return;
  const r = ubicaciones.find((x) => x.idReceta === Number(fila.dataset.id));
  try {
    if (e.target.closest("[data-ocultar]")) {
      const d = await preguntar({
        titulo: "Ocultar el punto exacto", aceptar: "Ocultar punto",
        texto: `«${r.nombreReceta}» seguirá publicada con su localidad y municipio, pero sin el punto en el mapa ni en los datos abiertos.`,
        campos: `<div class="campo"><label for="d-motivo">Motivo *</label><div class="entrada"><textarea id="d-motivo" name="motivo" maxlength="200" minlength="10" rows="3" placeholder="Zona de recolección silvestre, domicilio de la portadora, petición de la comunidad…" required></textarea></div></div>`,
      });
      if (!d) return;
      await api(`/admin/ubicaciones/${r.idReceta}`, { metodo: "PUT", cuerpo: { motivo: d.motivo.trim() } });
      mostrarAlerta(alerta, `Ocultamos el punto exacto de «${r.nombreReceta}».`, "ok");
    } else if (e.target.closest("[data-mostrar]")) {
      await api(`/admin/ubicaciones/${r.idReceta}`, { metodo: "DELETE" });
      mostrarAlerta(alerta, `«${r.nombreReceta}» vuelve a mostrar su punto en el mapa.`, "ok");
    } else return;
    cargarUbicaciones();
  } catch (err) { mostrarAlerta(alerta, err.message); }
});

/* ---------- Inicio ---------- */
const CARGAR = { resumen: cargarResumen, usuarios: () => cargarUsuarios(1), alertas: cargarAlertas, ubicaciones: cargarUbicaciones };
(async () => {
  estados = await api("/estados").catch(() => []);
  formAlerta.idEstado.insertAdjacentHTML("beforeend", opcionesEstados());
  mostrarPestana(pestana);
})();
