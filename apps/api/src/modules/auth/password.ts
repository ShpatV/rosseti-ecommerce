import { hash, verify } from '@node-rs/argon2';

// OWASP recommended argon2id parameters (19 MiB, 2 iterations).
const OPTIONS = { algorithm: 2 /* Argon2id */, memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const MIN_PASSWORD_LENGTH = 12;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(hashed: string, password: string): Promise<boolean> {
  try {
    return await verify(hashed, password);
  } catch {
    return false;
  }
}

let dummy: Promise<string> | undefined;
/** Verify against this when the email is unknown, so timing doesn't reveal which emails exist. */
export const dummyHash = () => (dummy ??= hashPassword('dummy-password-for-timing'));
