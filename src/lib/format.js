/** Always signed, except when it rounds to zero: "-0.0%" reads like a fall. */
export function fmtSigned(x, digits = 2) {
  const s = x.toFixed(digits);
  return Number(s) === 0 ? (0).toFixed(digits) : x > 0 ? `+${s}` : s;
}
export const fmtPct = (x, digits = 2) => (x == null || !Number.isFinite(x) ? '—' : `${fmtSigned(x * 100, digits)}%`);
export const fmtNum = (x, digits = 2) => (x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }));

export function timeAgo(iso, now = Date.now()) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return '剛剛';
  if (m < 60) return `${m} 分鐘前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小時前`;
  return `${Math.floor(h / 24)} 天前`;
}

// Diverging color for % change. upColor/downColor depend on the user's convention.
function chgRgb(x, { up = [34, 197, 94], down = [239, 68, 68], scale = 0.03 } = {}) {
  if (x == null || !Number.isFinite(x)) return [45, 54, 68];
  const t = Math.min(1, Math.abs(x) / scale);
  const base = [30, 36, 46];
  const target = x >= 0 ? up : down;
  return base.map((b, i) => Math.round(b + (target[i] - b) * (0.25 + 0.75 * t)));
}
export const chgColor = (x, opts) => `rgb(${chgRgb(x, opts).join(',')})`;

/** Text colour for a heatmap cell: whichever of white and near-black is easier to read on it. */
export function chgInk(x, opts) {
  const [r, g, b] = chgRgb(x, opts).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.185 ? '#07090d' : '#fff';
}

export function marketStatus(now = new Date()) {
  // Convert to New York time without external libs.
  const ny = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const day = ny.getDay();
  const mins = ny.getHours() * 60 + ny.getMinutes();
  if (day === 0 || day === 6) return { key: 'closed', label: '休市（週末）' };
  if (mins >= 570 && mins < 960) return { key: 'open', label: '交易中' };
  if (mins >= 240 && mins < 570) return { key: 'pre', label: '盤前' };
  if (mins >= 960 && mins < 1200) return { key: 'post', label: '盤後' };
  return { key: 'closed', label: '已收盤' };
}
