import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsInt,
  IsBoolean,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Feria tecnológica' })
  name: string;

  @IsString()
  @ValidateIf((_, value) => value !== undefined)
  @ApiProperty({ example: 'Proyectos de software', required: false })
  description?: string;

  @IsDateString()
  @IsNotEmpty()
  @ApiProperty({ example: '2027-02-18T15:00:00.000Z', format: 'date-time' })
  date: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Auditorio principal' })
  location: string;

  @IsInt()
  @IsNotEmpty()
  @ApiProperty({ example: 100 })
  capacity: number;

  @IsBoolean()
  @ValidateIf((_, value) => value !== undefined)
  @ApiProperty({ example: true, required: false })
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiProperty({ type: Number, example: 3, required: false, nullable: true })
  organizerId?: number | null;
}
