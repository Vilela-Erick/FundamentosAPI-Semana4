import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { assertAdmin, assertOwner, Role } from '../auth/roles.js';
import type { Actor } from '../auth/roles.js';
import { Attendee } from './entities/attendee.entity.js';
import { CreateAttendeeDto } from './dto/create-attendee.dto.js';
import { UpdateAttendeeDto } from './dto/update-attendee.dto.js';

@Injectable()
export class AttendeesService {
  constructor(
    @InjectRepository(Attendee)
    private readonly attendeeRepository: Repository<Attendee>,
  ) {}

  async create(createAttendeeDto: CreateAttendeeDto, actor: Actor) {
    if (createAttendeeDto.userId != null) {
      assertOwner(actor, createAttendeeDto.userId);
    }
    const userId =
      actor.role === Role.User ? actor.id : createAttendeeDto.userId;
    const existingAttendee = await this.attendeeRepository.findOne({
      where: { email: createAttendeeDto.email },
    });

    if (existingAttendee) {
      throw new ConflictException('An attendee with this email already exists');
    }

    const attendee = this.attendeeRepository.create({
      ...createAttendeeDto,
      userId,
    });

    return this.attendeeRepository.save(attendee);
  }

  async findAll(actor: Actor) {
    return this.attendeeRepository.find({
      where: actor.role === Role.User ? { userId: actor.id } : {},
      relations: {
        registrations: true,
      },
    });
  }

  async findOne(id: number, actor: Actor) {
    const attendee = await this.attendeeRepository.findOne({
      where: { id },
      relations: {
        registrations: true,
      },
    });

    if (!attendee) {
      throw new NotFoundException(`Attendee with ID ${id} not found`);
    }

    assertOwner(actor, attendee.userId);
    return attendee;
  }

  async update(id: number, updateAttendeeDto: UpdateAttendeeDto, actor: Actor) {
    const attendee = await this.findOne(id, actor);
    const { userId, ...changes } = updateAttendeeDto;
    if (userId !== undefined) {
      assertAdmin(actor);
    }

    if (updateAttendeeDto.email && updateAttendeeDto.email !== attendee.email) {
      const existingAttendee = await this.attendeeRepository.findOne({
        where: { email: updateAttendeeDto.email },
      });

      if (existingAttendee) {
        throw new ConflictException(
          'An attendee with this email already exists',
        );
      }
    }

    Object.assign(attendee, changes, userId === undefined ? {} : { userId });

    return this.attendeeRepository.save(attendee);
  }

  async remove(id: number, actor: Actor) {
    const attendee = await this.findOne(id, actor);

    await this.attendeeRepository.remove(attendee);

    return {
      message: `Attendee with ID ${id} deleted successfully`,
    };
  }
}
