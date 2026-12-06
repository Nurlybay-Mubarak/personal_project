/* Makes the instructor password and the server config for public/api/instructor.php.
   Run it YOURSELF in a terminal (so the password never ends up in a chat):

     npm run instructor-password            → generates a strong random password
     npm run instructor-password -- "mine"  → uses a password you chose

   It prints PASSWORD once: give it to your instructor privately, with the login.
   The password itself is stored nowhere; only its hash goes into the config.

   Config: private/instructor-config.php (private/ is git-ignored).
   - first run: the file is created with the hash, a login and example profile
     rows; open it and put in the real login and data
   - later runs: only the password_hash line is replaced, your data stays
   Then upload that file to the hosting account ROOT, next to htdocs (not inside it).

   Hash: PBKDF2-HMAC-SHA256, built into both Node (crypto.pbkdf2) and PHP
   (hash_pbkdf2), so no extra packages on either side. 600 000 iterations
   (OWASP recommendation for PBKDF2-SHA256), random 16-byte salt. */
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import fs from 'node:fs';

const ITERATIONS = 600_000;
const FILE = 'private/instructor-config.php';

// 18 random bytes → 24 base64url characters (~144 bits): impossible to guess.
const password = process.argv[2] ?? randomBytes(18).toString('base64url');
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
const stored = `pbkdf2_sha256$${ITERATIONS}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
const hashLine = `  'password_hash' => '${stored}',`;
const HASH_LINE = /^\s*'password_hash'\s*=>.*$/m;

fs.mkdirSync('private', { recursive: true });
if (fs.existsSync(FILE)) {
  const php = fs.readFileSync(FILE, 'utf8');
  if (!HASH_LINE.test(php)) {
    console.error(`${FILE} has no 'password_hash' line; add this one by hand:\n${hashLine}`);
    process.exit(1);
  }
  fs.writeFileSync(FILE, php.replace(HASH_LINE, () => hashLine)); // function: '$' in the hash stays literal
  console.log(`Updated the password hash in ${FILE} (login and profile unchanged).`);
} else {
  fs.writeFileSync(FILE, `<?php
// Instructor access config, read by htdocs/api/instructor.php.
// NEVER commit this file (private/ is git-ignored).
// Upload it to the hosting account ROOT, next to the htdocs folder, not inside it.
return [
  // Login to give your instructor (together with the password printed in the terminal).
  'login' => 'instructor',
${hashLine}
  // What the instructor sees after signing in: 'Label' => 'value', shown in this order.
  'profile' => [
    'Full name' => 'Nurlybay Mubarak',
    'Student ID' => 'CHANGE ME',
    'Group' => 'CHANGE ME',
  ],
];
`);
  console.log(`Created ${FILE}: open it and set the real login and profile rows.`);
}
console.log(`PASSWORD: ${password}`);
