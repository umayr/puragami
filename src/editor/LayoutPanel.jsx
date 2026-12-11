import styles from './Editor.module.css';
import { Section, Select } from '../components/Controls.jsx';
import { createDefaultProject, FOOTPRINTS, minimumGap, SILHOUETTES } from '../engine/project.js';
import { changeFootprint } from './design.js';
import { formatSize, useUnits } from './units.js';

export default function LayoutPanel({ project, controls, actions }) {
  const { slider, select, toggle } = controls;
  const { randomize, replace, update, importStencil, size } = actions;
  const units = useUnits();
  return (
    <Section
      title="Layout"
      onRandomize={() => randomize('layout')}
      onReset={() => replace({ ...project, layout: createDefaultProject().layout })}
    >
      <Select
        label="Footprint"
        value={project.layout.footprint}
        options={FOOTPRINTS}
        onChange={(footprint) =>
          update(null, 'layout', (layout) => changeFootprint(layout, footprint))
        }
      />
      {project.layout.footprint === 'organic' && (
        <>
          {slider('layout', 'cellJitter', 'Cell irregularity', 0, 1, 0.05)}
          {slider('layout', 'cellSeed', 'Cell seed', 0, 4294967295, 1)}
          {slider('layout', 'cellRounding', 'Cell rounding', 0.25, 1, 0.05)}
          <p className={styles.controlNote}>
            Cells vary in size. Tile size sets their average pitch; part IDs still follow the
            original grid.
          </p>
        </>
      )}
      {select('layout', 'silhouette', 'Silhouette', SILHOUETTES)}
      {project.layout.silhouette === 'stencil' && (
        <div className={styles.stencilControls}>
          <label className={styles.stencilLabel}>
            Load stencil image
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={importStencil} />
          </label>
          {toggle('layout', 'stencilInvert', 'Invert stencil')}
          <p className={styles.controlNote}>
            Light pixels keep tiles; dark or transparent pixels hide them. Adjust rows and columns
            for the aspect ratio. The image stays local; a share link contains only its tile mask.
          </p>
        </div>
      )}
      {project.layout.footprint === 'pentagon' && (
        <p className={styles.controlNote}>
          Regular pentagons leave space between tiles; they do not tessellate.
        </p>
      )}
      {slider('layout', 'rows', 'Rows', 1, 100, 1)}
      {slider('layout', 'columns', 'Columns', 1, 100, 1)}
      {slider('layout', 'tileSize', 'Tile size', 5, 200, 1, 'mm')}
      {slider(
        'layout',
        'gap',
        'Gap',
        minimumGap(project.layout.footprint),
        20,
        project.layout.footprint === 'organic' ? 0.05 : 0.5,
        'mm',
      )}
      <div className={styles.measurement}>
        {project.layout.silhouette === 'full' ? 'Overall size' : 'Grid envelope'}{' '}
        <strong>{formatSize(size.width, size.height, units)}</strong>
      </div>
    </Section>
  );
}
