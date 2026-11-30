import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToOne, PrimaryColumn } from 'typeorm';
import { Receta } from './receta.entity';
import { MedioConsentimiento } from './tipos';
import { Usuario } from './usuario.entity';

/**
 * Registro asistido (1:1 con receta): la receta la capturó un investigador (receta.idUsuario)
 * a nombre de un portador o portadora que no usa la plataforma.
 */
@Entity('registro_asistido')
export class RegistroAsistido {
  @PrimaryColumn() idReceta: number;
  @Column({ length: 80 }) nombrePortador: string;
  @Column({ length: 80 }) comunidad: string;
  @Column({ length: 12 }) medioConsentimiento: MedioConsentimiento;
  @Column({ type: 'date' }) fechaConsentimiento: string;
  @OneToOne(() => Receta, (r) => r.registroAsistido, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'idReceta' }) receta: Receta;
}

/** Ubicación restringida (1:1 con receta): la API no publica su punto exacto (CU15, RF12). */
@Entity('ubicacion_restringida')
export class UbicacionRestringida {
  @PrimaryColumn() idReceta: number;
  @Column({ length: 200 }) motivo: string;
  @Column() idUs: number;
  @CreateDateColumn({ type: 'datetime' }) fecha: Date;
  @OneToOne(() => Receta, (r) => r.restriccion, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'idReceta' }) receta: Receta;
  @ManyToOne(() => Usuario) @JoinColumn({ name: 'idUs' }) usuario: Usuario;
}
