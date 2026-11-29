import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RecetaDto } from '../../modulos/recetas/receta.dto';
import { mensajesValidacion } from './validacion';

const base = {
  nombreReceta: 'Sopita', descripcion: 'Una sopa de la abuela con historia familiar.', idEstado: 9,
  localidad: 'Tlalpan', cveMun: '09012', consentimiento: true,
  ingredientes: [{ nombre: 'Jitomate', cantidad: '2' }], pasos: [{ texto: 'Hervir el agua.' }],
};
const errores = (cambios: object) => mensajesValidacion(validateSync(plainToInstance(RecetaDto, { ...base, ...cambios })));

describe('mensajesValidacion', () => {
  it('nombra los pasos por su número y en español', () => {
    expect(errores({ pasos: [{ texto: 'a' }, { texto: 'b' }] })).toEqual([
      'Paso 1 · La instrucción: mínimo 3 caracteres.',
      'Paso 2 · La instrucción: mínimo 3 caracteres.',
    ]);
  });
  it('nombra los ingredientes por su posición', () => {
    expect(errores({ ingredientes: [{ nombre: 'Sal' }, { nombre: '' }] })).toEqual(['Ingrediente 2 · Falta el nombre.']);
  });
  it('conserva los mensajes propios del DTO', () => {
    expect(errores({ descripcion: 'corta' })).toEqual(['Cuenta un poco más sobre la receta y su historia.']);
  });
  it('traduce los campos de primer nivel con mayúscula inicial', () => {
    expect(errores({ porciones: 500 })).toEqual(['Las porciones: máximo 200.']);
  });
  it('no reporta nada si la receta es válida', () => {
    expect(errores({})).toEqual([]);
  });
});
