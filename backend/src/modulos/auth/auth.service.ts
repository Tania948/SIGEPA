import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { SesionUsuario } from '../../common/seguridad';
import { Investigador, Recolector, TipoUsuario, Usuario } from '../../database/entidades';
import { LoginDto, RegistroDto, RolElegible } from './auth.dto';

const ROL_ELEGIBLE: Record<RolElegible, TipoUsuario> = {
  usuario: TipoUsuario.REGULAR, portador: TipoUsuario.PORTADOR,
  recolector: TipoUsuario.RECOLECTOR, investigador: TipoUsuario.INVESTIGADOR,
};

@Injectable()
export class AuthService {
  constructor(@InjectRepository(Usuario) private usuarios: Repository<Usuario>, private jwt: JwtService) {}

  /** Crea el token de sesión y los datos públicos del usuario. */
  emitir(u: Usuario, recordar = false) {
    const payload: SesionUsuario = { idUs: u.idUs, tipoUsu: u.tipoUsu, nombre: u.nombre };
    return {
      token: this.jwt.sign(payload, { expiresIn: recordar ? '30d' : '1d' }),
      usuario: { idUs: u.idUs, nombre: u.nombre, apPat: u.apPat, apMat: u.apMat, usuario: u.usuario, tipoUsu: u.tipoUsu },
    };
  }

  /** Divide "Ana López Pérez" en nombre / apellido paterno / materno respetando VARCHAR(20). */
  private separarNombre(completo: string) {
    const partes = completo.trim().split(/\s+/);
    if (partes.length < 2) throw new BadRequestException('Escribe tu nombre y al menos un apellido.');
    const apMat = partes.length >= 3 ? partes.pop()! : null;
    const apPat = partes.pop()!;
    return { nombre: partes.join(' ').slice(0, 20), apPat: apPat.slice(0, 20), apMat: apMat?.slice(0, 20) ?? null };
  }

  /** Revisa que el recolector traiga su zona y el investigador su institución. */
  private datosDeRol(dto: { idEstado?: number; zonaTrabajo?: string; institucion?: string }, tipo: TipoUsuario) {
    const zona = dto.zonaTrabajo?.trim();
    const institucion = dto.institucion?.trim();
    if (tipo === TipoUsuario.RECOLECTOR && (!dto.idEstado || !zona || zona.length < 3)) {
      throw new BadRequestException('Elige el estado y escribe tu zona de trabajo (región, ejido o comunidad).');
    }
    if (tipo === TipoUsuario.INVESTIGADOR && (!institucion || institucion.length < 3)) {
      throw new BadRequestException('Escribe la institución donde investigas.');
    }
    return { zona, institucion };
  }

  async registrar(dto: RegistroDto) {
    const email = dto.email.toLowerCase();
    const tipoUsu = ROL_ELEGIBLE[dto.rol ?? 'usuario'];
    const { zona, institucion } = this.datosDeRol(dto, tipoUsu);
    if (await this.usuarios.exist({ where: { email } })) throw new ConflictException('Ese correo ya tiene una cuenta.');
    let usuario = (dto.usuario || email.split('@')[0]).replace(/[^a-z0-9._-]/gi, '').slice(0, 34) || 'usuario';
    if (await this.usuarios.exist({ where: { usuario } })) usuario = `${usuario}${Date.now() % 100000}`;
    const datos = {
      ...this.separarNombre(dto.nombreCompleto), email, usuario,
      contrasenia: await bcrypt.hash(dto.contrasenia, 10),
      // Moderador y administrador no se registran desde la web: los asigna el administrador.
      tipoUsu,
    };
    // Usuario y su subtipo (recolector o investigador) se guardan juntos o ninguno.
    const u = await this.usuarios.manager.transaction(async (em) => {
      const nuevo = await em.save(Usuario, em.create(Usuario, datos));
      if (tipoUsu === TipoUsuario.RECOLECTOR) await em.insert(Recolector, { idUs: nuevo.idUs, idEstado: dto.idEstado, zonaTrabajo: zona });
      if (tipoUsu === TipoUsuario.INVESTIGADOR) await em.insert(Investigador, { idUs: nuevo.idUs, institucion });
      return nuevo;
    });
    return this.emitir(u);
  }

  async iniciarSesion(dto: LoginDto) {
    const u = await this.usuarios.createQueryBuilder('u').addSelect('u.contrasenia')
      .where('u.email = :email', { email: dto.email.toLowerCase() }).getOne();
    if (!u || !(await bcrypt.compare(dto.contrasenia, u.contrasenia)))
      throw new UnauthorizedException('El correo o la contraseña no coinciden.');
    return this.emitir(u, dto.recordar);
  }

  async renovar(idUs: number) {
    const u = await this.usuarios.findOneBy({ idUs });
    if (!u) throw new UnauthorizedException('Tu cuenta ya no existe. Inicia sesión de nuevo.');
    return this.emitir(u, true);
  }

  /** Datos propios del rol: zona del recolector o institución del investigador (null si no aplica). */
  async datosRol(idUs: number) {
    const em = this.usuarios.manager;
    const [rec, inv] = await Promise.all([
      em.findOne(Recolector, { where: { idUs }, relations: { estado: true } }),
      em.findOneBy(Investigador, { idUs }),
    ]);
    return {
      recolector: rec ? { idEstado: rec.idEstado, nomEstado: rec.estado?.nomEstado, zonaTrabajo: rec.zonaTrabajo } : null,
      investigador: inv ? { institucion: inv.institucion } : null,
    };
  }

  async perfil(idUs: number) {
    const u = await this.usuarios.findOneByOrFail({ idUs });
    return { ...u, ...(await this.datosRol(idUs)) };
  }

  /** Guarda (o actualiza) los datos del subtipo cuando la cuenta tiene ese rol. */
  async guardarDatosRol(idUs: number, tipo: TipoUsuario, dto: { idEstado?: number; zonaTrabajo?: string; institucion?: string }) {
    const { zona, institucion } = this.datosDeRol(dto, tipo);
    const em = this.usuarios.manager;
    if (tipo === TipoUsuario.RECOLECTOR) await em.save(Recolector, { idUs, idEstado: dto.idEstado, zonaTrabajo: zona });
    if (tipo === TipoUsuario.INVESTIGADOR) await em.save(Investigador, { idUs, institucion });
  }
}
