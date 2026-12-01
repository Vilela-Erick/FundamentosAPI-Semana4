import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiTags,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { ApiError } from '../http/api-error.filter.js';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';

import { RegistrationsService } from './registrations.service.js';
import { CreateRegistrationDto } from './dto/create-registration.dto.js';

import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../auth/roles.js';
import type { Actor } from '../auth/roles.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@ApiTags('Inscripciones')
@Controller('registrations')
@Roles(Role.User, Role.Admin)
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Post()
  create(
    @Body() createRegistrationDto: CreateRegistrationDto,
    @CurrentUser() actor: Actor,
  ) {
    return this.registrationsService.create(createRegistrationDto, actor);
  }

  @Get()
  findAll(@CurrentUser() actor: Actor) {
    return this.registrationsService.findAll(actor);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: Actor) {
    return this.registrationsService.findOne(id, actor);
  }
}
