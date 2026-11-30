import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { ModeradorGuard, RecolectorGuard, SesionGuard, SesionUsuario, UsuarioActual } from '../../common/seguridad';
import { RegistroTemporadaDto, ValidacionRegistroDto } from './registro.dto';
import { RegistrosService } from './registros.service';

/** Registros de temporada: los crea el recolector (CU08) y los valida el moderador (CU13). */
@Controller('api/temporadas/registros')
export class RegistrosController {
  constructor(private svc: RegistrosService) {}

  @Get('ingredientes') ingredientes() { return this.svc.nombresIngredientes(); }

  @Get('mios') @UseGuards(RecolectorGuard)
  mios(@UsuarioActual() s: SesionUsuario) { return this.svc.mios(s.idUs); }

  @Get('pendientes') @UseGuards(ModeradorGuard) pendientes() { return this.svc.pendientes(); }

  @Post() @UseGuards(RecolectorGuard)
  crear(@Body() dto: RegistroTemporadaDto, @UsuarioActual() s: SesionUsuario) { return this.svc.crear(dto, s); }

  @Put(':id') @UseGuards(RecolectorGuard)
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: RegistroTemporadaDto, @UsuarioActual() s: SesionUsuario) {
    return this.svc.actualizar(id, dto, s);
  }

  @Delete(':id') @UseGuards(SesionGuard)
  eliminar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() s: SesionUsuario) { return this.svc.eliminar(id, s); }

  @Patch(':id/validacion') @UseGuards(ModeradorGuard)
  validar(@Param('id', ParseIntPipe) id: number, @Body() dto: ValidacionRegistroDto) { return this.svc.validar(id, dto.estadoValidacion); }
}
