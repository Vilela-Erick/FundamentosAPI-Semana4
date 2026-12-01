import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsService } from './events.service.js';
import { EventsController } from './events.controller.js';
import { Organizer } from '../organizers/entities/organizer.entity.js';
import { Event } from './entities/event.entity.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Event, Organizer]), AuthModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
