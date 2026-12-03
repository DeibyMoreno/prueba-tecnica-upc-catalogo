import type { Prisma } from '../generated/prisma/client.js';
import type { Role } from '../generated/prisma/enums.js';

export type UserSeedAction = 'created' | 'updated' | 'unchanged';

export interface UserSeedDetail {
  username: string;
  role: Role;
  action: UserSeedAction;
}

export interface UserSeedResult {
  created: number;
  updated: number;
  unchanged: number;
  details: UserSeedDetail[];
}

interface SeedUser {
  username: string;
  password: string;
  role: Role;
}

const SEED_USERS: SeedUser[] = [
  {
    username: 'admin@prueba.local',
    password: 'Admin123!',
    role: 'admin',
  },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: 'manager',
  },
];

export async function seedUsers(
  tx: Prisma.TransactionClient,
): Promise<UserSeedResult> {
  const existingUsers = await tx.user.findMany({
    where: { username: { in: SEED_USERS.map((user) => user.username) } },
    select: { id: true, username: true, password: true, role: true },
  });
  const existingByUsername = new Map(
    existingUsers.map((user) => [user.username, user]),
  );

  const result: UserSeedResult = {
    created: 0,
    updated: 0,
    unchanged: 0,
    details: [],
  };

  for (const seed of SEED_USERS) {
    const existing = existingByUsername.get(seed.username);

    if (existing === undefined) {
      await tx.user.create({
        data: seed,
        select: { id: true },
      });
      result.created += 1;
      result.details.push({
        username: seed.username,
        role: seed.role,
        action: 'created',
      });
      continue;
    }

    if (
      existing.password === seed.password &&
      existing.role === seed.role
    ) {
      result.unchanged += 1;
      result.details.push({
        username: seed.username,
        role: seed.role,
        action: 'unchanged',
      });
      continue;
    }

    await tx.user.update({
      where: { id: existing.id },
      data: { password: seed.password, role: seed.role },
      select: { id: true },
    });
    result.updated += 1;
    result.details.push({
      username: seed.username,
      role: seed.role,
      action: 'updated',
    });
  }

  return result;
}
