<?php
/* =====================================================================
   Instructor access — PHP endpoint (runs on the server, never in the browser)
   ---------------------------------------------------------------------
   POST api/instructor.php  { "login": "...", "password": "..." }
     → 200 { "profile": {...} } | 401 invalid | 503 not configured

   WHY ON THE SERVER: the repository is public and everything in the site's bundle
   can be read by anyone, so a password check in the browser would hide nothing.
   The credentials and the private data live ONLY in instructor-config.php, which is
   never in git and is uploaded by hand to the hosting account:

     account root/
       instructor-config.php   ← HERE (next to htdocs, NOT inside it): unreachable from the web
       htdocs/
         index.html, assets/ …
         api/instructor.php    ← this file

   Create it with `npm run instructor-password` (see scripts/instructor-password.mjs).
   If the host doesn't allow reading files outside htdocs, the file can also sit next
   to this one in htdocs/api/: it is PHP that only `return`s an array, so requesting it
   prints nothing, and api/.htaccess denies it anyway.
   Until it exists the endpoint answers 503 and the site says the section is not
   available, so uploading this code alone exposes nothing.
   ===================================================================== */
declare(strict_types=1);

const MAX_BODY = 2048; // bytes: a login + password never needs more

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');       // never cached by the browser or a proxy
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');

function reply(int $status, array|object $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Constant-time string comparison (hashing first makes the lengths equal). */
function same_text(string $a, string $b): bool
{
    return hash_equals(hash('sha256', $a, true), hash('sha256', $b, true));
}

function b64url_decode(string $s): string
{
    $s = strtr($s, '-_', '+/');
    return (string) base64_decode($s . str_repeat('=', (4 - strlen($s) % 4) % 4), true);
}

/** Check a password against "pbkdf2_sha256$<iterations>$<salt>$<hash>" (base64url),
    made by scripts/instructor-password.mjs. PBKDF2 is built into both Node and PHP. */
function password_matches(string $password, string $stored): bool
{
    $parts = explode('$', $stored);
    if (count($parts) !== 4 || $parts[0] !== 'pbkdf2_sha256') return false;
    [, $iterations, $salt, $hash] = $parts;
    $iterations = (int) $iterations;
    $expected = b64url_decode($hash);
    if ($iterations < 100000 || $expected === '') return false;
    $actual = hash_pbkdf2('sha256', $password, b64url_decode($salt), $iterations, strlen($expected), true);
    return hash_equals($expected, $actual);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, ['error' => 'method_not_allowed']);
}

/* ---------- Config: outside htdocs first, then next to this file ---------- */
$config = null;
foreach ([dirname(__DIR__, 2) . '/instructor-config.php', __DIR__ . '/instructor-config.php'] as $path) {
    // @: with open_basedir, probing a path outside the allowed folders warns instead of returning false
    if (@is_file($path) && @is_readable($path)) { $config = require $path; break; }
}
if (
    !is_array($config)
    || !is_string($config['login'] ?? null) || $config['login'] === ''
    || !is_string($config['password_hash'] ?? null)
    || !is_array($config['profile'] ?? null)
) {
    reply(503, ['error' => 'not_configured']);
}

/* ---------- Request ---------- */
$raw = (string) file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if (strlen($raw) > MAX_BODY) reply(413, ['error' => 'too_large']);
$body = json_decode($raw, true);
if (!is_array($body)) reply(400, ['error' => 'bad_request']);
$login = is_string($body['login'] ?? null) ? trim($body['login']) : '';
$password = is_string($body['password'] ?? null) ? $body['password'] : '';

// Both checks always run (no early exit on a wrong login), so the response time
// doesn't reveal which part was wrong.
$loginOk = same_text($login, $config['login']);
$passwordOk = password_matches($password, $config['password_hash']);
if (!($loginOk && $passwordOk)) {
    usleep(600000); // slows down guessing; a generated password is long enough that guessing is hopeless anyway
    reply(401, ['error' => 'invalid']);
}

// (object): keeps it a JSON object even if the labels happen to look like 0, 1, 2…
reply(200, ['profile' => (object) $config['profile']]);
