import { Controller, Get, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Estado } from '../../database/entidades';
import { INGREDIENTES, identificar, sinAcentos } from '../../dominio/ingredientes/catalogo';
import { MESES, enRangoMeses, enTemporada, mesActual } from '../../dominio/ingredientes/temporada';
import { AlertaPublica } from '../alertas/alertas.service';
import { AlertasService } from '../alertas/alertas.service';
import { RecetaPublica } from '../recetas/receta.formato';
import { RecetasService } from '../recetas/recetas.service';
import { RegistrosService } from './registros.service';

const TIPOS = { recoleccion: 'Recolección', cultivo: 'Cultivo', pesca: 'Pesca', crianza: 'Crianza', elaborado: 'Elaborado' };

/** ¿La receta usa este ingrediente? Por id del catálogo (con su familia) o, si no está en el catálogo, por nombre. */
function usa(r: RecetaPublica, idCatalogo: string | null, nombre: string) {
  const n = sinAcentos(nombre);
  return r.ingredientes.some((x) => {
    if (idCatalogo) {
      const y = identificar(x.nombre);
      return Boolean(y && (y.id === idCatalogo || y.familia === idCatalogo));
    }
    return sinAcentos(x.nombre).includes(n);
  });
}

/**
 * Calendario de temporada: qué ingredientes se recolectan, cosechan o pescan en un mes, en qué estados
 * y qué recetas de SIGEPA los usan. Junta el catálogo fijo del sistema con los registros validados de
 * los recolectores (CU08) y marca las alertas de veda y riesgo que publica el administrador (CU14).
 */
@Controller('api/temporadas')
export class TemporadasController {
  constructor(
    private recetas: RecetasService,
    private registros: RegistrosService,
    private alertasSvc: AlertasService,
    @InjectRepository(Estado) private estados: Repository<Estado>,
  ) {}

  @Get()
  async calendario(@Query('mes') mesTxt?: string, @Query('estado') estadoTxt?: string) {
    const mes = mesTxt !== undefined && Number(mesTxt) >= 0 && Number(mesTxt) <= 11 ? Number(mesTxt) : mesActual();
    const idEstado = Number(estadoTxt) || null;
    const [recetas, estados, registros, todas] = await Promise.all([
      this.recetas.validadas(), this.estados.find(), this.registros.validados(), this.alertasSvc.activas(mes),
    ]);
    const nombre = (id: number) => estados.find((e) => e.idEstado === id)?.nomEstado ?? String(id);
    // Alertas que aplican en el estado elegido (las nacionales aplican en todos).
    const alertas = todas.filter((a) => !idEstado || !a.idEstado || a.idEstado === idEstado);
    const alertasDe = (idCatalogo: string | null, idIngrediente: number | null, estadosItem: number[]) => alertas.filter((a) =>
      (a.idIngrediente === idIngrediente || (idCatalogo && identificar(a.ingrediente)?.id === idCatalogo))
      && (!a.idEstado || estadosItem.includes(a.idEstado)));
    const recetasQueUsan = (idCatalogo: string | null, nom: string) => recetas.filter((r) => usa(r, idCatalogo, nom)).slice(0, 6)
      .map((r) => ({ idReceta: r.idReceta, nombreReceta: r.nombreReceta, estado: r.estado.nomEstado }));
    const resumenAlerta = (a: AlertaPublica) => ({
      idAlerta: a.idAlerta, nivelRiesgo: a.nivelRiesgo, nivelTexto: a.nivelTexto, vedaTexto: a.vedaTexto,
      vedaActiva: a.vedaActiva, motivo: a.motivo, fuente: a.fuente, nomEstado: a.nomEstado,
    });

    const delCatalogo = INGREDIENTES
      .filter((i) => i.origen && enTemporada(i.origen.temporada, mes) && (!idEstado || i.origen.estados.includes(idEstado)))
      .map((i) => ({
        id: i.id, nombre: i.nombre, tipo: TIPOS[i.origen!.tipo], temporada: i.origen!.temporada ?? 'Todo el año',
        todoElAnio: /todo el a/i.test(i.origen!.temporada ?? ''),
        donde: i.origen!.donde, cuidado: i.origen!.cuidado ?? null,
        estados: i.origen!.estados.map((id) => ({ idEstado: id, nomEstado: nombre(id) })),
        recetas: recetasQueUsan(i.id, i.nombre),
        registro: null as null | { autor: string | null; zonaTrabajo: string | null; fuente: string; fechaVerificacion: string },
        alertas: alertasDe(i.id, null, i.origen!.estados).map(resumenAlerta),
      }));

    // Registros de los recolectores, ya validados por el moderador.
    const deComunidad = registros
      .filter((r) => enRangoMeses(r.mesInicio, r.mesFin, mes) && (!idEstado || r.idEstado === idEstado))
      .map((r) => {
        const cat = identificar(r.ingrediente);
        const nom = r.ingrediente.charAt(0).toUpperCase() + r.ingrediente.slice(1);
        return {
          id: `registro-${r.idRegistro}`, idCatalogo: cat?.id ?? null, nombre: nom, tipo: r.tipoTexto, temporada: r.temporada,
          todoElAnio: r.temporada === 'Todo el año', donde: r.donde, cuidado: r.cuidado,
          estados: [{ idEstado: r.idEstado, nomEstado: r.nomEstado ?? nombre(r.idEstado) }],
          recetas: recetasQueUsan(cat?.id ?? null, r.ingrediente),
          registro: { autor: r.autor?.nombre ?? null, zonaTrabajo: r.autor?.zonaTrabajo ?? null, fuente: r.fuente, fechaVerificacion: r.fechaVerificacion },
          alertas: alertasDe(cat?.id ?? null, r.idIngrediente, [r.idEstado]).map(resumenAlerta),
        };
      });

    // Si el registro es de un ingrediente que el catálogo ya muestra en ese estado, se une a su tarjeta
    // (con el crédito del recolector) en lugar de repetir el ingrediente.
    const nuevos = deComunidad.filter((r) => {
      const item = r.idCatalogo ? delCatalogo.find((i) => i.id === r.idCatalogo) : undefined;
      if (!item || !item.estados.some((e) => e.idEstado === r.estados[0].idEstado)) return true;
      item.registro ??= r.registro;
      for (const al of r.alertas) if (!item.alertas.some((x) => x.idAlerta === al.idAlerta)) item.alertas.push(al);
      if (idEstado) { item.donde = r.donde; item.cuidado = r.cuidado ?? item.cuidado; item.tipo = r.tipo; item.temporada = r.temporada; }
      return false;
    });
    const ingredientes = [...nuevos.map(({ idCatalogo, ...r }) => r), ...delCatalogo]
      // Primero lo que es propio de este mes (no todo el año) y lo que se recolecta
      .sort((a, b) => Number(a.todoElAnio) - Number(b.todoElAnio) || Number(b.tipo === 'Recolección') - Number(a.tipo === 'Recolección'));
    return {
      mes, nombreMes: MESES[mes], estado: idEstado ? { idEstado, nomEstado: nombre(idEstado) } : null, ingredientes,
      alertas: alertas.map((a) => ({ ...resumenAlerta(a), ingrediente: a.ingrediente })),
    };
  }
}
