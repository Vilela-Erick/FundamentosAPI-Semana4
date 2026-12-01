import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class CreateRegistrationDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 42 })
  eventId: number;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 7 })
  attendeeId: number;

  @IsOptional()
  @IsIn(['registered', 'cancelled', 'attended'])
  @ApiProperty({
    example: 'registered',
    required: false,
    enum: ['registered', 'cancelled', 'attended'],
  })
  status?: string;
}
