import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CambioRolDto {
  @IsIn([1, 2, 3, 4, 5, 6], { message: 'Elige un rol de la lista.' }) tipoUsu: number;
  /** Si el nuevo rol es recolector y aún no tiene zona registrada. */
  @IsOptional() @IsInt() @Min(1) @Max(32) idEstado?: number;
  @IsOptional() @IsString() @MaxLength(80) zonaTrabajo?: string;
  /** Si el nuevo rol es investigador y aún no tiene institución registrada. */
  @IsOptional() @IsString() @MaxLength(80) institucion?: string;
}

export class RestriccionDto {
  @IsString() @MinLength(10, { message: 'Explica por qué se oculta el punto exacto (al menos 10 caracteres).' }) @MaxLength(200) motivo: string;
}
