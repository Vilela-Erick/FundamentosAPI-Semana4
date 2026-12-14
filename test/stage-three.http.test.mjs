import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { config } from 'dotenv';
import pg from 'pg';
import request from 'supertest';

config({ quiet: true });

const database = 'nestjs_e2e_' + randomBytes(8).toString('hex');
const settings = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || '5432'),
  user: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || '',
};
const adminDatabase = new pg.Client({ ...settings, database: 'postgres' });
const password = 'SoloParaPruebas1!';
let databaseCreated = false;
let app;
let source;
let api;
let adminToken;
let userToken;
let userId;

const credentials = (name) => ({ email: name + '@example.com', password });
const account = (name) => ({ name, ...credentials(name) });
const event = {
  name: 'Feria tecnológica',
  description: 'Proyectos estudiantiles',
  date: '2027-02-18T15:00:00.000Z',
  location: 'Auditorio',
  capacity: 100,
};
const bearer = (token) => 'Bearer ' + token;

beforeAll(async () => {
  await adminDatabase.connect();
  await adminDatabase.query('CREATE DATABASE "' + database + '"');
  databaseCreated = true;
  process.env.DB_DATABASE = database;
  process.env.DB_SYNCHRONIZE = 'false';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');

  const { default: dataSource } =
    await import('../dist/database/data-source.js');
  const { AppModule } = await import('../dist/app.module.js');
  const { configureApplication } =
    await import('../dist/http/configure-application.js');
  source = dataSource;
  await source.initialize();
  await source.runMigrations();

  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = module.createNestApplication();
  configureApplication(app);
  await app.init();
  api = request(app.getHttpServer());

  const regular = await api
    .post('/auth/register')
    .send(account('student'))
    .expect(201);
  userId = regular.body.user.id;
  userToken = regular.body.access_token;
  const admin = await api
    .post('/auth/register')
    .send(account('admin'))
    .expect(201);
  await source.query("UPDATE users SET role = 'admin' WHERE id = $1", [
    admin.body.user.id,
  ]);
  const login = await api
    .post('/auth/login')
    .send(credentials('admin'))
    .expect(200);
  adminToken = login.body.access_token;
}, 30000);

afterAll(async () => {
  try {
    await app?.close();
  } finally {
    try {
      if (source?.isInitialized) await source.destroy();
    } finally {
      try {
        if (databaseCreated)
          await adminDatabase.query('DROP DATABASE "' + database + '"');
      } finally {
        await adminDatabase.end();
      }
    }
  }
}, 30000);

describe('API HTTP contra PostgreSQL', () => {
  it('devuelve un error uniforme para una consulta inválida', async () => {
    const response = await api.get('/events?page=0').expect(400);
    expect(response.body).toEqual({
      statusCode: 400,
      message: expect.arrayContaining([expect.stringContaining('page')]),
      path: '/events',
    });
  });

  it('inicia sesión y devuelve JWT y usuario sin contraseña', async () => {
    const { body } = await api
      .post('/auth/login')
      .send(credentials('student'))
      .expect(200);
    expect(body.access_token.split('.')).toHaveLength(3);
    expect(body.user).toMatchObject({ id: userId, role: 'user' });
    expect(body.user).not.toHaveProperty('password');
  });

  it('devuelve 401 sin token y permite consultar el perfil autenticado', async () => {
    const denied = await api.get('/auth/profile').expect(401);
    expect(denied.body).toMatchObject({
      statusCode: 401,
      path: '/auth/profile',
    });
    const profile = await api
      .get('/auth/profile')
      .set('Authorization', bearer(userToken))
      .expect(200);
    expect(profile.body.id).toBe(userId);
  });

  it('limita el listado de cuentas al administrador', async () => {
    await api.get('/users').set('Authorization', bearer(userToken)).expect(403);
    const allowed = await api
      .get('/users')
      .set('Authorization', bearer(adminToken))
      .expect(200);
    expect(allowed.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: userId })]),
    );
  });

  it('impide cambiar el rol desde una cuenta estándar', async () => {
    await api
      .patch('/users/' + userId)
      .set('Authorization', bearer(userToken))
      .send({ role: 'admin' })
      .expect(403);
    const profile = await api
      .get('/auth/profile')
      .set('Authorization', bearer(userToken))
      .expect(200);
    expect(profile.body.role).toBe('user');
  });

  it('crea, consulta, actualiza y elimina un evento como administrador', async () => {
    const { body } = await api
      .post('/events')
      .set('Authorization', bearer(adminToken))
      .send(event)
      .expect(201);
    const path = '/events/' + body.id;
    const list = await api
      .get('/events?search=Feria&sortBy=date&order=ASC')
      .expect(200);
    expect(list.body).toMatchObject({ meta: { page: 1, total: 1 } });
    expect(list.body.data[0].id).toBe(body.id);
    await api.get(path).expect(200);
    await api
      .patch(path)
      .set('Authorization', bearer(adminToken))
      .send({ capacity: 120 })
      .expect(200);
    await api.delete(path).set('Authorization', bearer(adminToken)).expect(200);
    await api.get(path).expect(404);
  });

  it('permite crear y editar eventos propios y deniega la modificación de uno ajeno', async () => {
    await api
      .post('/organizers')
      .set('Authorization', bearer(adminToken))
      .send({ name: 'Organizador', email: 'organizer@example.com', userId })
      .expect(201);
    const own = await api
      .post('/events')
      .set('Authorization', bearer(userToken))
      .send(event)
      .expect(201);
    const other = await api
      .post('/events')
      .set('Authorization', bearer(adminToken))
      .send(event)
      .expect(201);
    await api
      .patch('/events/' + own.body.id)
      .set('Authorization', bearer(userToken))
      .send({ capacity: 90 })
      .expect(200);
    await api
      .delete('/events/' + other.body.id)
      .set('Authorization', bearer(userToken))
      .expect(403);
  });

  it('registra un asistente propio y limita el listado a sus inscripciones', async () => {
    const attendee = await api
      .post('/attendees')
      .set('Authorization', bearer(userToken))
      .send({ name: 'Asistente', email: 'attendee@example.com' })
      .expect(201);
    const other = await api
      .post('/attendees')
      .set('Authorization', bearer(adminToken))
      .send({ name: 'Otro', email: 'other@example.com' })
      .expect(201);
    const { body: savedEvent } = await api
      .post('/events')
      .set('Authorization', bearer(adminToken))
      .send(event)
      .expect(201);
    const { body: registration } = await api
      .post('/registrations')
      .set('Authorization', bearer(userToken))
      .send({ eventId: savedEvent.id, attendeeId: attendee.body.id })
      .expect(201);
    await api
      .post('/registrations')
      .set('Authorization', bearer(adminToken))
      .send({ eventId: savedEvent.id, attendeeId: other.body.id })
      .expect(201);
    const list = await api
      .get('/registrations')
      .set('Authorization', bearer(userToken))
      .expect(200);
    expect(list.body.map(({ id }) => id)).toEqual([registration.id]);
  });

  it('devuelve 403 al intentar editar el perfil de otro asistente', async () => {
    const another = await api
      .post('/auth/register')
      .send(account('other-student'))
      .expect(201);
    const anotherToken = another.body.access_token;
    const attendee = await api
      .post('/attendees')
      .set('Authorization', bearer(anotherToken))
      .send({
        name: 'Asistente ajeno',
        email: 'other-attendee@example.com',
      })
      .expect(201);

    const denied = await api
      .patch('/attendees/' + attendee.body.id)
      .set('Authorization', bearer(userToken))
      .send({ name: 'Perfil modificado' })
      .expect(403);

    expect(denied.body).toMatchObject({
      statusCode: 403,
      path: '/attendees/' + attendee.body.id,
    });
    const unchanged = await api
      .get('/attendees/' + attendee.body.id)
      .set('Authorization', bearer(anotherToken))
      .expect(200);
    expect(unchanged.body.name).toBe('Asistente ajeno');
  });

  it('publica Swagger con Bearer, DTOs, filtros y errores documentados', async () => {
    await api.get('/docs/').expect(200);
    const { body } = await api.get('/docs-json').expect(200);
    expect(body.info).toMatchObject({
      title: 'API de eventos',
      version: '3.0',
    });
    expect(body.components.securitySchemes.bearer).toMatchObject({
      scheme: 'bearer',
    });
    expect(body.components.schemas.CreateEventDto.properties.name.example).toBe(
      'Feria tecnológica',
    );
    expect(
      body.components.schemas.EventPageDto.properties.data.example[0].name,
    ).toBe('Feria tecnológica');
    expect(
      body.components.schemas.EventPageMeta.properties.hasNextPage.example,
    ).toBe(true);
    expect(
      body.components.schemas.AuthResponseDto.properties.user.example,
    ).toMatchObject({
      email: 'demo@example.test',
      role: 'user',
    });
    expect(body.components.schemas.SafeUser.properties.email.example).toBe(
      'demo@example.test',
    );
    expect(
      body.paths['/events'].get.parameters.map(({ name }) => name),
    ).toEqual(
      expect.arrayContaining([
        'page',
        'limit',
        'search',
        'isActive',
        'sortBy',
        'order',
      ]),
    );
    expect(body.paths['/events'].post.responses).toHaveProperty('201');
    expect(body.paths['/events/{id}'].get.responses).toHaveProperty('200');
    expect(
      body.paths['/events'].post.responses['201'].content['application/json']
        .schema.$ref,
    ).toBe('#/components/schemas/Event');
    expect(body.paths['/events'].post.responses).toHaveProperty('403');
  });
});
