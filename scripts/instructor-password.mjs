/* Makes the instructor password and its hash for api/instructor.ts.
   Run it YOURSELF in a terminal (so the password never ends up in a chat or a file):

     npm run instructor-password            → generates a strong random password
     npm run instructor-password -- "mine"  → hashes a password you chose

   It prints:
   - PASSWORD: give it to your instructor privately (with the login you chose)
   - INSTRUCTOR_PASSWORD_HASH: paste it into Vercel → Settings → Environment Variables
   Only the hash goes to Vercel; the password itself is stored nowhere. */
import { scryptSync, randomBytes } from 'node:crypto';

// 18 random bytes → 24 base64url characters (~144 bits): impossible to guess.
const password = process.argv[2] ?? randomBytes(18).toString('base64url');
const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);

console.log(`PASSWORD:                 ${password}`);
console.log(`INSTRUCTOR_PASSWORD_HASH: scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`);
