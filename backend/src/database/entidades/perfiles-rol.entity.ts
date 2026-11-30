import { Column, Entity, JoinColumn, ManyToOne, OneToOne, PrimaryColumn } from 'typeorm';
import { Estado } from './estado.entity';
import { Usuario } from './usuario.entity';

/** Subtipo recolector (1:1 con usuario): estado y zona donde recolecta o produce. */
@Entity('recolector')
export class Recolector {
  @PrimaryColumn() idUs: number;
  @Column({ type: 'tinyint' }) idEstado: number;
  @Column({ length: 80 }) zonaTrabajo: string;
  @OneToOne(() => Usuario, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'idUs' }) usuario: Usuario;
  @ManyToOne(() => Estado) @JoinColumn({ name: 'idEstado' }) estado: Estado;
}

/** Subtipo investigador (1:1 con usuario): institución. */
@Entity('investigador')
export class Investigador {
  @PrimaryColumn() idUs: number;
  @Column({ length: 80 }) institucion: string;
  @OneToOne(() => Usuario, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'idUs' }) usuario: Usuario;
}
