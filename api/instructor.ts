/* =====================================================================
   Instructor access — Vercel Function (runs on the server, never in the browser)
   ---------------------------------------------------------------------
   POST /api/instructor  { login, password }  →  200 { profile } | 401 | 503

   WHY A SERVER FUNCTION: the repository is public and everything in the site's
   bundle can be read by anyone, so a password check in the browser would hide
   nothing. Here the private data and the credentials live ONLY in Vercel
   environment variables (Project → Settings → Environment Variables), never in git:

     INSTRUCTOR_LOGIN          the login you give your instructor
     INSTRUCTOR_PASSWORD_HASH  scrypt hash of the password: run `npm run instructor-password`
     PRIVATE_PROFILE           the data, as a JSON object { "Label": "value", ... }
                               (labels are shown as written, in this order)

   Until all three are set, the endpoint answers 503 and the site says the
   section is not available, so deploying this code alone exposes nothing.
   ===================================================================== */
import { scrypt, timingSafeEqual, createHash } from 'node:crypto';

const MAX_BODY = 2048; // bytes: a login + password never needs more

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',      // never cached by the browser, Vercel's CDN or a proxy
    'X-Robots-Tag': 'noindex',
  },
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Constant-time string comparison (hashing first makes the lengths equal). */
function sameText(a: string, b: string): boolean {
  const h = (s: string) => createHash('sha256').update(s, 'utf8').digest();
  return timingSafeEqual(h(a), h(b));
}

/** Check a password against "scrypt$<salt>$<hash>" (base64url), made by scripts/instructor-password.mjs. */
async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [algo, saltB64, hashB64] = stored.split('$');
  if (algo !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64url');
  const actual = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password, Buffer.from(saltB64, 'base64url'), expected.length, (err, key) => (err ? reject(err) : resolve(key))));
  return timingSafeEqual(actual, expected);
}

export async function POST(request: Request): Promise<Response> {
  const { INSTRUCTOR_LOGIN, INSTRUCTOR_PASSWORD_HASH, PRIVATE_PROFILE } = process.env;
  if (!INSTRUCTOR_LOGIN || !INSTRUCTOR_PASSWORD_HASH || !PRIVATE_PROFILE) {
    return json(503, { error: 'not_configured' });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'too_large' });
  let login = '', password = '';
  try {
    const body = JSON.parse(raw) as { login?: unknown; password?: unknown };
    if (typeof body.login === 'string') login = body.login.trim();
    if (typeof body.password === 'string') password = body.password;
  } catch { return json(400, { error: 'bad_request' }); }

  // Both checks always run (no early exit on a wrong login), so the response time
  // doesn't reveal which part was wrong.
  const loginOk = sameText(login, INSTRUCTOR_LOGIN);
  const passwordOk = await passwordMatches(password, INSTRUCTOR_PASSWORD_HASH);
  if (!(loginOk && passwordOk)) {
    await sleep(600); // slows down guessing; the generated password is long enough that guessing is hopeless anyway
    return json(401, { error: 'invalid' });
  }

  let profile: unknown;
  try { profile = JSON.parse(PRIVATE_PROFILE); } catch { return json(500, { error: 'bad_profile' }); }
  return json(200, { profile });
}
