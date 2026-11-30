import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Put, Query, UseGuards } from '@nestjs/common';
import { AdministradorGuard, SesionUsuario, UsuarioActual } from '../../common/seguridad';
import { CambioRolDto, RestriccionDto } from './administracion.dto';
import { AdministracionService } from './administracion.service';

/** Panel del administrador: usuarios y roles (CU16) y ubicaciones sensibles (CU15). */
@Controller('api/admin') @UseGuards(AdministradorGuard)
export class AdministracionController {
  constructor(private svc: AdministracionService) {}

  @Get('resumen') resumen() { return this.svc.resumen(); }

  @Get('usuarios')
  usuarios(@Query('q') q?: string, @Query('rol') rol?: string, @Query('pagina') pagina?: string) {
    return this.svc.usuarios(q, rol, Number(pagina) || 1);
  }

  @Patch('usuarios/:id/rol')
  cambiarRol(@Param('id', ParseIntPipe) id: number, @Body() dto: CambioRolDto, @UsuarioActual() s: SesionUsuario) {
    return this.svc.cambiarRol(id, dto, s);
  }

  @Get('ubicaciones')
  ubicaciones(@Query('q') q?: string, @Query('restringidas') r?: string) { return this.svc.ubicaciones(q, r === '1'); }

  @Put('ubicaciones/:id')
  restringir(@Param('id', ParseIntPipe) id: number, @Body() dto: RestriccionDto, @UsuarioActual() s: SesionUsuario) {
    return this.svc.restringir(id, dto.motivo, s);
  }

  @Delete('ubicaciones/:id') liberar(@Param('id', ParseIntPipe) id: number) { return this.svc.liberar(id); }
}
