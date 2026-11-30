import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { TipoUsuario, Usuario } from '../../database/entidades';
import { SesionUsuario } from './sesion';

function leerToken(req: { headers?: Record<string, string | undefined> }, jwt: JwtService): SesionUsuario | null {
  const h = req.headers?.authorization;
  if (!h?.startsWith('Bearer ')) return null;
  try { return jwt.verify<SesionUsuario>(h.slice(7)); } catch { return null; }
}

/** Exige sesión iniciada. */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(protected jwt: JwtService) {}
  canActivate(ctx: ExecutionContext): boolean | Promise<boolean> { return this.exigirSesion(ctx); }
  protected exigirSesion(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    req.user = leerToken(req, this.jwt);
    if (!req.user) throw new UnauthorizedException('Inicia sesión para continuar.');
    return true;
  }
}

/** Lee la sesión si existe, pero no la exige (vistas públicas que cambian si hay sesión). */
@Injectable()
export class SesionOpcionalGuard implements CanActivate {
  constructor(private jwt: JwtService) {}
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = leerToken(req, this.jwt);
    return true;
  }
}

/**
 * Guardia que exige sesión y uno de los roles dados. Cada rol de SIGEPA tiene la suya abajo;
 * el mensaje se muestra tal cual en la pantalla si alguien sin permiso intenta la acción.
 * El rol se lee de la base (no del token): si el administrador cambia el rol de alguien,
 * el cambio vale desde la siguiente petición, sin esperar a que caduque su sesión.
 */
function guardiaDeRol(roles: TipoUsuario[], mensaje: string) {
  @Injectable()
  class GuardiaDeRol extends SesionGuard {
    constructor(jwt: JwtService, private ds: DataSource) { super(jwt); }
    async canActivate(ctx: ExecutionContext) {
      this.exigirSesion(ctx);
      const req = ctx.switchToHttp().getRequest();
      const u = await this.ds.getRepository(Usuario).findOne({ select: { idUs: true, tipoUsu: true }, where: { idUs: req.user.idUs } });
      if (!u) throw new UnauthorizedException('Tu cuenta ya no existe. Inicia sesión de nuevo.');
      req.user.tipoUsu = u.tipoUsu;
      if (!roles.includes(u.tipoUsu)) throw new ForbiddenException(mensaje);
      return true;
    }
  }
  return GuardiaDeRol;
}

const { MODERADOR, PORTADOR, RECOLECTOR, INVESTIGADOR, ADMINISTRADOR } = TipoUsuario;

/** Quienes publican recetas: portadores, investigadores (registro asistido) y el equipo. */
export const PortadorGuard = guardiaDeRol(
  [PORTADOR, INVESTIGADOR, MODERADOR, ADMINISTRADOR], 'Solo los portadores de saberes pueden publicar recetas.');

/** Moderador y administrador: validan recetas y registros de temporada, y moderan comentarios (CU13). */
export const ModeradorGuard = guardiaDeRol([MODERADOR, ADMINISTRADOR], 'Solo el moderador puede hacer esto.');

/** Recolectores (y el administrador): registran ingredientes y temporadas (CU08). */
export const RecolectorGuard = guardiaDeRol([RECOLECTOR, ADMINISTRADOR], 'Solo los recolectores pueden registrar temporadas.');

/** Investigadores (y el equipo): panel de investigación. */
export const InvestigadorGuard = guardiaDeRol(
  [INVESTIGADOR, MODERADOR, ADMINISTRADOR], 'Esta sección es para cuentas de investigación.');

/** Solo el administrador: usuarios y roles, alertas y ubicaciones (CU14, CU15, CU16). */
export const AdministradorGuard = guardiaDeRol([ADMINISTRADOR], 'Solo el administrador puede hacer esto.');
