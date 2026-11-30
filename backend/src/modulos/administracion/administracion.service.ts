import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource } from 'typeorm';
import { SesionUsuario } from '../../common/seguridad';
import {
  AlertaIngrediente, Investigador, Receta, Recolector, RegistroTemporada, TipoUsuario, UbicacionRestringida, Usuario,
} from '../../database/entidades';
import { AuthService } from '../auth/auth.service';
import { CambioRolDto } from './administracion.dto';

const POR_PAGINA = 20;

/** Usuarios y roles (CU16) y ubicaciones restringidas (CU15). Las alertas (CU14) viven en su módulo. */
@Injectable()
export class AdministracionService {
  constructor(@InjectDataSource() private ds: DataSource, private auth: AuthService) {}

  /** Números de la portada del panel. */
  async resumen() {
    const em = this.ds.manager;
    const [roles, recetasPendientes, registrosPendientes, alertasActivas, restringidas] = await Promise.all([
      em.createQueryBuilder(Usuario, 'u').select('u.tipoUsu', 'tipoUsu').addSelect('COUNT(*)', 'total').groupBy('u.tipoUsu').getRawMany(),
      em.countBy(Receta, { estadoValidacion: 'pendiente' }),
      em.countBy(RegistroTemporada, { estadoValidacion: 'pendiente' }),
      em.countBy(AlertaIngrediente, { activa: true }),
      em.count(UbicacionRestringida),
    ]);
    return {
      usuariosPorRol: Object.fromEntries(roles.map((r) => [Number(r.tipoUsu), Number(r.total)])),
      recetasPendientes, registrosPendientes, alertasActivas, ubicacionesRestringidas: restringidas,
    };
  }

  async usuarios(q?: string, rol?: string, pagina = 1) {
    const qb = this.ds.manager.createQueryBuilder(Usuario, 'u')
      .leftJoinAndMapOne('u.recolector', Recolector, 'rc', 'rc.idUs = u.idUs')
      .leftJoinAndSelect('rc.estado', 'e')
      .leftJoinAndMapOne('u.investigador', Investigador, 'iv', 'iv.idUs = u.idUs')
      .loadRelationCountAndMap('u.totalRecetas', 'u.recetas');
    const texto = q?.trim().toLowerCase();
    if (texto) {
      qb.andWhere(new Brackets((w) => {
        w.where('LOWER(u.nombre) LIKE :t').orWhere('LOWER(u.apPat) LIKE :t').orWhere('LOWER(u.apMat) LIKE :t')
          .orWhere('LOWER(u.email) LIKE :t').orWhere('LOWER(u.usuario) LIKE :t');
      }), { t: `%${texto}%` });
    }
    if (Number(rol)) qb.andWhere('u.tipoUsu = :rol', { rol: Number(rol) });
    const pag = Math.max(1, Number(pagina) || 1);
    qb.orderBy('u.nombre', 'ASC').addOrderBy('u.apPat', 'ASC').skip((pag - 1) * POR_PAGINA).take(POR_PAGINA);
    const [filas, total] = await qb.getManyAndCount();
    type Fila = Usuario & { recolector?: Recolector; investigador?: Investigador; totalRecetas?: number };
    return {
      total, pagina: pag, paginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
      items: (filas as Fila[]).map((u) => ({
        idUs: u.idUs, nombre: [u.nombre, u.apPat, u.apMat].filter(Boolean).join(' '), usuario: u.usuario, email: u.email,
        tipoUsu: u.tipoUsu, totalRecetas: u.totalRecetas ?? 0,
        zonaTrabajo: u.recolector ? `${u.recolector.zonaTrabajo}, ${u.recolector.estado?.nomEstado ?? ''}` : null,
        institucion: u.investigador?.institucion ?? null,
      })),
    };
  }

  async cambiarRol(id: number, dto: CambioRolDto, s: SesionUsuario) {
    if (id === s.idUs) throw new ForbiddenException('No puedes cambiar tu propio rol. Pídeselo a otra cuenta de administración.');
    const u = await this.ds.manager.findOneBy(Usuario, { idUs: id });
    if (!u) throw new NotFoundException('No encontramos esa cuenta.');
    const tipo = dto.tipoUsu as TipoUsuario;
    // Recolector e investigador necesitan los datos de su subtipo; si ya los tenían, se conservan.
    if (tipo === TipoUsuario.RECOLECTOR) {
      const tiene = await this.ds.manager.existsBy(Recolector, { idUs: id });
      if (dto.idEstado || dto.zonaTrabajo) await this.auth.guardarDatosRol(id, tipo, dto);
      else if (!tiene) throw new BadRequestException('Para hacerla recolectora, elige el estado y escribe su zona de trabajo.');
    }
    if (tipo === TipoUsuario.INVESTIGADOR) {
      const tiene = await this.ds.manager.existsBy(Investigador, { idUs: id });
      if (dto.institucion) await this.auth.guardarDatosRol(id, tipo, dto);
      else if (!tiene) throw new BadRequestException('Para hacerla investigadora, escribe su institución.');
    }
    await this.ds.manager.update(Usuario, { idUs: id }, { tipoUsu: tipo });
    return { idUs: id, tipoUsu: tipo };
  }

  /** Recetas con punto exacto en el mapa, para decidir cuáles ocultar (CU15, RF12). */
  async ubicaciones(q?: string, soloRestringidas = false) {
    const qb = this.ds.manager.createQueryBuilder(Receta, 'r')
      .innerJoinAndSelect('r.municipio', 'm').innerJoinAndSelect('m.estado', 'e')
      .leftJoinAndSelect('r.usuario', 'u')
      .leftJoinAndSelect('r.restriccion', 'ur').leftJoinAndSelect('ur.usuario', 'ua')
      .where('r.latitud IS NOT NULL');
    if (soloRestringidas) qb.andWhere('ur.idReceta IS NOT NULL');
    const texto = q?.trim().toLowerCase();
    if (texto) {
      qb.andWhere(new Brackets((w) => {
        w.where('LOWER(r.nombreReceta) LIKE :t').orWhere('LOWER(m.nomMunicipio) LIKE :t')
          .orWhere('LOWER(e.nomEstado) LIKE :t').orWhere('LOWER(r.localidad) LIKE :t');
      }), { t: `%${texto}%` });
    }
    const filas = await qb.orderBy('ur.fecha', 'DESC').addOrderBy('r.nombreReceta', 'ASC').take(60).getMany();
    return filas.map((r) => ({
      idReceta: r.idReceta, nombreReceta: r.nombreReceta, estadoValidacion: r.estadoValidacion,
      lugar: [r.localidad, r.municipio?.nomMunicipio, r.municipio?.estado?.nomEstado].filter(Boolean).join(', '),
      latitud: Number(r.latitud), longitud: Number(r.longitud),
      autor: r.usuario ? `${r.usuario.nombre} ${r.usuario.apPat}` : null,
      restriccion: r.restriccion ? {
        motivo: r.restriccion.motivo, fecha: r.restriccion.fecha,
        por: r.restriccion.usuario ? `${r.restriccion.usuario.nombre} ${r.restriccion.usuario.apPat}` : null,
      } : null,
    }));
  }

  async restringir(idReceta: number, motivo: string, s: SesionUsuario) {
    if (!(await this.ds.manager.existsBy(Receta, { idReceta }))) throw new NotFoundException('No encontramos esa receta.');
    await this.ds.manager.save(UbicacionRestringida, { idReceta, motivo: motivo.trim(), idUs: s.idUs, fecha: new Date() });
    return { idReceta, restringida: true };
  }

  async liberar(idReceta: number) {
    await this.ds.manager.delete(UbicacionRestringida, { idReceta });
    return { idReceta, restringida: false };
  }
}
