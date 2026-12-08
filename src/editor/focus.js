import { useEffect } from 'react';

const focusable = 'button:not(:disabled), input:not(:disabled), select, summary';

export function useDrawerFocus(open, drawerRef, close, closeOnDesktop) {
  useEffect(() => {
    if (!open) return;
    const drawer = drawerRef.current;
    const desktop = window.matchMedia('(min-width: 801px)');
    drawer.querySelector('[aria-label="Close controls"]')?.focus();
    const onResize = () => {
      if (desktop.matches) closeOnDesktop();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const closed = [...drawer.querySelectorAll('details:not([open])')];
      const items = [...drawer.querySelectorAll(focusable)].filter(
        (element) =>
          element.getClientRects().length &&
          closed.every(
            (details) => !details.contains(element) || details.firstElementChild?.contains(element),
          ),
      );
      if (!items.length) return;
      // WebKit can skip buttons in the native tab order on macOS.
      event.preventDefault();
      const current = items.indexOf(document.activeElement);
      const start = current < 0 && event.shiftKey ? 0 : current;
      const step = event.shiftKey ? -1 : 1;
      items[(start + step + items.length) % items.length].focus();
    };
    desktop.addEventListener('change', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      desktop.removeEventListener('change', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, drawerRef, close, closeOnDesktop]);
}
