import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Estado, RegistroTemporada } from '../../database/entidades';
import { AlertasModule } from '../alertas/alertas.module';
import { RecetasModule } from '../recetas/recetas.module';
import { RegistrosController } from './registros.controller';
import { RegistrosService } from './registros.service';
import { TemporadasController } from './temporadas.controller';

/** Calendario de temporada y registros de los recolectores (CU04, CU08). */
@Module({
  imports: [TypeOrmModule.forFeature([Estado, RegistroTemporada]), RecetasModule, AlertasModule],
  controllers: [RegistrosController, TemporadasController],
  providers: [RegistrosService],
  exports: [RegistrosService],
})
export class TemporadasModule {}
