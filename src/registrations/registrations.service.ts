import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { assertOwner, Role } from '../auth/roles.js';
import type { Actor } from '../auth/roles.js';
import { Registration } from './entities/registration.entity.js';
import { Event } from '../events/entities/event.entity.js';
import { Attendee } from '../attendees/entities/attendee.entity.js';
import { CreateRegistrationDto } from './dto/create-registration.dto.js';

@Injectable()
export class RegistrationsService {
  constructor(
    @InjectRepository(Registration)
    private readonly registrationRepository: Repository<Registration>,

    @InjectRepository(Event)
    private readonly eventRepository: Repository<Event>,

    @InjectRepository(Attendee)
    private readonly attendeeRepository: Repository<Attendee>,
  ) {}

  async create(createRegistrationDto: CreateRegistrationDto, actor: Actor) {
    const { eventId, attendeeId } = createRegistrationDto;

    const event = await this.eventRepository.findOne({
      where: { id: eventId },
    });

    if (!event) {
      throw new NotFoundException(`Event with ID ${eventId} not found`);
    }

    const attendee = await this.attendeeRepository.findOne({
      where: { id: attendeeId },
    });

    if (!attendee) {
      throw new NotFoundException(`Attendee with ID ${attendeeId} not found`);
    }

    assertOwner(actor, attendee.userId);

    const existingRegistration = await this.registrationRepository.findOne({
      where: {
        eventId,
        attendeeId,
      },
    });

    if (existingRegistration) {
      throw new ConflictException(
        'The attendee is already registered for this event',
      );
    }

    const registration = this.registrationRepository.create(
      actor.role === Role.User
        ? { ...createRegistrationDto, status: 'registered' }
        : createRegistrationDto,
    );

    return this.registrationRepository.save(registration);
  }

  async findAll(actor: Actor) {
    return this.registrationRepository.find({
      where: actor.role === Role.User ? { attendee: { userId: actor.id } } : {},
      relations: {
        event: true,
        attendee: true,
      },
    });
  }

  async findOne(id: number, actor: Actor) {
    const registration = await this.registrationRepository.findOne({
      where: { id },
      relations: {
        event: true,
        attendee: true,
      },
    });

    if (!registration) {
      throw new NotFoundException(`Registration with ID ${id} not found`);
    }

    assertOwner(actor, registration.attendee.userId);
    return registration;
  }
}
