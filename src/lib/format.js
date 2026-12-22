export const fmtPct = (x, digits = 2) => (x == null || !Number.isFinite(x) ? '—' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(digits)}%`);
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
export function chgColor(x, { up = [34, 197, 94], down = [239, 68, 68], scale = 0.03 } = {}) {
  if (x == null || !Number.isFinite(x)) return 'rgb(45,54,68)';
  const t = Math.min(1, Math.abs(x) / scale);
  const base = [30, 36, 46];
  const target = x >= 0 ? up : down;
  const c = base.map((b, i) => Math.round(b + (target[i] - b) * (0.25 + 0.75 * t)));
  return `rgb(${c.join(',')})`;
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
