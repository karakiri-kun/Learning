import type { CourseCatalogEntry, CourseId } from '../types/course.ts';
import {
  EN_TRANSLATIONS,
  ID_TRANSLATIONS,
  type AppLanguage,
  type TranslationKey,
} from './i18nTranslations.ts';

export type { AppLanguage, TranslationKey };

export const UI_LANGUAGE_STORAGE_KEY = 'mw_ui_language';

type LanguageListener = () => void;

const listeners = new Set<LanguageListener>();
let cachedLang: AppLanguage | null = null;
let storageBound = false;

function normalizeLanguage(raw: unknown): AppLanguage {
  if (raw === 'id' || raw === 'id-ID') return 'id';
  return 'en';
}

function syncDocumentLang(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.lang = lang;
  } catch {
    // ignore non-DOM environments
  }
}

function bindStorageSync(): void {
  if (storageBound || typeof window === 'undefined') return;
  storageBound = true;
  window.addEventListener('storage', (event) => {
    if (event.key !== UI_LANGUAGE_STORAGE_KEY) return;
    const next = normalizeLanguage(event.newValue);
    if (next !== cachedLang) {
      cachedLang = next;
      syncDocumentLang(next);
      listeners.forEach((cb) => cb());
    }
  });
}

export function getUiLanguage(): AppLanguage {
  if (typeof window === 'undefined') {
    return cachedLang ?? 'en';
  }
  bindStorageSync();
  if (cachedLang !== null) return cachedLang;
  try {
    const stored = window.localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
    cachedLang = normalizeLanguage(stored);
  } catch {
    cachedLang = 'en';
  }
  syncDocumentLang(cachedLang);
  return cachedLang;
}

export function setUiLanguage(next: AppLanguage): AppLanguage {
  const normalized = normalizeLanguage(next);
  cachedLang = normalized;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // ignore private-mode quota errors
    }
  }
  syncDocumentLang(normalized);
  listeners.forEach((cb) => cb());
  return normalized;
}

export function toggleUiLanguage(): AppLanguage {
  return setUiLanguage(getUiLanguage() === 'en' ? 'id' : 'en');
}

export function subscribeUiLanguage(listener: LanguageListener): () => void {
  bindStorageSync();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function translate(
  key: TranslationKey,
  lang: AppLanguage = getUiLanguage(),
  vars?: Record<string, string | number>
): string {
  const dict = lang === 'id' ? ID_TRANSLATIONS : EN_TRANSLATIONS;
  let text: string = dict[key] ?? EN_TRANSLATIONS[key] ?? key;
  if (vars) {
    for (const [varName, value] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{${varName}\\}`, 'g'), String(value));
    }
  }
  return text;
}

export function pickLang<T>(lang: AppLanguage, en: T, id: T): T {
  return lang === 'id' ? id : en;
}

const INDONESIAN_COURSE_LABELS: Record<
  CourseId,
  { title: string; shortTitle: string; subtitle: string }
> = {
  rust: {
    title: 'Bahasa Pemrograman Rust',
    shortTitle: 'Rust',
    subtitle: 'Ownership, borrowing, tipe data, dan verifikasi langsung dengan rustc',
  },
  ieee754: {
    title: 'IEEE 754 Floating-Point',
    shortTitle: 'IEEE 754',
    subtitle: 'Representasi bit, pembulatan, subnormal, NaN, dan aritmetika biner',
  },
  probability: {
    title: 'Probabilitas & Statistika',
    shortTitle: 'Probabilitas',
    subtitle: 'Kombinatorika, Bayes, distribusi diskrit/kontinu, hingga Teorema Limit Pusat',
  },
  'linear-algebra': {
    title: 'Aljabar Linear Lanjut',
    shortTitle: 'Aljabar Linear',
    subtitle: 'Vektor, matriks, kuadrat terkecil (least squares), dan sistem dinamik linear',
  },
  'engineering-math': {
    title: 'Matematika Rekayasa IA',
    shortTitle: 'Matrek IA',
    subtitle: 'SPL & OBE, determinan, ruang vektor, RHKD, eigen, medan vektor, integral garis & permukaan',
  },
  'signals-systems': {
    title: 'Sinyal & Sistem',
    shortTitle: 'Sinyal & Sistem',
    subtitle: 'Sistem LTI, konvolusi, deret & transformasi Fourier, Laplace, dan Bode',
  },
  microprocessor: {
    title: 'Sistem Mikroprosesor',
    shortTitle: 'Mikroprosesor',
    subtitle: 'Register GPIO ESP32/ATmega328, BJT/Relay, ADC/DAC, Timer, UART/SPI/I²C, DSP & FreeRTOS',
  },
  'german-reading': {
    title: 'Bahasa Jerman untuk Membaca',
    shortTitle: 'Jerman Membaca',
    subtitle: 'Kognat, kata majemuk, urutan kata V2, empat kasus, kata sifat & preposisi',
  },
};

export function getLocalizedCourseText(
  course: Pick<CourseCatalogEntry, 'id' | 'title' | 'shortTitle'> & { subtitle?: string },
  lang: AppLanguage = getUiLanguage()
): { title: string; shortTitle: string; subtitle: string } {
  if (lang !== 'id') {
    return {
      title: course.title,
      shortTitle: course.shortTitle,
      subtitle: course.subtitle ?? '',
    };
  }
  return (
    INDONESIAN_COURSE_LABELS[course.id] ?? {
      title: course.title,
      shortTitle: course.shortTitle,
      subtitle: course.subtitle ?? '',
    }
  );
}

/**
 * Compact system-prompt directive appended to AI Tutor / Socratic / Feynman requests
 * when the user switches the interface to Bahasa Indonesia.
 */
export function getAiLanguageDirective(lang: AppLanguage = getUiLanguage()): string {
  if (lang !== 'id') return '';
  return '\n\nIMPORTANT LANGUAGE INSTRUCTION: Respond in clear, natural Indonesian (Bahasa Indonesia). Keep mathematical formulas, LaTeX notation, variable names, and Rust code syntax in standard notation.';
}
