import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';
import type { LoginQueryDto } from './dto/login-query.dto.js';

export interface LoginResult {
  accessToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginQueryDto, secret: string): Promise<LoginResult> {
    const username = dto.username.trim().toLowerCase();
    const user = await this.usersService.findByUsername(username);

    if (!user) {
      throw new UnauthorizedException('El usuario no existe');
    }

    if (user.password !== dto.password) {
      throw new UnauthorizedException('La contraseña es incorrecta');
    }

    const accessToken = this.jwtService.sign(
      { sub: user.id, username: user.username, role: user.role },
      { secret, algorithm: 'HS256' },
    );

    return { accessToken };
  }
}
