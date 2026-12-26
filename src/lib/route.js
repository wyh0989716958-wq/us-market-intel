// The open page and detail panel live in the address (#groups, #cands/FTNT). A reload or a shared link comes
// back to the same place, and the back button closes a panel or returns to the page before.
import { useCallback, useEffect, useState } from 'react';

const TABS = ['today', 'cands', 'etf', 'groups', 'rules', 'news', 'calendar', 'more', 'watch'];
const read = () => {
  const [tab, open] = window.location.hash.slice(1).split('/');
  return { tab: TABS.includes(tab) ? tab : 'today', open: /^[A-Z][A-Z.]{0,7}$/.test(open ?? '') ? open : null };
};
const write = ({ tab, open }) => `#${tab}${open ? `/${open}` : ''}`;

export function useRoute() {
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const sync = () => setRoute(read());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const setTab = useCallback((tab) => {
    const next = { tab, open: null };
    if (write(next) !== window.location.hash) window.history.pushState(null, '', write(next));
    setRoute(next);
  }, []);

  const openPanel = useCallback((sym) => {
    const next = { ...read(), open: sym };
    window.history.pushState({ panel: true }, '', write(next));
    setRoute(next);
  }, []);

  const closePanel = useCallback(() => {
    if (window.history.state?.panel) window.history.back(); // opened here: popstate closes it
    else {
      const next = { ...read(), open: null }; // opened by a link: there is nothing to go back to
      window.history.replaceState(null, '', write(next));
      setRoute(next);
    }
  }, []);

  return { ...route, setTab, openPanel, closePanel };
}
