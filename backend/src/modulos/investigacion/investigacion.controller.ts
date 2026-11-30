import { Controller, Get, UseGuards } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { InvestigadorGuard, SesionUsuario, UsuarioActual } from '../../common/seguridad';

const n = (v: unknown) => Number(v ?? 0);

/**
 * Panel de investigación: cifras del acervo para documentar saberes (CU03, CU04).
 * Solo lee datos públicos (recetas validadas, registros validados, alertas activas).
 */
@Controller('api/investigacion') @UseGuards(InvestigadorGuard)
export class InvestigacionController {
  constructor(@InjectDataSource() private ds: DataSource) {}

  @Get('resumen')
  async resumen(@UsuarioActual() s: SesionUsuario) {
    const q = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => this.ds.query(sql, p) as Promise<T[]>;
    const V = "r.estadoValidacion = 'validada'";
    const [totales, porEstado, porTipo, porLengua, ingredientes, temporadas, mios] = await Promise.all([
      q(`SELECT
           (SELECT COUNT(*) FROM receta r WHERE ${V}) AS recetas,
           (SELECT COUNT(DISTINCT m.idEstado) FROM receta r JOIN municipio m ON m.cveMun = r.cveMun WHERE ${V}) AS estados,
           (SELECT COUNT(DISTINCT r.cveMun) FROM receta r WHERE ${V}) AS municipios,
           (SELECT COUNT(*) FROM receta r WHERE ${V} AND r.idLengua IS NOT NULL) AS conLengua,
           (SELECT COUNT(*) FROM registro_asistido ra JOIN receta r ON r.idReceta = ra.idReceta WHERE ${V}) AS asistidas,
           (SELECT COUNT(*) FROM registro_temporada WHERE estadoValidacion = 'validada') AS registrosTemporada,
           (SELECT COUNT(*) FROM alerta_ingrediente WHERE activa = TRUE) AS alertas`),
      q('SELECT idEstado, nomEstado, totalRecetas FROM v_recetas_por_estado ORDER BY totalRecetas DESC, nomEstado'),
      q(`SELECT COALESCE(r.tipoPlatillo, 'Sin tipo') AS tipo, COUNT(*) AS total FROM receta r WHERE ${V} GROUP BY tipo ORDER BY total DESC`),
      q(`SELECT l.nomLengua AS lengua, COUNT(*) AS total FROM receta r JOIN lengua l ON l.idLengua = r.idLengua WHERE ${V}
         GROUP BY l.nomLengua ORDER BY total DESC`),
      q(`SELECT i.nomIngrediente AS ingrediente, COUNT(*) AS total FROM receta_ingrediente ri
         JOIN ingrediente i ON i.idIngrediente = ri.idIngrediente JOIN receta r ON r.idReceta = ri.idReceta
         WHERE ${V} GROUP BY i.nomIngrediente ORDER BY total DESC, i.nomIngrediente LIMIT 15`),
      q(`SELECT tipoObtencion AS tipo, COUNT(*) AS total FROM registro_temporada WHERE estadoValidacion = 'validada'
         GROUP BY tipoObtencion ORDER BY total DESC`),
      q(`SELECT COUNT(*) AS total, SUM(r.estadoValidacion = 'validada') AS validadas, SUM(r.estadoValidacion = 'pendiente') AS pendientes
         FROM registro_asistido ra JOIN receta r ON r.idReceta = ra.idReceta WHERE r.idUsuario = ?`, [s.idUs]),
    ]);
    const t = totales[0] ?? {};
    return {
      totales: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, n(v)])),
      porEstado: porEstado.map((e) => ({ idEstado: n(e.idEstado), nomEstado: e.nomEstado, total: n(e.totalRecetas) })),
      porTipo: porTipo.map((x) => ({ tipo: x.tipo, total: n(x.total) })),
      porLengua: porLengua.map((x) => ({ lengua: x.lengua, total: n(x.total) })),
      ingredientes: ingredientes.map((x) => ({ ingrediente: x.ingrediente, total: n(x.total) })),
      temporadas: temporadas.map((x) => ({ tipo: x.tipo, total: n(x.total) })),
      misAsistidos: { total: n(mios[0]?.total), validadas: n(mios[0]?.validadas), pendientes: n(mios[0]?.pendientes) },
    };
  }
}
