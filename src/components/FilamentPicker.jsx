import filamentStyles from './FilamentPicker.module.css';
import styles from '../editor/Editor.module.css';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FILAMENT_THEMES,
  loadFilamentCatalog,
  personalSpool,
  suggestFilaments,
} from '../engine/filaments.js';
import { storedSpools } from '../project/spoolStorage.js';
import { Select } from './Controls.jsx';

const NO_RECORDS = [];
const EMPTY = { make: '', name: '', material: 'PLA', finish: '', color: '#ba705a', code: '' };
const options = (all, values) => [
  ['', all],
  ...[...new Set(values.filter(Boolean))].sort().map((v) => [v, v]),
];
const label = (spool) => `${spool.make} · ${spool.name}`;
export default function FilamentPicker({ palette, onApply }) {
  const [catalog, setCatalog] = useState(null),
    [own, setOwn] = useState(null),
    [loadError, setLoadError] = useState(''),
    [localError, setLocalError] = useState(''),
    [blocked, setBlocked] = useState(false);
  const [source, setSource] = useState('catalog'),
    [make, setMake] = useState(''),
    [material, setMaterial] = useState(''),
    [finish, setFinish] = useState(''),
    [theme, setTheme] = useState('Current palette'),
    [query, setQuery] = useState(''),
    [draft, setDraft] = useState(EMPTY);
  const [suggestion, setSuggestion] = useState(null);
  useEffect(() => {
    let alive = true;
    storedSpools()
      .then((entries) => {
        if (alive) setOwn(entries);
      })
      .catch((error) => {
        if (alive) {
          setOwn([]);
          setBlocked(true);
          setLocalError(error.message);
        }
      });
    loadFilamentCatalog()
      .then((data) => {
        if (alive) setCatalog(data);
      })
      .catch((error) => {
        if (alive) setLoadError(error.message);
      });
    return () => {
      alive = false;
    };
  }, []);
  const records = source === 'own' ? (own ?? NO_RECORDS) : (catalog?.records ?? NO_RECORDS);
  const brands = useMemo(
    () =>
      options(
        'All makes',
        records.map((s) => s.make),
      ),
    [records],
  );
  const materials = useMemo(
    () =>
      options(
        'All materials',
        records.filter((s) => !make || s.make === make).map((s) => s.material),
      ),
    [records, make],
  );
  const finishes = useMemo(
    () =>
      options(
        'All finishes',
        records
          .filter((s) => (!make || s.make === make) && (!material || s.material === material))
          .map((s) => s.finish),
      ),
    [records, make, material],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter(
      (s) =>
        (!make || s.make === make) &&
        (!material || s.material === material) &&
        (!finish || s.finish === finish) &&
        (!q ||
          `${s.make} ${s.name} ${s.material} ${s.finish} ${s.identifiers.join(' ')}`
            .toLowerCase()
            .includes(q)),
    );
  }, [records, make, material, finish, query]);
  const applied =
    palette.spools?.map((id) =>
      (id?.startsWith('own:') ? own : catalog?.records)?.find((s) => s.id === id),
    ) ?? [];
  const target = FILAMENT_THEMES.find(([id]) => id === theme)[1] ?? palette.colors;
  const matches =
    suggestion?.filtered === filtered && suggestion.target === target ? suggestion.matches : null;
  const persist = async (change) => {
    if (blocked && !change.reset) return false;
    try {
      const entries = await storedSpools(change);
      setOwn(entries);
      setBlocked(false);
      setLocalError('');
      return true;
    } catch (error) {
      setLocalError(error.message);
      return false;
    }
  };
  const add = async (e) => {
    e.preventDefault();
    try {
      if (await persist({ add: personalSpool(draft) })) setDraft(EMPTY);
    } catch (error) {
      setLocalError(error.message);
    }
  };
  const changeSource = (value) => {
    setSource(value);
    setMake('');
    setMaterial('');
    setFinish('');
  };
  return (
    <div className={filamentStyles.filamentPicker} aria-label="Filament palette">
      <Select
        label="Filament source"
        value={source}
        options={[
          ['catalog', 'Bundled catalog'],
          ['own', 'My spools'],
        ]}
        onChange={changeSource}
      />
      {loadError && source === 'catalog' && (
        <p role="alert">{loadError} You can still use My spools.</p>
      )}
      {!loadError && !catalog && source === 'catalog' && <p role="status">Loading catalog…</p>}
      {catalog && source === 'catalog' && (
        <p className={styles.controlNote}>
          {catalog.info.swatches.toLocaleString()} nominal swatches from {catalog.info.brands}{' '}
          makes, via {catalog.info.source ?? 'the bundled catalog'} (
          <a href="./filaments/LICENSE.txt" target="_blank" rel="noopener">
            {catalog.info.license ?? 'license'} license
          </a>
          ).
        </p>
      )}
      <Select
        label="Make"
        value={make}
        options={brands}
        onChange={(v) => {
          setMake(v);
          setMaterial('');
          setFinish('');
        }}
      />
      <Select
        label="Material"
        value={material}
        options={materials}
        onChange={(v) => {
          setMaterial(v);
          setFinish('');
        }}
      />
      <Select label="Finish" value={finish} options={finishes} onChange={setFinish} />
      <label className={styles.projectNameField}>
        Search filaments
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or product code"
        />
      </label>
      <Select
        label="Palette target"
        value={theme}
        options={FILAMENT_THEMES.map(([id]) => [id, id])}
        onChange={setTheme}
      />
      <div className={filamentStyles.filamentActions}>
        <button
          type="button"
          className={styles.secondaryAction}
          disabled={!filtered.length}
          onClick={() =>
            setSuggestion({ filtered, target, matches: suggestFilaments(filtered, target) })
          }
        >
          Suggest palette
        </button>
        <span>{filtered.length.toLocaleString()} results</span>
      </div>
      {matches && (
        <>
          <ul className={filamentStyles.filamentSwatches} aria-label="Suggested filaments">
            {matches.map((spool, index) => (
              <li key={index}>
                <span
                  className={filamentStyles.filamentChip}
                  style={{ background: spool?.colors[0] ?? target[index] }}
                />
                {spool ? (
                  <span>
                    <strong>{label(spool)}</strong>
                    <small>{[spool.material, spool.finish].filter(Boolean).join(' · ')}</small>
                  </span>
                ) : (
                  <span>No distinct match</span>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={styles.secondaryAction}
            disabled={!matches.some(Boolean)}
            onClick={() =>
              onApply(
                matches.map((spool, i) => spool?.colors[0] ?? target[i]),
                matches.map((s) => s?.id ?? null),
              )
            }
          >
            Apply suggested colours
          </button>
          <p className={styles.controlNote}>
            Swatches approximate appearance; check the actual spool, material and stock before
            printing.
          </p>
        </>
      )}
      {applied.some(Boolean) && (
        <ul className={filamentStyles.filamentSwatches} aria-label="Assigned filaments">
          {applied.map(
            (spool, i) =>
              spool && (
                <li key={i}>
                  <span
                    className={filamentStyles.filamentChip}
                    style={{ background: palette.colors[i] }}
                  />
                  <span>
                    <strong>{label(spool)}</strong>
                    {spool.identifiers.length > 0 && (
                      <small>{spool.identifiers.slice(0, 3).join(' · ')}</small>
                    )}
                  </span>
                </li>
              ),
          )}
        </ul>
      )}
      {source === 'own' && own && (
        <details className={filamentStyles.ownSpools}>
          <summary>Manage my spools ({own.length})</summary>
          <form onSubmit={add}>
            {Object.entries({
              make: 'Spool make',
              name: 'Spool colour name',
              material: 'Spool material',
              finish: 'Spool finish',
              code: 'SKU or note',
            }).map(([key, text]) => (
              <label className={styles.projectNameField} key={key}>
                {text}
                <input
                  maxLength={72}
                  required={['make', 'name', 'material'].includes(key)}
                  value={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                />
              </label>
            ))}
            <label className={styles.backgroundControl}>
              Spool swatch
              <input
                type="color"
                value={draft.color}
                onChange={(e) => setDraft({ ...draft, color: e.target.value })}
              />
            </label>
            <button type="submit" disabled={blocked} className={styles.secondaryAction}>
              Save spool locally
            </button>
          </form>
          <ul className={filamentStyles.filamentSwatches} aria-label="My spools">
            {own.map((spool) => (
              <li key={spool.id}>
                <span
                  className={filamentStyles.filamentChip}
                  style={{ background: spool.colors[0] }}
                />
                <span>{label(spool)}</span>
                <button
                  type="button"
                  className={styles.textButton}
                  aria-label={`Remove ${label(spool)}`}
                  onClick={() => persist({ remove: spool.id })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {blocked && (
            <>
              <p>Your saved spool list could not be read. It has not been replaced.</p>
              <button
                type="button"
                onClick={() => {
                  if (
                    !window.confirm(
                      'Permanently replace the unreadable spool list with an empty list?',
                    )
                  )
                    return;
                  void persist({ reset: true });
                }}
              >
                Reset saved spool list
              </button>
            </>
          )}
          {localError && <p role="alert">{localError}</p>}
        </details>
      )}
    </div>
  );
}
