// Days the US stock market is shut or closes at 13:00 New York time.
// Source: https://www.nyse.com/trade/hours-calendars (checked 2026-12-24). Add 2028 before the end of 2027.
const CLOSED = {
  '2026-12-25': '聖誕節',
  '2027-01-01': '元旦',
  '2027-01-18': '馬丁路德金恩日',
  '2027-02-15': '華盛頓誕辰紀念日',
  '2027-03-26': '耶穌受難日',
  '2027-05-31': '陣亡將士紀念日',
  '2027-06-18': '六月節（補假）',
  '2027-07-05': '獨立紀念日（補假）',
  '2027-09-06': '勞動節',
  '2027-11-25': '感恩節',
  '2027-12-24': '聖誕節（補假）',
};
const EARLY = { '2026-12-24': '聖誕節前一天', '2027-11-26': '感恩節隔天' };

export const holidayOn = (date) => CLOSED[date] ?? null;
/** Closing time in minutes after midnight, New York. */
export const closeMinute = (date) => (EARLY[date] ? 13 * 60 : 16 * 60);

/** Holidays and short days from `from` through `days` days later, for the agenda. */
export function marketDays(from, days) {
  const to = new Date(Date.parse(from) + days * 86400000).toISOString().slice(0, 10);
  const within = ([d]) => d >= from && d <= to;
  return [
    ...Object.entries(CLOSED).filter(within).map(([date, name]) => ({ date, name, title: '美股休市', note: name })),
    // 13:00 in New York is 02:00 the next day in Taiwan while the US is on winter time, as on both short days here.
    ...Object.entries(EARLY).filter(within).map(([date, name]) => ({ date, name, title: '美股提早收盤', note: `${name}，台灣時間隔天凌晨 2 點收盤` })),
  ];
}
