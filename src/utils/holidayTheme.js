import { ref, computed } from 'vue';

const STORAGE_KEY = 'mymovies-holiday-theme';
const VALID_PREFS = ['auto', 'on', 'off'];

/**
 * Checks whether a given date falls in the festive window:
 * December 1st through January 10th (inclusive) every year.
 */
export const isInHolidaySeason = (date = new Date()) => {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();
  return (month === 11 && day >= 1) || (month === 0 && day <= 10);
};

/**
 * Returns the year represented by the annual recap:
 * - Dec 1..31 -> current year (e.g. Dec 2026 -> 2026)
 * - Jan 1..10 -> previous year that just ended (e.g. Jan 5 2027 -> 2026)
 * - Rest of year -> current year
 */
export const getAnnualRecapYear = (date = new Date()) => {
  const month = date.getMonth();
  const day = date.getDate();
  return month === 0 && day <= 10 ? date.getFullYear() - 1 : date.getFullYear();
};

// Optional global override via VITE_HOLIDAY_THEME=off|on|auto
const envOverride = (import.meta.env.VITE_HOLIDAY_THEME || 'auto').toLowerCase();

const readStoredPreference = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (VALID_PREFS.includes(stored)) return stored;
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
};

export const holidayPreference = ref(readStoredPreference());

export const isHolidayActive = computed(() => {
  if (envOverride === 'off') return false;
  if (holidayPreference.value === 'on') return true;
  if (holidayPreference.value === 'off') return false;
  if (envOverride === 'on') return true;
  return isInHolidaySeason();
});

const syncDomAttribute = () => {
  if (typeof document === 'undefined') return;
  if (isHolidayActive.value) {
    document.documentElement.dataset.holiday = 'true';
  } else {
    delete document.documentElement.dataset.holiday;
  }
};

export const setHolidayPreference = (pref) => {
  const normalized = VALID_PREFS.includes(pref) ? pref : 'auto';
  holidayPreference.value = normalized;
  try {
    localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // Ignore storage access errors
  }
  syncDomAttribute();
};

// Initialize attribute synchronously on module load (0 CLS)
syncDomAttribute();
