// Página registro.html
import { api, esc, sesion, parametro } from "../nucleo/api.js";
import { montarLayout } from "../componentes/layout.js";
import { mostrarAlerta } from "../componentes/componentes.js";
import { activarRequisitos, activarVerContrasenia, destinoSeguro, revisarContrasenia } from "../componentes/formularios.js";

montarLayout();
activarVerContrasenia();
const volver = destinoSeguro(parametro("volver"));
if (sesion.activa) location.replace(volver);
document.querySelector("[data-login]").href = `login.html${location.search}`;
const form = document.querySelector("[data-form]");
const alerta = document.querySelector("[data-alerta]");
activarRequisitos(form.contrasenia, document.querySelector("[data-requisitos]"));

// Recolector e investigador piden los datos de su rol.
const cajaRecolector = document.querySelector("[data-datos-recolector]");
const cajaInvestigador = document.querySelector("[data-datos-investigador]");
const mostrarDatosRol = () => {
  cajaRecolector.hidden = form.rol.value !== "recolector";
  cajaInvestigador.hidden = form.rol.value !== "investigador";
};
form.querySelectorAll('[name="rol"]').forEach((r) => r.addEventListener("change", mostrarDatosRol));
api("/estados").then((estados) => {
  form.idEstado.insertAdjacentHTML("beforeend", estados.map((e) => `<option value="${e.idEstado}">${esc(e.nomEstado)}</option>`).join(""));
}).catch(() => {});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  const req = revisarContrasenia(d.contrasenia);
  if (d.nombreCompleto.trim().split(/\s+/).length < 2) return mostrarAlerta(alerta, "Escribe tu nombre y al menos un apellido.");
  if (!form.email.checkValidity()) return mostrarAlerta(alerta, "Escribe un correo electrónico válido.");
  if (!req.largo || !req.mezcla) return mostrarAlerta(alerta, "Tu contraseña necesita 8 caracteres o más, con al menos una letra y un número.");
  if (d.contrasenia !== d.confirmar) return mostrarAlerta(alerta, "Las contraseñas no coinciden.");
  if (d.rol === "recolector" && (!d.idEstado || d.zonaTrabajo.trim().length < 3)) return mostrarAlerta(alerta, "Elige el estado donde recolectas y escribe tu zona de trabajo.");
  if (d.rol === "investigador" && d.institucion.trim().length < 3) return mostrarAlerta(alerta, "Escribe la institución donde investigas.");
  if (!form.terminos.checked) return mostrarAlerta(alerta, "Para crear tu cuenta, acepta los Términos de uso y el Aviso de privacidad.");
  const btn = form.querySelector("[type=submit]");
  btn.disabled = true;
  try {
    const cuerpo = { nombreCompleto: d.nombreCompleto.trim(), email: d.email.trim(), contrasenia: d.contrasenia, rol: d.rol };
    if (d.rol === "recolector") Object.assign(cuerpo, { idEstado: Number(d.idEstado), zonaTrabajo: d.zonaTrabajo.trim() });
    if (d.rol === "investigador") cuerpo.institucion = d.institucion.trim();
    const r = await api("/auth/registro", { metodo: "POST", cuerpo });
    sesion.guardar(r, true);
    const inicio = { portador: "publicar.html", recolector: "recolector.html", investigador: "investigacion.html" }[d.rol] ?? "mi-perfil.html";
    location.href = volver !== "index.html" ? volver : inicio;
  } catch (err) {
    mostrarAlerta(alerta, err.message);
    btn.disabled = false;
  }
});
