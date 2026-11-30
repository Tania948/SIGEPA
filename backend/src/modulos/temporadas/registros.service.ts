import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { SesionUsuario } from '../../common/seguridad';
import { Ingrediente, Recolector, RegistroTemporada, esEquipo } from '../../database/entidades';
import { textoRangoMeses } from '../../dominio/ingredientes/temporada';
import { RegistroTemporadaDto, TIPOS_OBTENCION } from './registro.dto';

const limpiar = (v?: string | null) => v?.trim().replace(/\s+/g, ' ') || null;
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());

/** Busca el ingrediente en el catálogo (sin distinguir mayúsculas) y lo crea si no existe. */
export async function ingredienteDeCatalogo(em: EntityManager, nombre: string) {
  const nom = limpiar(nombre)!.toLowerCase();
  const repo = em.getRepository(Ingrediente);
  const existente = await repo.createQueryBuilder('i').where('LOWER(i.nomIngrediente) = :nom', { nom }).getOne();
  if (existente) return existente;
  try {
    return await repo.save(repo.create({ nomIngrediente: nom }));
  } catch {
    return (await repo.findOneBy({ nomIngrediente: nom }))!;
  }
}

/** Registro → JSON para la API (con textos listos para mostrar). */
export function serializarRegistro(r: RegistroTemporada, zona?: { zonaTrabajo: string } | null) {
  return {
    idRegistro: r.idRegistro,
    ingrediente: r.ingrediente?.nomIngrediente ?? '',
    idIngrediente: r.idIngrediente,
    idEstado: r.idEstado,
    nomEstado: r.estado?.nomEstado ?? null,
    tipoObtencion: r.tipoObtencion,
    tipoTexto: TIPOS_OBTENCION[r.tipoObtencion] ?? r.tipoObtencion,
    mesInicio: r.mesInicio,
    mesFin: r.mesFin,
    temporada: textoRangoMeses(r.mesInicio, r.mesFin),
    donde: r.donde,
    cuidado: r.cuidado,
    fuente: r.fuente,
    fechaVerificacion: r.fechaVerificacion,
    fechaRegistro: r.fechaRegistro,
    estadoValidacion: r.estadoValidacion,
    autor: r.usuario ? { idUs: r.usuario.idUs, nombre: `${r.usuario.nombre} ${r.usuario.apPat}`, zonaTrabajo: zona?.zonaTrabajo ?? null } : null,
  };
}
export type RegistroPublico = ReturnType<typeof serializarRegistro>;

/** Registros de temporada de los recolectores (CU08) y su moderación (CU13). */
@Injectable()
export class RegistrosService {
  constructor(@InjectRepository(RegistroTemporada) private registros: Repository<RegistroTemporada>) {}

  private consulta() {
    return this.registros.createQueryBuilder('t')
      .innerJoinAndSelect('t.ingrediente', 'i')
      .innerJoinAndSelect('t.estado', 'e')
      .innerJoinAndSelect('t.usuario', 'u');
  }

  /** Agrega la zona de trabajo de cada recolector (subtipo) a la salida. */
  private async conZona(filas: RegistroTemporada[]) {
    const ids = [...new Set(filas.map((f) => f.idUs))];
    const zonas = ids.length ? await this.registros.manager.find(Recolector, { where: { idUs: In(ids) } }) : [];
    return filas.map((f) => serializarRegistro(f, zonas.find((z) => z.idUs === f.idUs)));
  }

  async validados() {
    return this.conZona(await this.consulta().where("t.estadoValidacion = 'validada'").orderBy('i.nomIngrediente').getMany());
  }

  async pendientes() {
    return this.conZona(await this.consulta().where("t.estadoValidacion = 'pendiente'").orderBy('t.fechaRegistro', 'ASC').getMany());
  }

  async mios(idUs: number) {
    return this.conZona(await this.consulta().where('t.idUs = :idUs', { idUs }).orderBy('t.fechaRegistro', 'DESC').getMany());
  }

  private async guardar(dto: RegistroTemporadaDto, r: RegistroTemporada) {
    if (dto.fechaVerificacion > hoy()) throw new BadRequestException('La fecha de verificación no puede ser futura.');
    return this.registros.manager.transaction(async (em) => {
      const ing = await ingredienteDeCatalogo(em, dto.ingrediente);
      Object.assign(r, {
        idIngrediente: ing.idIngrediente, idEstado: dto.idEstado, tipoObtencion: dto.tipoObtencion,
        mesInicio: dto.mesInicio, mesFin: dto.mesFin, donde: limpiar(dto.donde), cuidado: limpiar(dto.cuidado),
        fuente: limpiar(dto.fuente), fechaVerificacion: dto.fechaVerificacion,
        // Nuevo o editado: vuelve a revisión del moderador antes de aparecer en el calendario (RF07).
        estadoValidacion: 'pendiente',
      });
      return (await em.save(RegistroTemporada, r)).idRegistro;
    });
  }

  private async uno(id: number) {
    const r = await this.consulta().where('t.idRegistro = :id', { id }).getOne();
    if (!r) throw new NotFoundException('No encontramos ese registro.');
    return r;
  }

  private async propio(id: number, s: SesionUsuario) {
    const r = await this.registros.findOneBy({ idRegistro: id });
    if (!r) throw new NotFoundException('No encontramos ese registro.');
    if (r.idUs !== s.idUs && !esEquipo(s.tipoUsu)) throw new ForbiddenException('Este registro no es tuyo.');
    return r;
  }

  async crear(dto: RegistroTemporadaDto, s: SesionUsuario) {
    const id = await this.guardar(dto, this.registros.create({ idUs: s.idUs }));
    return (await this.conZona([await this.uno(id)]))[0];
  }

  async actualizar(id: number, dto: RegistroTemporadaDto, s: SesionUsuario) {
    await this.guardar(dto, await this.propio(id, s));
    return (await this.conZona([await this.uno(id)]))[0];
  }

  async eliminar(id: number, s: SesionUsuario) {
    await this.registros.delete({ idRegistro: (await this.propio(id, s)).idRegistro });
    return { eliminado: true };
  }

  async validar(id: number, estadoValidacion: 'pendiente' | 'validada' | 'rechazada') {
    const r = await this.registros.findOneBy({ idRegistro: id });
    if (!r) throw new NotFoundException('No encontramos ese registro.');
    await this.registros.update({ idRegistro: id }, { estadoValidacion });
    return { idRegistro: id, estadoValidacion };
  }

  /** Nombres de ingredientes del catálogo (para sugerir mientras se escribe). */
  async nombresIngredientes() {
    const filas = await this.registros.manager.find(Ingrediente, { order: { nomIngrediente: 'ASC' } });
    return filas.map((f) => f.nomIngrediente);
  }
}
