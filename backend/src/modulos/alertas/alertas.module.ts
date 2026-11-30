import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertaIngrediente } from '../../database/entidades';
import { AlertasController } from './alertas.controller';
import { AlertasService } from './alertas.service';

/** Alertas de veda y riesgo de ingredientes (CU14, RF10, RF11). */
@Module({
  imports: [TypeOrmModule.forFeature([AlertaIngrediente])],
  controllers: [AlertasController],
  providers: [AlertasService],
  exports: [AlertasService],
})
export class AlertasModule {}
