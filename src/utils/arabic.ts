const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

/**
 * Extracts readable Arabic product names from the Sheet Col G / keywords field,
 * filtering out Latin search-only transliteration tokens when Arabic script is present.
 */
export function getArabicDisplay(keywords?: string): string {
  if (!keywords) return '';
  const trimmed = keywords.trim();
  if (!trimmed || !ARABIC_CHAR_RE.test(trimmed)) return '';

  const arabicTokens = trimmed
    .split(/\s+/)
    .filter((token) => ARABIC_CHAR_RE.test(token));

  return arabicTokens.join(' ');
}
