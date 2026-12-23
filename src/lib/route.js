// The open tab and detail panel live in the address (#groups, #cands/FTNT). A reload or a shared link comes
// back to the same place, and the phone's back button closes a panel instead of leaving the site.
import { useCallback, useEffect, useState } from 'react';

const TABS = ['cands', 'groups', 'watch', 'news', 'more'];
const read = () => {
  const [tab, open] = window.location.hash.slice(1).split('/');
  return { tab: TABS.includes(tab) ? tab : 'cands', open: /^[A-Z][A-Z.]{0,7}$/.test(open ?? '') ? open : null };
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
    window.history.replaceState(null, '', write(next));
    setRoute(next);
  }, []);

  const openPanel = useCallback((sym) => {
    const next = { ...read(), open: sym };
    window.history.pushState({ panel: true }, '', write(next));
    setRoute(next);
  }, []);

  const closePanel = useCallback(() => {
    if (window.history.state?.panel) window.history.back(); // opened here: popstate closes it
    else setTab(read().tab); // opened by a link: there is nothing to go back to
  }, [setTab]);

  return { ...route, setTab, openPanel, closePanel };
}
