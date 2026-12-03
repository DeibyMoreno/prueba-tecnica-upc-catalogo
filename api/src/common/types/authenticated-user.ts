import type { Request } from 'express';
import type { Role } from '../../generated/prisma/enums.js';

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: Role;
}

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
};
