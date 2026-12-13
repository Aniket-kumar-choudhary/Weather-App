// Times from Open-Meteo are already in the location's local time ("YYYY-MM-DDTHH:mm"),
// so we format them from the string instead of using Date (which would shift timezones).
export function hourLabel(iso, i) {
  if (i === 0) return 'Now';
  const h = parseInt(iso.slice(11, 13), 10);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`;
}

export function clock(iso) {
  const h = parseInt(iso.slice(11, 13), 10);
  const m = iso.slice(14, 16);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${suffix}`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function dayLabel(dateStr, i) {
  if (i === 0) return 'Today';
  const [y, m, d] = dateStr.split('-').map(Number);
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export const round = (n) => (n == null ? '–' : Math.round(n));
