// US releases that move the whole market. Dates and times are New York time, copied from the publishers (checked 2026-12-24):
//   BLS   https://www.bls.gov/schedule/news_release/cpi.htm (also ppi.htm, empsit.htm)
//   BEA   https://apps.bea.gov/API/signup/release_dates.json
//   Census https://www.census.gov/retail/release_schedule.html
//   Fed   https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm (minutes: three weeks after the decision)
// Data sites were a day off, so they only supply the numbers (scripts/fetch-calendar.mjs). Add 2028 before the end of 2027.
export const KINDS = {
  fomc: { title: '聯準會利率決議', time: '14:00', top: true, why: '決定升息、降息或不動。半小時後主席開記者會，股市常在這段時間大幅波動。' },
  minutes: { title: '聯準會會議紀錄', time: '14:00', why: '上次利率會議的討論內容，看官員對升降息的想法。' },
  cpi: { title: 'CPI 消費者物價', time: '08:30', top: true, why: '看物價漲得多快。比預估高，市場會擔心降息變慢。' },
  jobs: { title: '非農就業報告', time: '08:30', top: true, why: '新增工作數和失業率。太強或太弱，都會改變市場對利率的看法。' },
  gdp: { title: 'GDP 與 PCE 物價', time: '08:30', top: true, why: '經濟成長和聯準會最看重的物價指標，同一天公布。' },
  ppi: { title: 'PPI 生產者物價', time: '08:30', why: '工廠端的物價，常拿來推測之後的消費者物價。' },
  retail: { title: '零售銷售', time: '08:30', why: '美國人花錢的力道，看消費有沒有變弱。' },
};

const DATES = {
  fomc: ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-11-17'],
  cpi: ['2027-01-13', '2027-02-11', '2027-03-10', '2027-04-13', '2027-05-12', '2027-06-10', '2027-07-14', '2027-08-11', '2027-09-14', '2027-10-14', '2027-11-10', '2027-12-10'],
  jobs: ['2027-01-08', '2027-02-05', '2027-03-05', '2027-04-02', '2027-05-07', '2027-06-04', '2027-07-02', '2027-08-06', '2027-09-03', '2027-10-08', '2027-11-05', '2027-12-03'],
  gdp: ['2026-12-23', '2027-01-28', '2027-02-25', '2027-03-31', '2027-04-29', '2027-05-27', '2027-06-25', '2027-07-29', '2027-08-25', '2027-09-30', '2027-10-28', '2027-11-24', '2027-12-22'],
  ppi: ['2027-01-14', '2027-02-12', '2027-03-12', '2027-04-14', '2027-05-13', '2027-06-11', '2027-07-15', '2027-08-10', '2027-09-10', '2027-10-15', '2027-11-12', '2027-12-15'],
  retail: ['2027-01-15', '2027-02-17', '2027-03-16', '2027-04-16', '2027-05-14', '2027-06-16', '2027-07-16', '2027-08-16', '2027-09-16', '2027-10-15', '2027-11-16', '2027-12-15'],
};
const after = (date, days) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
DATES.minutes = ['2026-12-30', ...DATES.fomc.map((d) => after(d, 21))];

/** [{ date, kind }] from `from` through `days` days later, in time order. */
export function macroEvents(from, days) {
  const to = after(from, days);
  return Object.entries(DATES)
    .flatMap(([kind, dates]) => dates.filter((d) => d >= from && d <= to).map((date) => ({ date, kind })))
    .sort((a, b) => a.date.localeCompare(b.date) || KINDS[a.kind].time.localeCompare(KINDS[b.kind].time));
}
