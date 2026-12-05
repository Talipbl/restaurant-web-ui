/**
 * Verilen ISO tarih dizesine göre göreli yaş metni ve bayatlık bayrağı üretir.
 * UX Kuralı: "Bayat veri yaşıyla gösterilir" (bkz. FED-179 / ADR.md)
 */
export function formatRelativeAge(
  dateString: string | null | undefined,
  l: (key: string, fallback: string, ...args: any[]) => string
): { text: string; isStale: boolean; diffMinutes: number } {
  if (!dateString) {
    return { text: '—', isStale: false, diffMinutes: 0 };
  }

  const date = new Date(dateString);
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);

  // 10 dakikadan eski veriler operasyonel olarak bayat kabul edilir
  const isStale = diffMin >= 10;

  if (diffSec < 60) {
    return {
      text: l('AgeJustNow', 'Az önce'),
      isStale,
      diffMinutes: diffMin,
    };
  }

  if (diffMin < 60) {
    return {
      text: l('AgeMinutesAgo', '{0} dakika önce', diffMin),
      isStale,
      diffMinutes: diffMin,
    };
  }

  return {
    text: l('AgeHoursAgo', '{0} saat önce', diffHours),
    isStale: true,
    diffMinutes: diffMin,
  };
}
