import { UnauthorizedException } from '@nestjs/common';

export function requireJwtSecret(header: unknown): string {
  const value = Array.isArray(header) ? header[0] : header;

  if (typeof value !== 'string' || value.trim() === '') {
    throw new UnauthorizedException('Falta el header X-Jwt-Secret');
  }

  return value;
}
