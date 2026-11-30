import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Estado } from './estado.entity';
import { Ingrediente } from './ingrediente.entity';
import { NivelRiesgo } from './tipos';
import { Usuario } from './usuario.entity';

/** Veda o nivel de riesgo de un ingrediente (CU14). idEstado null = todo el país. */
@Entity('alerta_ingrediente')
export class AlertaIngrediente {
  @PrimaryGeneratedColumn() idAlerta: number;
  @Column() idIngrediente: number;
  @Column({ type: 'tinyint', nullable: true }) idEstado: number | null;
  @Column({ length: 5 }) nivelRiesgo: NivelRiesgo;
  @Column({ type: 'tinyint', nullable: true }) mesInicioVeda: number | null;
  @Column({ type: 'tinyint', nullable: true }) mesFinVeda: number | null;
  @Column({ length: 300 }) motivo: string;
  @Column({ length: 120 }) fuente: string;
  @Column({ type: 'date' }) fechaVerificacion: string;
  @Column({ type: 'boolean', default: true }) activa: boolean;
  @Column() idUs: number;
  @CreateDateColumn({ type: 'datetime' }) fechaRegistro: Date;
  @ManyToOne(() => Ingrediente) @JoinColumn({ name: 'idIngrediente' }) ingrediente: Ingrediente;
  @ManyToOne(() => Estado) @JoinColumn({ name: 'idEstado' }) estado: Estado | null;
  @ManyToOne(() => Usuario) @JoinColumn({ name: 'idUs' }) usuario: Usuario;
}
