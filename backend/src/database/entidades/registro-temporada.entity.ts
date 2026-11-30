import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Estado } from './estado.entity';
import { Ingrediente } from './ingrediente.entity';
import { EstadoValidacion, TipoObtencion } from './tipos';
import { Usuario } from './usuario.entity';

/** Ingrediente y temporada que registra un recolector (CU08). Pasa por moderación antes de publicarse. */
@Entity('registro_temporada')
export class RegistroTemporada {
  @PrimaryGeneratedColumn() idRegistro: number;
  @Column() idUs: number;
  @Column() idIngrediente: number;
  @Column({ type: 'tinyint' }) idEstado: number;
  @Column({ length: 12 }) tipoObtencion: TipoObtencion;
  @Column({ type: 'tinyint' }) mesInicio: number;
  @Column({ type: 'tinyint' }) mesFin: number;
  @Column({ length: 300 }) donde: string;
  @Column({ type: 'varchar', length: 300, nullable: true }) cuidado: string | null;
  @Column({ length: 120 }) fuente: string;
  @Column({ type: 'date' }) fechaVerificacion: string;
  @CreateDateColumn({ type: 'datetime' }) fechaRegistro: Date;
  @Column({ length: 20, default: 'pendiente' }) estadoValidacion: EstadoValidacion;
  @ManyToOne(() => Usuario) @JoinColumn({ name: 'idUs' }) usuario: Usuario;
  @ManyToOne(() => Ingrediente) @JoinColumn({ name: 'idIngrediente' }) ingrediente: Ingrediente;
  @ManyToOne(() => Estado) @JoinColumn({ name: 'idEstado' }) estado: Estado;
}
