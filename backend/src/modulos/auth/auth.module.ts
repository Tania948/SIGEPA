import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Investigador, Recolector, Usuario } from '../../database/entidades';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

/** Registro (usuario, portador, recolector o investigador) e inicio de sesión con JWT. */
@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Recolector, Investigador])],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
