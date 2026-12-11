import styles from './Editor.module.css';
import { lazy, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { Section, Select } from '../components/Controls.jsx';
import { createDefaultProject, PALETTES, reassignColours } from '../engine/project.js';
const FilamentPicker = lazy(() => import('../components/FilamentPicker.jsx'));

export default function PalettePanel({ project, controls, actions }) {
  const { slider, select } = controls;
  const { randomize, replace, update, beginEdit, endEdit } = actions;
  const [showFilaments, setShowFilaments] = useState(false);
  const changeColours = (colors, spools = []) =>
    update(null, 'palette', (value) => ({ ...value, colors, spools }));
  const { colors, spools } = project.palette;
  // Spools are optional and, when present, stay aligned with their colour.
  const edit = (change) => {
    const nextColors = [...colors],
      nextSpools = spools.length ? [...spools] : [];
    change(nextColors, nextSpools);
    changeColours(nextColors, nextSpools);
  };
  const swap = (list, a, b) => {
    if (list.length) [list[a], list[b]] = [list[b], list[a]];
  };
  return (
    <Section
      title="Palette"
      onRandomize={() => randomize('palette')}
      onReset={() =>
        replace(reassignColours({ ...project, palette: createDefaultProject().palette }))
      }
    >
      <Select
        label="Colour by"
        value={project.palette.mode}
        options={[
          ['height', 'Pattern at assignment'],
          ['position', 'Column at assignment'],
          ['solid', 'Solid'],
        ]}
        onChange={(mode) => replace(reassignColours(project, mode))}
      />
      <p className={styles.controlNote}>Tile colours are locked while you edit the geometry.</p>
      {project.palette.mode !== 'solid' && (
        <>
          {slider('palette', 'randomAmount', 'Colour randomness', 0, 1, 0.05)}
          {project.palette.randomAmount > 0 && (
            <>
              {select('palette', 'randomStyle', 'Colour distribution', [
                ['scatter', 'Seeded scatter'],
                ['clusters', 'Seeded clusters'],
              ])}
              {slider('palette', 'randomSeed', 'Colour seed', 0, 4294967295, 1)}
            </>
          )}
        </>
      )}
      <button
        type="button"
        className={styles.secondaryAction}
        disabled={project.palette.mode === 'solid'}
        onClick={() => replace(reassignColours(project))}
      >
        Reassign from current design
      </button>
      <div className={styles.paletteLabel}>Preset palettes</div>
      <div className={styles.paletteList}>
        {PALETTES.map((p, i) => (
          <button
            type="button"
            key={`${p.name}-${i}`}
            className={styles.paletteChoice}
            aria-label={`Use ${p.name} palette`}
            title={p.name}
            onClick={() => changeColours([...p.colors])}
          >
            {p.colors.map((color, j) => (
              <span key={j} style={{ background: color }} />
            ))}
          </button>
        ))}
      </div>
      <div className={styles.paletteLabel}>
        {project.palette.mode === 'position'
          ? 'Colours, left to right'
          : project.palette.mode === 'solid'
            ? 'Colours (solid uses the first)'
            : 'Colours, lowest to highest'}
      </div>
      <ol className={styles.colourRows} aria-label="Palette colours">
        {colors.map((color, i) => (
          <li key={i}>
            <input
              type="color"
              aria-label={`Colour ${i + 1}`}
              value={color}
              onChange={(e) =>
                edit((c, sp) => {
                  c[i] = e.target.value;
                  if (sp.length) sp[i] = null;
                })
              }
              onFocus={beginEdit}
              onBlur={endEdit}
            />
            <span className={styles.colourName}>Colour {i + 1}</span>
            <HexField
              index={i}
              color={color}
              onChange={(hex) =>
                edit((c, sp) => {
                  c[i] = hex;
                  if (sp.length) sp[i] = null;
                })
              }
            />
            <span className={styles.colourTools}>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={`Move colour ${i + 1} up`}
                title="Move up"
                disabled={i === 0}
                onClick={() =>
                  edit((c, sp) => {
                    swap(c, i, i - 1);
                    swap(sp, i, i - 1);
                  })
                }
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={`Move colour ${i + 1} down`}
                title="Move down"
                disabled={i === colors.length - 1}
                onClick={() =>
                  edit((c, sp) => {
                    swap(c, i, i + 1);
                    swap(sp, i, i + 1);
                  })
                }
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={`Remove colour ${i + 1}`}
                title="Remove"
                disabled={colors.length <= 1}
                onClick={() =>
                  edit((c, sp) => {
                    c.splice(i, 1);
                    if (sp.length) sp.splice(i, 1);
                  })
                }
              >
                <Trash2 size={15} />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.addColour}
        disabled={colors.length >= 8}
        onClick={() =>
          edit((c, sp) => {
            c.push(c.at(-1));
            if (sp.length) sp.push(null);
          })
        }
      >
        <Plus size={15} /> Add colour
      </button>
      <button
        type="button"
        className={styles.secondaryAction}
        aria-expanded={showFilaments}
        onClick={() => setShowFilaments((v) => !v)}
      >
        {showFilaments ? 'Hide filament palette' : 'Match filament colours'}
      </button>
      {showFilaments && (
        <OptionalFeature name="Filament picker" fallback={<p>Loading filament controls…</p>}>
          <FilamentPicker palette={project.palette} onApply={changeColours} />
        </OptionalFeature>
      )}
    </Section>
  );
}

const HEX = /^#?([0-9a-f]{6})$/i;

/** A hex text field that applies only valid #rrggbb values, on Enter or blur. */
function HexField({ index, color, onChange }) {
  const [draft, setDraft] = useState(null);
  const commit = () => {
    const match = (draft ?? '').trim().match(HEX);
    if (match && `#${match[1].toLowerCase()}` !== color) onChange(`#${match[1].toLowerCase()}`);
    setDraft(null);
  };
  const invalid = draft !== null && !HEX.test(draft.trim());
  return (
    <input
      className={styles.hexField}
      aria-label={`Colour ${index + 1} hex`}
      aria-invalid={invalid || undefined}
      spellCheck={false}
      maxLength={7}
      value={draft ?? color}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(null);
          e.currentTarget.blur();
        }
      }}
    />
  );
}
