import 'reflect-metadata';
import { describe, expect, it, jest } from '@jest/globals';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { AuthService } from '../dist/auth/auth.service.js';
import { EventsService } from '../dist/events/events.service.js';
import { RegistrationsService } from '../dist/registrations/registrations.service.js';
import { UsersService } from '../dist/users/users.service.js';

const actor = { id: 1, role: 'user' };

describe('Reglas de usuarios y autenticación', () => {
  it('rechaza correo duplicado sin guardar otra cuenta', async () => {
    const repository = {
      findOne: jest.fn().mockResolvedValue({ id: 1 }),
      save: jest.fn(),
    };
    const users = new UsersService(repository);

    await expect(users.create({ email: 'alex@example.test' })).rejects.toThrow(
      ConflictException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('rechaza credenciales inválidas y omite la firma del token', async () => {
    const password = await bcrypt.hash('correct-password', 4);
    const users = {
      findByEmailWithPassword: jest.fn().mockResolvedValue({ password }),
    };
    const jwt = { sign: jest.fn() };
    const auth = new AuthService(users, jwt);

    await expect(
      auth.login({ email: 'alex@example.test', password: 'incorrect' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(jwt.sign).not.toHaveBeenCalled();
  });

  it('crea cuentas públicas con el rol estándar y omite la contraseña en la respuesta', async () => {
    const create = jest
      .fn()
      .mockImplementation(async (data) => ({ id: 1, ...data }));
    const auth = new AuthService(
      { create },
      { sign: jest.fn().mockReturnValue('jwt-de-prueba') },
    );
    const { user } = await auth.register({
      name: 'Alex',
      email: 'alex@example.test',
      password: 'Prueba123!',
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'user' }),
    );
    expect(user).toMatchObject({ id: 1, role: 'user' });
    expect(user).not.toHaveProperty('password');
  });
});

describe('Reglas de eventos e inscripciones', () => {
  it('deniega la edición de eventos de otro organizador', async () => {
    const events = {
      findOneBy: jest.fn().mockResolvedValue({ id: 42, organizerId: 7 }),
      save: jest.fn(),
    };
    const organizers = {
      findOneBy: jest.fn().mockResolvedValue({ id: 7, userId: 2 }),
    };
    const service = new EventsService(events, organizers);

    await expect(
      service.update(42, { name: 'Actualizado' }, actor),
    ).rejects.toThrow(ForbiddenException);
    expect(events.save).not.toHaveBeenCalled();
  });

  it('rechaza inscripciones a eventos inexistentes', async () => {
    const registrations = { save: jest.fn() };
    const service = new RegistrationsService(
      registrations,
      { findOne: jest.fn().mockResolvedValue(null) },
      {},
    );

    await expect(
      service.create({ eventId: 42, attendeeId: 7 }, actor),
    ).rejects.toThrow(NotFoundException);
    expect(registrations.save).not.toHaveBeenCalled();
  });

  it('rechaza inscripciones duplicadas', async () => {
    const registrations = {
      findOne: jest.fn().mockResolvedValue({ id: 5 }),
      save: jest.fn(),
    };
    const events = { findOne: jest.fn().mockResolvedValue({ id: 42 }) };
    const attendees = {
      findOne: jest.fn().mockResolvedValue({ id: 7, userId: 1 }),
    };
    const service = new RegistrationsService(registrations, events, attendees);

    await expect(
      service.create({ eventId: 42, attendeeId: 7 }, actor),
    ).rejects.toThrow(ConflictException);
    expect(registrations.save).not.toHaveBeenCalled();
  });
});
