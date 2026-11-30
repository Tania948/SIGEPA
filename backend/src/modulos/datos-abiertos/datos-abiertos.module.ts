import { Module } from '@nestjs/common';
import { RecetasModule } from '../recetas/recetas.module';
import { TemporadasModule } from '../temporadas/temporadas.module';
import { DatosAbiertosController } from './datos-abiertos.controller';

@Module({ imports: [RecetasModule, TemporadasModule], controllers: [DatosAbiertosController] })
export class DatosAbiertosModule {}
