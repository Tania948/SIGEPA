import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const CONTRASENIA_SEGURA = /^(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])(?=.*\d)/;

export class RegistroDto {
  @IsString() @MinLength(2) @MaxLength(60) nombreCompleto: string;
  @IsEmail({}, { message: 'Escribe un correo válido.' }) @MaxLength(40) email: string;
  @IsString() @MinLength(8, { message: 'La contraseña necesita al menos 8 caracteres.' })
  @MaxLength(72) @Matches(CONTRASENIA_SEGURA, { message: 'La contraseña necesita al menos una letra y un número.' })
  contrasenia: string;
  @IsOptional() @IsString() @MaxLength(40) usuario?: string;
  /**
   * Forma de participar: "usuario" explora y guarda; "portador" publica recetas; "recolector" registra
   * ingredientes y temporadas; "investigador" documenta saberes y hace registros asistidos.
   * Moderador y administrador no se eligen aquí: los asigna el administrador.
   */
  @IsOptional() @IsIn(['usuario', 'portador', 'recolector', 'investigador']) rol?: RolElegible;
  /** Recolector: estado (clave INEGI) y zona de trabajo. */
  @IsOptional() @IsInt({ message: 'Elige el estado donde recolectas.' }) @Min(1) @Max(32) idEstado?: number;
  @IsOptional() @IsString() @MaxLength(80) zonaTrabajo?: string;
  /** Investigador: institución. */
  @IsOptional() @IsString() @MaxLength(80) institucion?: string;
}

export type RolElegible = 'usuario' | 'portador' | 'recolector' | 'investigador';

export class LoginDto {
  @IsEmail({}, { message: 'Escribe un correo válido.' }) email: string;
  @IsString() @MaxLength(72) contrasenia: string;
  @IsOptional() @IsBoolean() recordar?: boolean;
}
