import { ApiProperty } from '@nestjs/swagger';

export class SafeUser {
  @ApiProperty({ example: 7 })
  id: number;

  @ApiProperty({ example: 'Usuario de prueba' })
  name: string;

  @ApiProperty({ example: 'demo@example.test' })
  email: string;

  @ApiProperty({ example: 'user', enum: ['user', 'admin'] })
  role: string;

  @ApiProperty({ example: '2026-12-01T12:00:00.000Z', format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-01T12:00:00.000Z', format: 'date-time' })
  updatedAt: Date;
}

export class AuthResponseDto {
  @ApiProperty({
    type: SafeUser,
    example: {
      id: 7,
      name: 'Usuario de prueba',
      email: 'demo@example.test',
      role: 'user',
      createdAt: '2026-12-01T12:00:00.000Z',
      updatedAt: '2026-12-01T12:00:00.000Z',
    },
  })
  user: SafeUser;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiJ9.payload.signature' })
  access_token: string;
}
