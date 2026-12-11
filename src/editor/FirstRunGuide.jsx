import styles from './Editor.module.css';
import { useState } from 'react';
import { X } from 'lucide-react';

const KEY = 'puragami.guide.v1';
const STEPS = [
  ['Design', 'Start from a preset, then shape the layout, tiles and pattern.'],
  ['Colour', 'Choose a palette, optionally matched to real filaments.'],
  ['Export', 'Download STL parts or packed 3MF plates with filament estimates.'],
  ['Assemble', 'Follow the numbered assembly map; IDs are on each part’s back.'],
];

function seen() {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'dismissed';
  } catch {
    return false;
  }
}

/** A one-time, dismissible overview of the workflow for first visits on this device. */
export default function FirstRunGuide() {
  const [open, setOpen] = useState(() => !seen());
  if (!open) return null;
  const dismiss = () => {
    setOpen(false);
    try {
      globalThis.localStorage?.setItem(KEY, 'dismissed');
    } catch {
      // Without storage the guide simply returns next visit.
    }
  };
  return (
    <section className={styles.guide} aria-label="How Puragami works">
      <ol>
        {STEPS.map(([title, text], i) => (
          <li key={title}>
            <span className={styles.guideNumber} aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <strong>{title}</strong> {text}
            </span>
          </li>
        ))}
      </ol>
      <button type="button" className={styles.guideDismiss} onClick={dismiss}>
        Got it
      </button>
      <button
        type="button"
        className={[styles.iconButton, styles.guideClose].join(' ')}
        aria-label="Dismiss guide"
        onClick={dismiss}
      >
        <X size={16} />
      </button>
    </section>
  );
}
