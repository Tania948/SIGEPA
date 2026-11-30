import { Controller, Get, Header } from '@nestjs/common';
import { RecetaPublica } from '../recetas/receta.formato';
import { RecetasService } from '../recetas/recetas.service';
import { RegistrosService } from '../temporadas/registros.service';

/** Autoría para los datos abiertos: en un registro asistido, el saber es del portador, no de quien lo capturó. */
const autoria = (r: RecetaPublica) => (r.registroAsistido
  ? `${r.registroAsistido.nombrePortador} (${r.registroAsistido.comunidad}); registro asistido por ${r.autor.nombre}`
  : r.autor.nombre);

/**
 * Datos abiertos: las recetas validadas como GeoJSON y CSV para investigación, docencia o mapas propios.
 * Solo incluye datos públicos (sin correos) y conserva la autoría y la licencia que eligió cada portador.
 */
@Controller('api/datos-abiertos')
export class DatosAbiertosController {
  constructor(private recetas: RecetasService, private registros: RegistrosService) {}

  @Get('recetas.geojson') @Header('Content-Type', 'application/geo+json; charset=utf-8')
  async geojson() {
    const recetas = await this.recetas.validadas();
    return {
      type: 'FeatureCollection',
      metadata: {
        fuente: 'SIGEPA — Patrimonio gastronómico mexicano', generado: new Date().toISOString(),
        nota: 'Cada receta conserva la licencia que eligió su portador o portadora (campo licencia).',
      },
      features: recetas.filter((r) => r.latitud != null && r.longitud != null).map((r) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [Number(r.longitud), Number(r.latitud)] },
        properties: {
          idReceta: r.idReceta, nombre: r.nombreReceta, nombreLengua: r.nombreLengua, lengua: r.lengua,
          estado: r.estado.nomEstado, municipio: r.municipio, claveMunicipio: r.cveMun, localidad: r.localidad,
          region: r.region, tipoPlatillo: r.tipoPlatillo, autor: autoria(r), licencia: r.licenciaTexto,
          ingredientes: r.ingredientes.map((i) => i.nombre),
        },
      })),
    };
  }

  @Get('recetas.csv') @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="sigepa-recetas.csv"')
  async csv() {
    const recetas = await this.recetas.validadas();
    const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const encabezado = ['idReceta', 'nombre', 'estado', 'municipio', 'claveMunicipio', 'localidad', 'latitud', 'longitud',
      'tipoPlatillo', 'porciones', 'tiempoTotal', 'autor', 'licencia', 'ingredientes'];
    const filas = recetas.map((r) => [r.idReceta, r.nombreReceta, r.estado.nomEstado, r.municipio, r.cveMun, r.localidad,
      r.latitud, r.longitud, r.tipoPlatillo, r.porciones, r.tiempoTotal, autoria(r), r.licenciaTexto,
      r.ingredientes.map((i) => i.nombre).join('; ')].map(celda).join(','));
    return '﻿' + [encabezado.join(','), ...filas].join('\r\n');
  }

  /** Registros de temporada validados (ingrediente, estado, meses, fuente y fecha de verificación: RF15). */
  @Get('temporadas.csv') @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="sigepa-temporadas.csv"')
  async temporadas() {
    const registros = await this.registros.validados();
    const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const encabezado = ['idRegistro', 'ingrediente', 'estado', 'obtencion', 'temporada', 'mesInicio', 'mesFin', 'donde',
      'cuidado', 'fuente', 'fechaVerificacion', 'responsable'];
    const filas = registros.map((r) => [r.idRegistro, r.ingrediente, r.nomEstado, r.tipoTexto, r.temporada, r.mesInicio, r.mesFin,
      r.donde, r.cuidado, r.fuente, r.fechaVerificacion, r.autor?.nombre].map(celda).join(','));
    return '\ufeff' + [encabezado.join(','), ...filas].join('\r\n');
  }
}
