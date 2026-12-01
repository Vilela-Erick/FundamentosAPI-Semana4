import { ApiProperty } from '@nestjs/swagger';
import { Event } from '../entities/event.entity.js';

class EventPageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export class EventPageDto {
  @ApiProperty({ type: [Event] })
  data: Event[];

  meta: EventPageMeta;
}
