import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  extractToken,
  requireJwtSecret,
  toAuthenticatedUser,
} from '../auth/request-credentials.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import type { AuthenticatedRequest } from '../types/authenticated-user.js';

function isMalformedTokenError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message === 'jwt malformed' || error.message === 'invalid token')
  );
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const secret = requireJwtSecret(request.headers['x-jwt-secret']);
    const token = extractToken(request);

    let payload: unknown;

    try {
      payload = this.jwtService.verify(token, {
        secret,
        algorithms: ['HS256'],
      });
    } catch (error) {
      if (isMalformedTokenError(error)) {
        throw new UnauthorizedException('Token mal formado');
      }

      throw new UnauthorizedException('Token inválido');
    }

    request.user = toAuthenticatedUser(payload);
    return true;
  }
}
