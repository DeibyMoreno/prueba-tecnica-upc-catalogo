import {
  Controller,
  Get,
  Header,
  Headers,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { requireJwtSecret } from '../common/auth/request-credentials.js';
import { Public } from '../common/decorators/public.decorator.js';
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../common/types/authenticated-user.js';
import { AuthService, type LoginResult } from './auth.service.js';
import { LoginQueryDto } from './dto/login-query.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('login')
  @Public()
  @Header('Cache-Control', 'no-store')
  login(
    @Query() query: LoginQueryDto,
    @Headers('x-jwt-secret') secretHeader?: string,
  ): Promise<LoginResult> {
    const secret = requireJwtSecret(secretHeader);
    return this.authService.login(query, secret);
  }

  @Get('me')
  me(@Req() request: AuthenticatedRequest): AuthenticatedUser {
    if (!request.user) {
      throw new UnauthorizedException('Token no proporcionado');
    }

    return request.user;
  }
}
