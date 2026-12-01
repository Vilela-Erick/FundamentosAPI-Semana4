import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiTags,
  ApiNotFoundResponse,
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
} from '@nestjs/common';

import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { assertAdmin, assertOwner, Role } from '../auth/roles.js';
import type { Actor } from '../auth/roles.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@ApiTags('Usuarios')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @Post()
  @Roles(Role.Admin)
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Roles(Role.Admin)
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Roles(Role.User, Role.Admin)
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: Actor) {
    assertOwner(actor, id);
    return this.usersService.findById(id);
  }

  @Roles(Role.User, Role.Admin)
  @ApiBadRequestResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() actor: Actor,
  ) {
    assertOwner(actor, id);
    if (updateUserDto.role !== undefined) {
      assertAdmin(actor);
    }
    return this.usersService.update(id, updateUserDto);
  }

  @Roles(Role.User, Role.Admin)
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: Actor) {
    assertOwner(actor, id);
    return this.usersService.remove(id);
  }
}
