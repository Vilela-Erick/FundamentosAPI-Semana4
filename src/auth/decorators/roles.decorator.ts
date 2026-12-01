import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { ROLES_KEY } from '../roles.js';
import type { Role } from '../roles.js';
import { ApiError } from '../../http/api-error.filter.js';

export function Roles(...roles: Role[]) {
  return applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({
      description: 'Se requiere un token JWT válido',
      type: ApiError,
    }),
    ApiForbiddenResponse({
      description: 'El rol o la propiedad del recurso impiden el acceso',
      type: ApiError,
    }),
  );
}
