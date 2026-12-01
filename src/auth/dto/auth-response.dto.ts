import { ApiProperty } from '@nestjs/swagger';

export class SafeUser {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export class AuthResponseDto {
  user: SafeUser;
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiJ9.payload.signature' })
  access_token: string;
}
