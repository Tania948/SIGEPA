import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

export const NIVELES = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' } as const;

/** Veda o nivel de riesgo de un ingrediente (CU14, RF10, RF11). */
export class AlertaDto {
  @IsString() @MinLength(2, { message: 'Escribe el ingrediente o especie.' }) @MaxLength(80) ingrediente: string;
  /** null o ausente = todo el país. */
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(32) idEstado?: number | null;
  @IsIn(Object.keys(NIVELES), { message: 'Elige el nivel de riesgo.' }) nivelRiesgo: keyof typeof NIVELES;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(12) mesInicioVeda?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(12) mesFinVeda?: number | null;
  @IsString() @MinLength(10, { message: 'Explica el motivo de la alerta (al menos 10 caracteres).' }) @MaxLength(300) motivo: string;
  @IsString() @MinLength(3, { message: 'Escribe la fuente (norma, estudio o autoridad que respalda la alerta).' }) @MaxLength(120) fuente: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Escribe la fecha en que verificaste la información.' }) fechaVerificacion: string;
  @IsOptional() @IsBoolean() activa?: boolean;
}
