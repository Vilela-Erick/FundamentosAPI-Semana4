import { ForbiddenException } from '@nestjs/common';

export const ROLES_KEY = 'roles';

export const Role = { User: 'user', Admin: 'admin' } as const;
export type Role = (typeof Role)[keyof typeof Role];

export interface Actor {
  id: number;
  role: Role;
}

export function assertAdmin(actor: Actor) {
  if (actor.role !== Role.Admin) {
    throw new ForbiddenException('Esta operación requiere rol administrador');
  }
}

export function assertOwner(actor: Actor, ownerId: number | null) {
  if (actor.role !== Role.Admin && actor.id !== ownerId) {
    throw new ForbiddenException('No tienes acceso a este recurso');
  }
}
