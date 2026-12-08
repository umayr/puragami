import styles from './Editor.module.css';
import { Section, Select } from '../components/Controls.jsx';
import { createDefaultProject, BASES, SHAPE_GROUPS } from '../engine/project.js';
import { shapeControls, PROFILE_CONTROLS } from './design.js';

export default function ShapePanel({ project, controls, actions }) {
  const { slider, select, toggle, set } = controls;
  const { randomize, replace } = actions;
  const family = project.shape.family;
  return (
    <Section
      title="Shape"
      onRandomize={() => randomize('shape')}
      onReset={() => replace({ ...project, shape: createDefaultProject().shape })}
    >
      <Select
        label="Shape"
        value={family}
        groups={SHAPE_GROUPS}
        onChange={set('shape', 'family')}
      />
      {select('shape', 'base', 'Base profile', BASES)}
      {slider('shape', 'baseThickness', 'Base thickness', 0.2, 20, 0.1, 'mm')}
      {project.shape.base !== 'straight' &&
        slider('shape', 'baseInset', 'Base inset', 0.02, 0.22, 0.01)}
      {slider('shape', 'minHeight', 'Minimum height', 1, 200, 1, 'mm')}
      {slider('shape', 'maxHeight', 'Maximum height', 1, 200, 1, 'mm')}
      {shapeControls(family).map((key) => {
        const [label, ...args] = PROFILE_CONTROLS[key];
        const coral = ['coral', 'sponge', 'flared'].includes(family);
        return slider(
          'shape',
          key,
          coral && key === 'taper'
            ? 'Mouth width'
            : coral && key === 'lobes'
              ? 'Coral lobes'
              : label,
          ...args,
        );
      })}
      {family === 'flared' && (
        <>
          {slider('shape', 'rimThickness', 'Rim thickness', 0.6, 5, 0.05, 'mm')}
          {slider('shape', 'rimTilt', 'Rim tilt', 0, 0.85, 0.05)}
        </>
      )}
      {family === 'sponge' && (
        <>
          {select('shape', 'pores', 'Pore type', [
            ['cups', 'Closed cups'],
            ['through', 'Through-pores'],
          ])}
          <p className={styles.controlNote}>
            Several mouths grow from each tile. Through-pores open at the rear and use manual
            assembly labels instead of engraving.
          </p>
        </>
      )}
      {['peak', 'ridge', 'taper', 'coral', 'cone', 'mushroom', 'sponge', 'flared'].includes(
        family,
      ) && (
        <>
          {slider('shape', 'offsetX', 'Offset X', -0.45, 0.45, 0.01)}
          {slider('shape', 'offsetY', 'Offset Y', -0.45, 0.45, 0.01)}
        </>
      )}
      {family === 'surface' ? (
        <>
          {slider('shape', 'detail', 'Surface detail', 1, 3, 1)}
          <p className={styles.controlNote}>
            Samples one pattern across the panel. Each tile is still a separate solid, with the gap
            set in Layout.
          </p>
        </>
      ) : (
        <>
          {slider('shape', 'rotation', 'Rotation', 0, 360, 1, '°')}
          {toggle('shape', 'alternate', 'Alternate rotation')}
          {select('shape', 'pose', 'Tile pose', [
            ['fixed', 'Fixed'],
            ['flow', 'Follow pattern slope'],
            ['scatter', 'Seeded scatter'],
          ])}
          {project.shape.pose !== 'fixed' &&
            slider('shape', 'variation', 'Pose variation', 0, 1, 0.05)}
          <p className={styles.controlNote}>
            Pose changes the relief without moving its base or changing its assembly ID.
          </p>
        </>
      )}
      {slider('shape', 'paramVariation', 'Parameter variation', 0, 1, 0.05)}
      {(project.shape.paramVariation > 0 || family === 'sponge') &&
        slider('shape', 'paramSeed', 'Variation seed', 0, 4294967295, 1)}
      {(project.shape.paramVariation > 0 || family === 'sponge') && (
        <p className={styles.controlNote}>
          {family === 'surface'
            ? 'Varies base thickness and inset only; the surface stays continuous.'
            : 'Varies the active shape dimensions per tile without changing the grid, colours or part IDs.'}
        </p>
      )}
    </Section>
  );
}
