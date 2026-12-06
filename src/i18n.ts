/* =====================================================================
   i18n — all copy lives here, markup only carries keys.
   data-i18n="key"       → textContent (or content="" on <meta>)
   data-i18n-alt="key"   → alt attribute
   data-i18n-aria="key"  → aria-label attribute
   ===================================================================== */

export type Lang = 'en' | 'ru' | 'kk';
export const LANGS: Lang[] = ['kk', 'ru', 'en'];

type Dict = Record<string, string>;

export const MARQUEE: Record<Lang, string[]> = {
  en: ['Software', 'Algorithms', 'Artificial intelligence', 'ICPC', 'Deep learning', 'Codeforces'],
  ru: ['Программы', 'Алгоритмы', 'Искусственный интеллект', 'ICPC', 'Глубокое обучение', 'Codeforces'],
  kk: ['Бағдарламалар', 'Алгоритмдер', 'Жасанды интеллект', 'ICPC', 'Терең оқыту', 'Codeforces'],
};

export const I18N: Record<Lang, Dict> = {
  en: {
    'meta.title': 'Nurlybay Mubarak — Information Systems Student',
    'meta.desc': 'Nurlybay Mubarak — third-year Information Systems student at KBTU, building software and exploring artificial intelligence.',
    'a11y.skip': 'Skip to content',
    'a11y.lang': 'Language',
    'nav.about': 'About', 'nav.work': 'Work', 'nav.contact': 'Contact',
    'hero.eyebrow': 'Information Systems · KBTU · Kyzylorda',
    'hero.first': 'Nurlybay', 'hero.last': 'Mubarak',
    'hero.tagline': 'Building software and exploring artificial intelligence.',
    'hero.role': '3rd-year student · English track',
    // One alt per avatar; only the visible one is exposed to screen readers (see style.css).
    'hero.avatar_en': 'Nurlybay Mubarak in a black hoodie',
    'hero.avatar_ru': 'Nurlybay Mubarak in a navy blazer and a white shirt',
    'hero.avatar_kk': 'Nurlybay Mubarak in Kazakh national dress: a burgundy shapan embroidered in gold and a fur-trimmed borik',
    'about.label': 'About',
    'about.text': "I'm a third-year Information Systems student at KBTU, studying in the English track. I'm from Kyzylorda, Kazakhstan. I build software — from algorithms to full applications — and I'm drawn to artificial intelligence and how models work underneath.",
    'about.skills': 'Toolkit', 'about.int': 'Interests',
    'about.int1': 'Competitive programming — ICPC, Codeforces',
    'about.int2': 'AI & deep learning',
    'work.label': 'Selected work',
    'work.p1': 'Research-Oriented University System',
    'work.p2': 'Smart Campus Room Checker',
    'work.p3': 'Trilingual Personal Website',
    'st.1': 'Understand the system.', 'st.2': 'Then build', 'st.3': 'something better.',
    'contact.label': 'Contact',
    'contact.sub': 'Happy to talk about software, algorithms or AI.',
    'footer.top': 'Back to top ↑',
    'instr.open': 'For my instructor',
    'instr.title': 'Instructor access',
    'instr.note': 'Additional student details. Sign in with the login you received from me.',
    'instr.login': 'Login', 'instr.password': 'Password',
    'instr.submit': 'Sign in', 'instr.close': 'Close', 'instr.loading': 'Checking…',
    'instr.err_invalid': 'Wrong login or password.',
    'instr.err_unavailable': 'This section is not available yet.',
    'instr.err_network': 'Could not connect. Please try again.',
  },
  ru: {
    'meta.title': 'Нурлыбай Мубарак — студент «Информационных систем»',
    'meta.desc': 'Нурлыбай Мубарак — студент третьего курса «Информационных систем» в КБТУ. Создаю программы и изучаю искусственный интеллект.',
    'a11y.skip': 'Перейти к содержимому',
    'a11y.lang': 'Язык',
    'nav.about': 'Обо мне', 'nav.work': 'Проекты', 'nav.contact': 'Контакты',
    'hero.eyebrow': 'Информационные системы · КБТУ · Кызылорда',
    'hero.first': 'Нурлыбай', 'hero.last': 'Мубарак',
    'hero.tagline': 'Создаю программы и изучаю искусственный интеллект.',
    'hero.role': 'Студент 3 курса · английское отделение',
    'hero.avatar_en': 'Нурлыбай Мубарак в чёрном худи',
    'hero.avatar_ru': 'Нурлыбай Мубарак в тёмно-синем пиджаке и белой рубашке',
    'hero.avatar_kk': 'Нурлыбай Мубарак в казахском национальном костюме: бордовый чапан с золотой вышивкой и борик с меховой опушкой',
    'about.label': 'Обо мне',
    'about.text': 'Я студент третьего курса специальности «Информационные системы» в КБТУ, учусь на английском отделении. Родом из Кызылорды, Казахстан. Я создаю программы — от алгоритмов до полноценных приложений — и увлечён искусственным интеллектом и тем, как модели устроены внутри.',
    'about.skills': 'Инструменты', 'about.int': 'Интересы',
    'about.int1': 'Олимпиадное программирование — ICPC, Codeforces',
    'about.int2': 'ИИ и глубокое обучение',
    'work.label': 'Избранные проекты',
    'work.p1': 'Исследовательская университетская система',
    'work.p2': 'Smart Campus — проверка аудиторий',
    'work.p3': 'Трёхъязычный персональный сайт',
    'st.1': 'Понять систему.', 'st.2': 'Затем построить', 'st.3': 'что-то лучше.',
    'contact.label': 'Контакты',
    'contact.sub': 'Буду рад пообщаться о программировании, алгоритмах или ИИ.',
    'footer.top': 'Наверх ↑',
    'instr.open': 'Для преподавателя',
    'instr.title': 'Доступ для преподавателя',
    'instr.note': 'Дополнительные данные студента. Войдите с логином, который я вам передал.',
    'instr.login': 'Логин', 'instr.password': 'Пароль',
    'instr.submit': 'Войти', 'instr.close': 'Закрыть', 'instr.loading': 'Проверяем…',
    'instr.err_invalid': 'Неверный логин или пароль.',
    'instr.err_unavailable': 'Раздел пока недоступен.',
    'instr.err_network': 'Не удалось подключиться. Попробуйте ещё раз.',
  },
  kk: {
    'meta.title': 'Нұрлыбай Мүбәрак — Ақпараттық жүйелер студенті',
    'meta.desc': 'Нұрлыбай Мүбәрак — ҚБТУ-дің Ақпараттық жүйелер мамандығының үшінші курс студенті. Бағдарламалар жасаймын және жасанды интеллектті зерттеймін.',
    'a11y.skip': 'Мазмұнға өту',
    'a11y.lang': 'Тіл',
    'nav.about': 'Мен туралы', 'nav.work': 'Жобалар', 'nav.contact': 'Байланыс',
    'hero.eyebrow': 'Ақпараттық жүйелер · ҚБТУ · Қызылорда',
    'hero.first': 'Нұрлыбай', 'hero.last': 'Мүбәрак',
    'hero.tagline': 'Бағдарламалар жасаймын және жасанды интеллектті зерттеймін.',
    'hero.role': '3-курс студенті · ағылшын бөлімі',
    'hero.avatar_en': 'Қара худи киген Нұрлыбай Мүбәрак',
    'hero.avatar_ru': 'Қою көк пиджак пен ақ көйлек киген Нұрлыбай Мүбәрак',
    'hero.avatar_kk': 'Қазақтың ұлттық киімін киген Нұрлыбай Мүбәрак: алтынмен кестеленген қызыл күрең шапан және аң терісімен көмкерілген бөрік',
    'about.label': 'Мен туралы',
    'about.text': 'Мен ҚБТУ-де Ақпараттық жүйелер мамандығы бойынша үшінші курста, ағылшын бөлімінде оқимын. Қызылорда қаласынанмын. Алгоритмдерден бастап толыққанды қолданбаларға дейін бағдарламалар жасаймын, әрі жасанды интеллект пен модельдердің ішкі жұмысына қызығамын.',
    'about.skills': 'Құралдар', 'about.int': 'Қызығушылықтар',
    'about.int1': 'Олимпиадалық бағдарламалау — ICPC, Codeforces',
    'about.int2': 'ЖИ және терең оқыту',
    'work.label': 'Таңдаулы жобалар',
    'work.p1': 'Зерттеуге бағытталған университет жүйесі',
    'work.p2': 'Smart Campus — бөлмелерді тексеру',
    'work.p3': 'Үш тілді жеке сайт',
    'st.1': 'Жүйені түсін.', 'st.2': 'Содан кейін', 'st.3': 'жақсырақ жаса.',
    'contact.label': 'Байланыс',
    'contact.sub': 'Бағдарламалау, алгоритмдер немесе ЖИ туралы сөйлесуге қуаныштымын.',
    'footer.top': 'Жоғарыға ↑',
    'instr.open': 'Оқытушыға арналған',
    'instr.title': 'Оқытушыға арналған кіру',
    'instr.note': 'Студент туралы қосымша мәліметтер. Мен берген логинмен кіріңіз.',
    'instr.login': 'Логин', 'instr.password': 'Құпиясөз',
    'instr.submit': 'Кіру', 'instr.close': 'Жабу', 'instr.loading': 'Тексерілуде…',
    'instr.err_invalid': 'Логин немесе құпиясөз қате.',
    'instr.err_unavailable': 'Бұл бөлім әзірге қолжетімсіз.',
    'instr.err_network': 'Қосылу мүмкін болмады. Қайталап көріңіз.',
  },
};

const STORAGE_KEY = 'lang';

/** Saved choice → browser language → English.
    The inline script in index.html <head> repeats this rule to set <html lang> before
    the first paint: change one, change the other. */
export function initialLang(): Lang {
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* private mode */ }
  if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
  const nav = (navigator.language || 'en').slice(0, 2);
  return (LANGS as string[]).includes(nav) ? (nav as Lang) : 'en';
}

/** Swap every translatable string in place. Returns nothing; callers re-run any text-splitting afterwards. */
export function applyLang(lang: Lang): void {
  const dict = I18N[lang];
  document.documentElement.lang = lang; // screen readers switch pronunciation from this

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const val = dict[el.dataset.i18n!];
    if (val === undefined) return;
    if (el.tagName === 'META') el.setAttribute('content', val);
    else el.textContent = val;
  });
  document.querySelectorAll<HTMLImageElement>('[data-i18n-alt]').forEach((el) => {
    const val = dict[el.dataset.i18nAlt!]; if (val) el.alt = val;
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    const val = dict[el.dataset.i18nAria!]; if (val) el.setAttribute('aria-label', val);
  });
  document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  });
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  // Text is in the right language now → reveal the page (see .i18n-wait in style.css).
  document.documentElement.classList.remove('i18n-wait');
}
