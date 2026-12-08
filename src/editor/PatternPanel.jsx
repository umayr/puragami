import styles from './Editor.module.css';
import { Section, Select } from '../components/Controls.jsx';
import { createDefaultProject, FIELD_TYPES } from '../engine/project.js';

export default function PatternPanel({ project, controls, actions }) {
  const { slider, select, toggle } = controls;
  const { randomize, replace, update, importStencil } = actions;
  const field = project.field.type,
    family = project.shape.family;
  return (
    <Section
      title="Pattern"
      onRandomize={() => randomize('field')}
      onReset={() => replace({ ...project, field: createDefaultProject().field })}
    >
      {select('field', 'type', 'Pattern', FIELD_TYPES)}
      {field === 'height-map' && (
        <div className={styles.stencilControls}>
          <label className={styles.stencilLabel}>
            Load height map image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => importStencil(event, true)}
            />
          </label>
          <p className={styles.controlNote}>
            Light pixels raise the relief. Only a 24 × 24 luminance grid is stored or shared; the
            image stays local.
          </p>
        </div>
      )}
      {!['bulge', 'crater', 'height-map'].includes(field) &&
        slider('field', 'frequency', 'Frequency', 0.1, 12, 0.1)}
      {['wave', 'fold'].includes(field) && slider('field', 'angle', 'Angle', 0, 360, 1, '°')}
      {['wave', 'rings', 'fold', 'spiral', 'ripple'].includes(field) &&
        slider('field', 'phase', 'Phase', 0, 360, 1, '°')}
      {['rings', 'bulge', 'crater', 'spiral', 'ripple'].includes(field) && (
        <>
          {slider('field', 'centerX', 'Centre X', 0, 1, 0.01)}
          {slider('field', 'centerY', 'Centre Y', 0, 1, 0.01)}
        </>
      )}
      {['rings', 'bulge', 'crater', 'spiral'].includes(field) &&
        slider('field', 'radius', 'Radius', 0.05, 2, 0.01)}
      {['bulge', 'fold', 'crater'].includes(field) &&
        slider('field', 'falloff', 'Falloff', 0.2, 8, 0.1)}
      {['fold', 'ripple'].includes(field) &&
        slider(
          'field',
          'warp',
          field === 'ripple' ? 'Ripple interference' : 'Fold bend',
          0,
          2,
          0.05,
        )}
      {['spiral', 'mosaic'].includes(field) &&
        slider('field', 'repeat', field === 'spiral' ? 'Spiral arms' : 'Motif levels', 2, 8, 1)}
      {(['noise', 'mosaic'].includes(field) ||
        (family !== 'surface' && project.shape.pose === 'scatter')) &&
        slider('field', 'seed', 'Seed', 0, 4294967295, 1)}
      {field === 'noise' && slider('field', 'octaves', 'Octaves', 1, 6, 1)}
      <Select
        label="Height bands"
        value={String(project.field.levels)}
        options={[
          ['0', 'Smooth'],
          ...Array.from({ length: 11 }, (_, i) => [String(i + 2), `${i + 2} levels`]),
        ]}
        onChange={(value) => update('field', 'levels', Number(value))}
      />
      {toggle('field', 'invert', 'Invert pattern')}
    </Section>
  );
}
