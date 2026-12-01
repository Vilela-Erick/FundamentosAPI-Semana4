import {
  IsIn,
  IsEmail,
  IsNotEmpty,
  ValidateIf,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from '../../auth/roles.js';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password: string;

  @IsIn(Object.values(Role))
  @ValidateIf((_, value) => value !== undefined)
  role?: Role;
}
