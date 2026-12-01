import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class QueryEventsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1, required: false, minimum: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiProperty({ example: 10, required: false, minimum: 1, maximum: 100 })
  limit: number = 10;

  @IsOptional()
  @IsString()
  @ApiProperty({ example: 'feria', required: false })
  search?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  @ApiProperty({ example: true, required: false })
  isActive?: boolean;

  @IsOptional()
  @IsIn(['name', 'date', 'capacity', 'createdAt'])
  @ApiProperty({
    example: 'date',
    required: false,
    enum: ['name', 'date', 'capacity', 'createdAt'],
  })
  sortBy: string = 'createdAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  @ApiProperty({ example: 'ASC', required: false, enum: ['ASC', 'DESC'] })
  order: 'ASC' | 'DESC' = 'DESC';
}
