import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../types/authenticated-user.js';

export function requireJwtSecret(header: unknown): string {
  const value = Array.isArray(header) ? header[0] : header;

  if (typeof value !== 'string' || value.trim() === '') {
    throw new UnauthorizedException('Falta el header X-Jwt-Secret');
  }

  return value;
}

export function parseBearer(header: unknown): string | undefined {
  if (typeof header !== 'string') {
    return undefined;
  }

  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1];
}

export function readBodyToken(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }

  const token = (body as { token?: unknown }).token;

  if (typeof token !== 'string' || token.trim() === '') {
    return undefined;
  }

  return token;
}

export function extractToken(
  request: Pick<Request, 'headers' | 'body'>,
): string {
  const authorization = request.headers.authorization;

  if (authorization !== undefined) {
    const token = parseBearer(authorization);

    if (token === undefined) {
      throw new UnauthorizedException('Token mal formado');
    }

    return token;
  }

  const bodyToken = readBodyToken(request.body);

  if (bodyToken === undefined) {
    throw new UnauthorizedException('Token no proporcionado');
  }

  return bodyToken;
}

export function toAuthenticatedUser(payload: unknown): AuthenticatedUser {
  if (typeof payload !== 'object' || payload === null) {
    throw new UnauthorizedException('Token inválido');
  }

  const { sub, username, role } = payload as Record<string, unknown>;

  if (
    typeof sub !== 'number' ||
    !Number.isInteger(sub) ||
    typeof username !== 'string' ||
    (role !== 'admin' && role !== 'manager')
  ) {
    throw new UnauthorizedException('Token inválido');
  }

  return { id: sub, username, role };
}
