import { ApiProperty } from '@nestjs/swagger';
import { Event } from '../entities/event.entity.js';

class EventPageMeta {
  @ApiProperty({ example: 25 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;

  @ApiProperty({ example: true })
  hasNextPage: boolean;

  @ApiProperty({ example: false })
  hasPreviousPage: boolean;
}

export class EventPageDto {
  @ApiProperty({
    type: [Event],
    example: [
      {
        id: 42,
        name: 'Feria tecnológica',
        description: 'Proyectos de software',
        date: '2027-02-18T15:00:00.000Z',
        location: 'Auditorio principal',
        capacity: 100,
        isActive: true,
        organizerId: 3,
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-01T12:00:00.000Z',
      },
    ],
  })
  data: Event[];

  @ApiProperty({
    type: EventPageMeta,
    example: {
      total: 25,
      page: 1,
      limit: 10,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: false,
    },
  })
  meta: EventPageMeta;
}
