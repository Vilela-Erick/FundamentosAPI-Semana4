import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @ApiProperty({ example: 'Usuario de prueba' })
  name: string;

  @IsEmail(
    {},
    { message: 'El correo electrónico debe tener un formato válido' },
  )
  @IsNotEmpty({ message: 'El correo es obligatorio' })
  @ApiProperty({ example: 'demo@example.test' })
  email: string;

  @IsString()
  @MinLength(6, {
    message: 'La contraseña debe tener al mensaje al menos 6 caracteres',
  })
  @ApiProperty({ example: 'EjemploClave9!' })
  password: string;
}
