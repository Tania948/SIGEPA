import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SesionUsuario } from '../../common/seguridad';
import { AlertaIngrediente } from '../../database/entidades';
import { enRangoMeses, mesActual, textoRangoMeses } from '../../dominio/ingredientes/temporada';
import { ingredienteDeCatalogo } from '../temporadas/registros.service';
import { AlertaDto, NIVELES } from './alerta.dto';

const limpiar = (v?: string | null) => v?.trim().replace(/\s+/g, ' ') || null;

/** Alerta → JSON. vedaActiva indica si el mes dado cae dentro de la veda. */
export function serializarAlerta(a: AlertaIngrediente, mes = mesActual()) {
  const conVeda = a.mesInicioVeda != null && a.mesFinVeda != null;
  return {
    idAlerta: a.idAlerta,
    ingrediente: a.ingrediente?.nomIngrediente ?? '',
    idIngrediente: a.idIngrediente,
    idEstado: a.idEstado,
    nomEstado: a.estado?.nomEstado ?? null,
    nivelRiesgo: a.nivelRiesgo,
    nivelTexto: NIVELES[a.nivelRiesgo] ?? a.nivelRiesgo,
    mesInicioVeda: a.mesInicioVeda,
    mesFinVeda: a.mesFinVeda,
    vedaTexto: conVeda ? textoRangoMeses(a.mesInicioVeda!, a.mesFinVeda!) : null,
    vedaActiva: conVeda && enRangoMeses(a.mesInicioVeda!, a.mesFinVeda!, mes),
    motivo: a.motivo,
    fuente: a.fuente,
    fechaVerificacion: a.fechaVerificacion,
    activa: a.activa,
    responsable: a.usuario ? `${a.usuario.nombre} ${a.usuario.apPat}` : null,
  };
}
export type AlertaPublica = ReturnType<typeof serializarAlerta>;

/** Alertas de veda y riesgo que administra el administrador (CU14). */
@Injectable()
export class AlertasService {
  constructor(@InjectRepository(AlertaIngrediente) private alertas: Repository<AlertaIngrediente>) {}

  private consulta() {
    return this.alertas.createQueryBuilder('a')
      .innerJoinAndSelect('a.ingrediente', 'i')
      .leftJoinAndSelect('a.estado', 'e')
      .leftJoinAndSelect('a.usuario', 'u')
      .orderBy("FIELD(a.nivelRiesgo, 'alto', 'medio', 'bajo')").addOrderBy('i.nomIngrediente');
  }

  /** Alertas activas (públicas), con la veda evaluada para el mes dado. */
  async activas(mes = mesActual()) {
    return (await this.consulta().where('a.activa = TRUE').getMany()).map((a) => serializarAlerta(a, mes));
  }

  async todas() {
    return (await this.consulta().getMany()).map((a) => serializarAlerta(a));
  }

  private async guardar(dto: AlertaDto, a: AlertaIngrediente, s: SesionUsuario) {
    const inicio = dto.mesInicioVeda ?? null;
    const fin = dto.mesFinVeda ?? null;
    if ((inicio === null) !== (fin === null)) throw new BadRequestException('Elige el mes de inicio y el de fin de la veda, o ninguno.');
    return this.alertas.manager.transaction(async (em) => {
      const ing = await ingredienteDeCatalogo(em, dto.ingrediente);
      Object.assign(a, {
        idIngrediente: ing.idIngrediente, idEstado: dto.idEstado ?? null, nivelRiesgo: dto.nivelRiesgo,
        mesInicioVeda: inicio, mesFinVeda: fin, motivo: limpiar(dto.motivo), fuente: limpiar(dto.fuente),
        fechaVerificacion: dto.fechaVerificacion, activa: dto.activa ?? true, idUs: s.idUs,
      });
      return (await em.save(AlertaIngrediente, a)).idAlerta;
    });
  }

  private async una(id: number) {
    const a = await this.consulta().where('a.idAlerta = :id', { id }).getOne();
    if (!a) throw new NotFoundException('No encontramos esa alerta.');
    return serializarAlerta(a);
  }

  async crear(dto: AlertaDto, s: SesionUsuario) {
    return this.una(await this.guardar(dto, this.alertas.create(), s));
  }

  async actualizar(id: number, dto: AlertaDto, s: SesionUsuario) {
    const a = await this.alertas.findOneBy({ idAlerta: id });
    if (!a) throw new NotFoundException('No encontramos esa alerta.');
    return this.una(await this.guardar(dto, a, s));
  }

  async eliminar(id: number) {
    const r = await this.alertas.delete({ idAlerta: id });
    if (!r.affected) throw new NotFoundException('No encontramos esa alerta.');
    return { eliminada: true };
  }
}
