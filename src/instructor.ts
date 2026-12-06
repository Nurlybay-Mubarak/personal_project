/* =====================================================================
   Instructor access — the browser side (the check itself is in public/api/instructor.php)
   ---------------------------------------------------------------------
   Loaded on demand (main.ts imports it on the first click), so visitors who never
   open it never download it. Nothing private is in this file or anywhere in the
   site: the data only arrives from the server after a correct login, is rendered
   with textContent (never as HTML), and is wiped from the page when the dialog closes.
   ===================================================================== */
import { I18N, type Lang } from './i18n';

const dialog = document.querySelector<HTMLDialogElement>('.instr')!;
const form = dialog.querySelector<HTMLFormElement>('.instr-form')!;
const error = dialog.querySelector<HTMLElement>('.instr-error')!;
const submit = dialog.querySelector<HTMLButtonElement>('.instr-btn-main')!;
const dataBox = dialog.querySelector<HTMLElement>('.instr-data')!;
const list = dialog.querySelector<HTMLElement>('.instr-list')!;

/** A string in the current language (<html lang> is kept up to date by applyLang). */
const t = (key: string) => I18N[(document.documentElement.lang as Lang) || 'en']?.[key] ?? I18N.en[key];

/** Back to the empty sign-in form: no data and no typed password left in the page. */
function reset() {
  form.reset();
  error.textContent = '';
  list.replaceChildren();
  dataBox.hidden = true;
  form.hidden = false;
  submit.disabled = false;
  submit.textContent = t('instr.submit');
}

function showProfile(profile: unknown) {
  // Expected shape: { "Label": "value", ... } — shown in that order. Anything else → nothing.
  const rows = profile && typeof profile === 'object' && !Array.isArray(profile)
    ? Object.entries(profile as Record<string, unknown>) : [];
  list.replaceChildren(...rows.flatMap(([label, value]) => {
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd'); dd.textContent = String(value ?? '');
    return [dt, dd];
  }));
  form.reset();                 // the password doesn't stay in the input
  form.hidden = true;
  dataBox.hidden = false;
  dataBox.querySelector<HTMLButtonElement>('.instr-close')!.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  error.textContent = '';
  submit.disabled = true;
  submit.textContent = t('instr.loading');
  try {
    // Relative, like the rest of the build (vite base './'), so it also works from a sub-folder.
    const res = await fetch('api/instructor.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: fd.get('login'), password: fd.get('password') }),
      cache: 'no-store',
    });
    if (res.ok) { showProfile((await res.json()).profile); return; }
    error.textContent = t(res.status === 401 ? 'instr.err_invalid' : 'instr.err_unavailable');
  } catch {
    error.textContent = t('instr.err_network');
  }
  submit.disabled = false;
  submit.textContent = t('instr.submit');
  form.querySelector<HTMLInputElement>('[name="password"]')!.select();
});

dialog.querySelectorAll('.instr-close').forEach((b) => b.addEventListener('click', () => dialog.close()));
// Click on the dimmed backdrop (outside the panel) closes it too.
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', reset);

export function openInstructorDialog() {
  reset();
  dialog.showModal();
}
