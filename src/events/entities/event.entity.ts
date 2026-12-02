import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

import { Organizer } from '../../organizers/entities/organizer.entity.js';
import { Registration } from '../../registrations/entities/registration.entity.js';

@Entity('events')
export class Event {
  @ApiProperty({ example: 42 })
  @PrimaryGeneratedColumn()
  id: number;

  @ApiProperty({ example: 'Feria tecnológica' })
  @Column()
  name: string;

  @ApiProperty({ example: 'Proyectos de software' })
  @Column({ type: 'text' })
  description: string;

  @ApiProperty({ example: '2027-02-18T15:00:00.000Z', format: 'date-time' })
  @Column({ type: 'timestamp' })
  date: Date;

  @ApiProperty({ example: 'Auditorio principal' })
  @Column()
  location: string;

  @ApiProperty({ example: 100 })
  @Column({ type: 'int' })
  capacity: number;

  @ApiProperty({ example: true })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ example: 3, nullable: true })
  @Column({ type: 'int', nullable: true })
  organizerId: number | null;

  @ManyToOne(() => Organizer, (organizer) => organizer.events, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'organizerId' })
  organizer: Organizer | null;

  @OneToMany(() => Registration, (registration) => registration.event)
  registrations: Registration[];

  @ApiProperty({ example: '2026-12-01T12:00:00.000Z', format: 'date-time' })
  @CreateDateColumn()
  createdAt: Date;

  @ApiProperty({ example: '2026-12-01T12:00:00.000Z', format: 'date-time' })
  @UpdateDateColumn()
  updatedAt: Date;
}
