import './load-env.js';
import { createPrismaClient } from './client.js';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../modules/auth/password.js';

/**
 * Creates (or resets the password of) a staff account.
 *   STAFF_EMAIL=boss@rosseti-ks.com STAFF_NAME="Boss" STAFF_ROLE=ADMIN \
 *   STAFF_PASSWORD='long passphrase here' pnpm staff:create
 * The password comes from the environment so it never lands in shell history args.
 */
const email = process.env.STAFF_EMAIL?.trim().toLowerCase();
const name = process.env.STAFF_NAME?.trim() || email;
const role = process.env.STAFF_ROLE === 'STAFF' ? 'STAFF' : 'ADMIN';
const password = process.env.STAFF_PASSWORD ?? '';

if (!email || !name || password.length < MIN_PASSWORD_LENGTH) {
  console.error(`STAFF_EMAIL and STAFF_PASSWORD (min ${MIN_PASSWORD_LENGTH} chars) are required`);
  process.exit(1);
}

const prisma = createPrismaClient(process.env.DATABASE_URL ?? '');
const passwordHash = await hashPassword(password);
await prisma.staffUser.upsert({
  where: { email },
  update: { passwordHash, role, active: true, failedLogins: 0, lockedUntil: null },
  create: { email, name, role, passwordHash },
});
console.warn(`Staff account ready: ${email} (${role})`);
await prisma.$disconnect();
