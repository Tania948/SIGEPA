import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AdministradorGuard, SesionUsuario, UsuarioActual } from '../../common/seguridad';
import { AlertaDto } from './alerta.dto';
import { AlertasService } from './alertas.service';

@Controller('api/alertas')
export class AlertasController {
  constructor(private svc: AlertasService) {}

  /** Público: alertas activas; ?mes=0..11 evalúa la veda en ese mes (por defecto, el actual). */
  @Get()
  activas(@Query('mes') mes?: string) {
    const m = Number(mes);
    return this.svc.activas(mes !== undefined && m >= 0 && m <= 11 ? m : undefined);
  }

  @Get('todas') @UseGuards(AdministradorGuard) todas() { return this.svc.todas(); }

  @Post() @UseGuards(AdministradorGuard)
  crear(@Body() dto: AlertaDto, @UsuarioActual() s: SesionUsuario) { return this.svc.crear(dto, s); }

  @Put(':id') @UseGuards(AdministradorGuard)
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: AlertaDto, @UsuarioActual() s: SesionUsuario) {
    return this.svc.actualizar(id, dto, s);
  }

  @Delete(':id') @UseGuards(AdministradorGuard)
  eliminar(@Param('id', ParseIntPipe) id: number) { return this.svc.eliminar(id); }
}
