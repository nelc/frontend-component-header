import { useEffect, useState } from 'react';
import {
  getCachedShell, isShellStale, loadShell, loadPrograms, getCachedPrograms,
} from './api';

const sameShell = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * The tenant shell. The last known copy is returned at once (so the chrome paints complete), and a copy that is
 * missing or old is fetched in the background; the state changes only when the payload really differs.
 *
 * @returns {{status: 'loading'|'ready'|'error', shell: object|null}}
 */
export const useFxShell = () => {
  const [result, setResult] = useState(() => {
    const cached = getCachedShell();
    return cached ? { status: 'ready', shell: cached } : { status: 'loading', shell: null };
  });

  useEffect(() => {
    let cancelled = false;
    if (!isShellStale()) { return undefined; }
    loadShell()
      .then((shell) => {
        if (cancelled) { return; }
        setResult((current) => (
          current.status === 'ready' && sameShell(current.shell, shell) ? current : { status: 'ready', shell }
        ));
      })
      .catch(() => {
        // A failed refresh keeps the copy already on screen; only a first load with nothing cached is an error.
        if (!cancelled) { setResult((current) => (current.shell ? current : { status: 'error', shell: null })); }
      });
    return () => { cancelled = true; };
  }, []);

  return result;
};

/** Learner stats + resume card data; stays null if the call fails (the menu then just omits them). */
export const useLearnerPrograms = (enabled) => {
  const [programs, setPrograms] = useState(() => (enabled ? getCachedPrograms() : null));

  useEffect(() => {
    let cancelled = false;
    if (!enabled) { return undefined; }
    loadPrograms()
      .then((data) => { if (!cancelled) { setPrograms(data); } })
      .catch(() => { /* counts and resume are optional */ });
    return () => { cancelled = true; };
  }, [enabled]);

  return programs;
};
