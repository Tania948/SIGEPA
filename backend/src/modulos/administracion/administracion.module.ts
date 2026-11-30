import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdministracionController } from './administracion.controller';
import { AdministracionService } from './administracion.service';

/** Panel del administrador (CU15, CU16). */
@Module({ imports: [AuthModule], controllers: [AdministracionController], providers: [AdministracionService] })
export class AdministracionModule {}
