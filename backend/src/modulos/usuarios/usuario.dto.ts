import { IsEmail, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class PerfilDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(20) nombre?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(20) apPat?: string;
  @IsOptional() @IsString() @MaxLength(20) apMat?: string;
  @IsOptional() @IsEmail({}, { message: 'Escribe un correo válido.' }) @MaxLength(40) email?: string;
  /** Solo recolector: estado y zona de trabajo. */
  @IsOptional() @IsInt() @Min(1) @Max(32) idEstado?: number;
  @IsOptional() @IsString() @MaxLength(80) zonaTrabajo?: string;
  /** Solo investigador: institución. */
  @IsOptional() @IsString() @MaxLength(80) institucion?: string;
}
