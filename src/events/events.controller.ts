import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiTags,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { ApiError } from '../http/api-error.filter.js';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  Query,
} from '@nestjs/common';

import { EventsService } from './events.service.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { EventPageDto } from './dto/event-page.dto.js';
import { Event } from './entities/event.entity.js';
import { QueryEventsDto } from './dto/query-events.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../auth/roles.js';
import type { Actor } from '../auth/roles.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@ApiTags('Eventos')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @ApiCreatedResponse({ type: Event })
  @Post()
  @Roles(Role.User, Role.Admin)
  create(@Body() createEventDto: CreateEventDto, @CurrentUser() actor: Actor) {
    return this.eventsService.create(createEventDto, actor);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiOkResponse({ type: EventPageDto })
  @Get()
  findAll(@Query() queryEventsDto: QueryEventsDto) {
    return this.eventsService.findAll(queryEventsDto);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiOkResponse({ type: Event })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.eventsService.findOne(id);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiOkResponse({ type: Event })
  @Patch(':id')
  @Roles(Role.User, Role.Admin)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateEventDto: UpdateEventDto,
    @CurrentUser() actor: Actor,
  ) {
    return this.eventsService.update(id, updateEventDto, actor);
  }

  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Delete(':id')
  @Roles(Role.User, Role.Admin)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: Actor) {
    return this.eventsService.remove(id, actor);
  }
}
