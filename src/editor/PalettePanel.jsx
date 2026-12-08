import styles from './Editor.module.css';
import { lazy, useState } from 'react';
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
      <div className={styles.colorInputs}>
        {project.palette.colors.map((color, i) => (
          <label key={i}>
            Colour {i + 1}
            <input
              type="color"
              value={color}
              onChange={(e) => {
                const colors = [...project.palette.colors],
                  spools = project.palette.spools.length ? [...project.palette.spools] : [];
                colors[i] = e.target.value;
                if (spools.length) spools[i] = null;
                changeColours(colors, spools);
              }}
              onFocus={beginEdit}
              onBlur={endEdit}
            />
          </label>
        ))}
      </div>
      <div className={styles.paletteActions}>
        <button
          type="button"
          disabled={project.palette.colors.length >= 8}
          onClick={() =>
            changeColours(
              [...project.palette.colors, project.palette.colors.at(-1)],
              project.palette.spools.length ? [...project.palette.spools, null] : [],
            )
          }
        >
          Add colour
        </button>
        <button
          type="button"
          disabled={project.palette.colors.length <= 1}
          onClick={() =>
            changeColours(project.palette.colors.slice(0, -1), project.palette.spools.slice(0, -1))
          }
        >
          Remove colour
        </button>
      </div>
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
