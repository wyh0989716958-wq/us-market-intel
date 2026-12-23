import { useEffect, useState } from 'react';

/** Forecast and previous numbers for the releases. The page works without them. */
export function useCalendar(stamp) {
  const [values, setValues] = useState({});
  useEffect(() => {
    let on = true;
    fetch('./data/calendar.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => on && j?.v === 1 && setValues(j.values))
      .catch(() => {});
    return () => { on = false; };
  }, [stamp]);
  return values;
}
