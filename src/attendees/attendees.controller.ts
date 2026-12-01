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
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';

import { AttendeesService } from './attendees.service.js';
import { CreateAttendeeDto } from './dto/create-attendee.dto.js';
import { UpdateAttendeeDto } from './dto/update-attendee.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../auth/roles.js';
import type { Actor } from '../auth/roles.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@ApiTags('Asistentes')
@Controller('attendees')
@Roles(Role.User, Role.Admin)
export class AttendeesController {
  constructor(private readonly attendeesService: AttendeesService) {}

  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @Post()
  create(
    @Body() createAttendeeDto: CreateAttendeeDto,
    @CurrentUser() actor: Actor,
  ) {
    return this.attendeesService.create(createAttendeeDto, actor);
  }

  @Get()
  findAll(@CurrentUser() actor: Actor) {
    return this.attendeesService.findAll(actor);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: Actor) {
    return this.attendeesService.findOne(id, actor);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAttendeeDto: UpdateAttendeeDto,
    @CurrentUser() actor: Actor,
  ) {
    return this.attendeesService.update(id, updateAttendeeDto, actor);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: Actor) {
    return this.attendeesService.remove(id, actor);
  }
}
