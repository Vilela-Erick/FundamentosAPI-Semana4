import { PartialType } from '@nestjs/swagger';
import { CreateAttendeeDto } from './create-attendee.dto.js';

export class UpdateAttendeeDto extends PartialType(CreateAttendeeDto) {}
