import { ValidationError } from 'class-validator';

/** Nombre legible de cada campo de los DTO (en minúscula, para usarlo dentro de una oración). */
const CAMPOS: Record<string, string> = {
  nombreReceta: 'el nombre de la receta', descripcion: 'la descripción', texto: 'la instrucción', titulo: 'el título',
  nombre: 'el nombre', cantidad: 'la cantidad', unidad: 'la unidad', porciones: 'las porciones',
  tiempoTotal: 'el tiempo total', dificultad: 'la dificultad', tipoPlatillo: 'el tipo de platillo', region: 'la región',
  localidad: 'la localidad', municipio: 'el municipio', latitud: 'la latitud', longitud: 'la longitud',
  consejo: 'el consejo', historia: 'la historia', nombreLengua: 'el nombre en lengua originaria', lengua: 'la lengua',
  licencia: 'la licencia', urlImagen: 'la foto', comentario: 'el comentario', mensaje: 'el mensaje',
  nombreCompleto: 'el nombre completo', usuario: 'el usuario', contrasenia: 'la contraseña', email: 'el correo',
  apPat: 'el apellido paterno', apMat: 'el apellido materno', estadoValidacion: 'el estado de validación',
  nombrePortador: 'el nombre del portador o portadora', comunidad: 'la comunidad',
  medioConsentimiento: 'el medio del consentimiento', fechaConsentimiento: 'la fecha del consentimiento',
  zonaTrabajo: 'la zona de trabajo', institucion: 'la institución', ingrediente: 'el ingrediente',
  tipoObtencion: 'el tipo de obtención', mesInicio: 'el mes de inicio', mesFin: 'el mes de fin', donde: 'dónde se obtiene',
  cuidado: 'la recomendación de cuidado', fuente: 'la fuente', fechaVerificacion: 'la fecha de verificación',
  nivelRiesgo: 'el nivel de riesgo', mesInicioVeda: 'el inicio de la veda', mesFinVeda: 'el fin de la veda',
  motivo: 'el motivo', tipoUsu: 'el rol', idEstado: 'el estado',
};

/** Listas cuyos elementos se nombran por su posición: «Paso 2», «Ingrediente 1». */
const LISTAS: Record<string, string> = { pasos: 'Paso', ingredientes: 'Ingrediente' };

const numero = (msg: string) => msg.match(/\d+/)?.[0] ?? '';
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Traduce el mensaje en inglés de class-validator; los mensajes propios (ya en español) se conservan. */
function traducir(regla: string, msg: string, propiedad: string): string {
  const esPorDefecto = msg.startsWith(`${propiedad} `) || msg.startsWith('each value');
  if (!esPorDefecto) return msg;
  const campo = CAMPOS[propiedad] ?? `el campo ${propiedad}`;
  const n = numero(msg);
  switch (regla) {
    case 'minLength': return Number(n) <= 1 ? `falta ${campo}.` : `${campo}: mínimo ${n} caracteres.`;
    case 'maxLength': return `${campo}: máximo ${n} caracteres.`;
    case 'isString': case 'isNotEmpty': case 'isDefined': return `falta ${campo}.`;
    case 'isInt': case 'isNumber': return `${campo}: escribe un número.`;
    case 'min': return `${campo}: mínimo ${n}.`;
    case 'max': return `${campo}: máximo ${n}.`;
    case 'isIn': return `${campo}: elige una opción de la lista.`;
    case 'isEmail': return 'escribe un correo válido.';
    case 'arrayMinSize': return `${campo}: agrega al menos ${n}.`;
    case 'arrayMaxSize': return `${campo}: máximo ${n}.`;
    default: return `${campo}: valor no válido.`;
  }
}

/**
 * Convierte los errores de ValidationPipe en mensajes en español para la persona usuaria.
 * Solo reporta el primer problema de cada campo y nombra los elementos de listas por su posición,
 * p. ej. «Paso 1 · La instrucción: mínimo 3 caracteres.» en lugar de «pasos.0.texto must be…».
 */
export function mensajesValidacion(errores: ValidationError[], prefijo = '', lista?: string): string[] {
  const salida: string[] = [];
  for (const e of errores) {
    const indice = Number(e.property);
    const enLista = lista && Number.isInteger(indice);
    const prefijoHijo = enLista ? `${LISTAS[lista]} ${indice + 1} · ` : prefijo;
    if (e.constraints) {
      // Si el DTO trae un mensaje propio (ya en español y más claro), se usa ese primero.
      const reglas = Object.entries(e.constraints);
      const [regla, msg] = reglas.find(([, m]) => !m.startsWith(`${e.property} `) && !m.startsWith('each value')) ?? reglas[0];
      const texto = traducir(regla, msg, e.property);
      salida.push(prefijo + mayuscula(texto));
    }
    if (e.children?.length) salida.push(...mensajesValidacion(e.children, prefijoHijo, LISTAS[e.property] ? e.property : undefined));
  }
  return [...new Set(salida)];
}
