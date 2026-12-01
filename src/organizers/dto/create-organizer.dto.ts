import {
  IsInt,
  IsOptional,
  Min,
  IsEmail,
  IsNotEmpty,
  IsString,
} from 'class-validator';

export class CreateOrganizerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  userId?: number;
}
