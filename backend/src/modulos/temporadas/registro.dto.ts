import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export const TIPOS_OBTENCION = { recoleccion: 'Recolección', cultivo: 'Cultivo', pesca: 'Pesca', crianza: 'Crianza' } as const;
export const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Ingrediente y temporada que registra un recolector (CU08, RF05, RF15). */
export class RegistroTemporadaDto {
  @IsString() @MinLength(2, { message: 'Escribe el nombre del ingrediente.' }) @MaxLength(80) ingrediente: string;
  @IsInt({ message: 'Elige el estado donde se obtiene.' }) @Min(1) @Max(32) idEstado: number;
  @IsIn(Object.keys(TIPOS_OBTENCION), { message: 'Elige cómo se obtiene: recolección, cultivo, pesca o crianza.' })
  tipoObtencion: keyof typeof TIPOS_OBTENCION;
  @IsInt({ message: 'Elige el mes en que empieza la temporada.' }) @Min(1) @Max(12) mesInicio: number;
  @IsInt({ message: 'Elige el mes en que termina la temporada.' }) @Min(1) @Max(12) mesFin: number;
  @IsString() @MinLength(10, { message: 'Describe dónde y cómo se obtiene (al menos 10 caracteres).' }) @MaxLength(300) donde: string;
  @IsOptional() @IsString() @MaxLength(300) cuidado?: string;
  @IsString() @MinLength(3, { message: 'Escribe la fuente del dato (por ejemplo: observación propia, la comunidad o un estudio).' })
  @MaxLength(120) fuente: string;
  @Matches(FECHA, { message: 'Escribe la fecha en que verificaste el dato.' }) fechaVerificacion: string;
}

export class ValidacionRegistroDto {
  @IsIn(['pendiente', 'validada', 'rechazada']) estadoValidacion: 'pendiente' | 'validada' | 'rechazada';
}
