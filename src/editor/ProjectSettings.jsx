import styles from './Editor.module.css';
import { Section, Select } from '../components/Controls.jsx';
import { createDefaultProject, PRINTERS, usePrinterPreset } from '../engine/project.js';
import { magnetBaseThickness } from '../engine/magnets.js';

export default function ProjectSettings({ project, controls, actions, units }) {
  const { slider, toggle } = controls;
  const { randomize, replace, update, beginEdit, endEdit } = actions;

  return (
    <>
      <Section
        title="Print profile"
        defaultOpen={false}
        onReset={() => replace({ ...project, print: createDefaultProject().print })}
      >
        <Select
          label="Printer"
          value={project.print.preset}
          options={[['custom', 'Custom'], ...PRINTERS.map((p) => [p.id, p.name])]}
          onChange={(id) => replace(usePrinterPreset(project, id))}
        />
        {slider('print', 'bedX', 'Bed width', 5, 1000, 1, 'mm')}
        {slider('print', 'bedY', 'Bed depth', 5, 1000, 1, 'mm')}
        {slider('print', 'bedZ', 'Build height', 5, 1000, 1, 'mm')}
        {slider('print', 'margin', 'Plate margin', 0, 50, 0.5, 'mm')}
        {slider('print', 'spacing', 'Part spacing', 0.5, 30, 0.5, 'mm')}
        {slider('print', 'minFeature', 'Minimum feature', 0.1, 5, 0.1, 'mm')}
        {slider('print', 'nozzle', 'Nozzle diameter', 0.2, 1.2, 0.05, 'mm')}
        {toggle('print', 'engrave', 'Engrave rear IDs')}
        {toggle('print', 'magnets', 'Magnet pockets')}
        {project.print.magnets && (
          <>
            {slider('print', 'magnetDiameter', 'Magnet diameter', 2, 20, 0.5, 'mm')}
            {slider('print', 'magnetDepth', 'Magnet thickness', 0.5, 10, 0.5, 'mm')}
            <p className={styles.controlNote}>
              Each part gets a round pocket on its back for a disc magnet, so the relief can hang on
              a steel sheet or magnetic board. Pockets need a base of at least{' '}
              {magnetBaseThickness(project.print.magnetDepth)} mm
              {project.shape.baseThickness < magnetBaseThickness(project.print.magnetDepth)
                ? ` (currently ${project.shape.baseThickness} mm; raise Shape › Base thickness)`
                : ''}
              . Print one test part to check the fit.
            </p>
          </>
        )}
        <p className={styles.controlNote}>
          Portable 3MF uses these build dimensions. A native export instead uses the loaded slicer
          template’s bed and nozzle settings.
        </p>
      </Section>
      <Section
        title="Scene"
        onRandomize={() => randomize('view')}
        defaultOpen={false}
        onReset={() => replace({ ...project, view: createDefaultProject().view })}
      >
        {toggle('view', 'edges', 'Show edges')}
        {toggle('view', 'wireframe', 'Show triangle wires')}
        {slider('view', 'lightAngle', 'Light angle', 0, 360, 1, '°')}
        <label className={styles.backgroundControl}>
          Background{' '}
          <input
            type="color"
            value={project.view.background}
            onChange={(e) => update('view', 'background', e.target.value)}
          />
        </label>
      </Section>
      <Section title="Project settings" defaultOpen={false}>
        <Select
          label="Display units"
          value={units.units}
          options={[
            ['mm', 'Millimetres'],
            ['in', 'Inches'],
          ]}
          onChange={units.setUnits}
        />
        <p className={styles.controlNote}>
          Inches apply to design sizes on this device. Printer settings, exports and share links
          stay in millimetres.
        </p>
        <label className={styles.projectNameField}>
          Project title
          <input
            maxLength={80}
            value={project.title}
            onChange={(event) => update(null, 'title', event.target.value)}
            onFocus={beginEdit}
            onBlur={endEdit}
          />
        </label>
      </Section>
    </>
  );
}
