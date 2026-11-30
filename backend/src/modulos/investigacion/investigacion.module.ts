import { Module } from '@nestjs/common';
import { InvestigacionController } from './investigacion.controller';

/** Panel de investigación (cuentas de investigación y equipo). */
@Module({ controllers: [InvestigacionController] })
export class InvestigacionModule {}
