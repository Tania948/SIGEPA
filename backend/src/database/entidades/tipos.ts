/**
 * Roles: espejo en código del catálogo tipo_usuario (la base lo guarda como tabla y usuario.tipoUsu es FK).
 * 1 moderador · 2 usuario · 3 portador de saberes · 4 recolector · 5 investigador · 6 administrador.
 * El visitante no tiene cuenta. Ver database/roles.sql para los roles 4 a 6.
 */
export enum TipoUsuario { MODERADOR = 1, REGULAR = 2, PORTADOR = 3, RECOLECTOR = 4, INVESTIGADOR = 5, ADMINISTRADOR = 6 }

/** Moderador y administrador: ven contenido pendiente y pueden corregir o retirar el de otros. */
export const esEquipo = (t?: TipoUsuario | null) => t === TipoUsuario.MODERADOR || t === TipoUsuario.ADMINISTRADOR;

export type EstadoValidacion = 'pendiente' | 'validada' | 'rechazada';
export type EstadoComentario = 'publicado' | 'oculto' | 'eliminado';
export type TipoObtencion = 'recoleccion' | 'cultivo' | 'pesca' | 'crianza';
export type NivelRiesgo = 'bajo' | 'medio' | 'alto';
export type MedioConsentimiento = 'verbal' | 'escrito' | 'grabacion';
