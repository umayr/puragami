import featureStyles from './PlateExport.module.css';
import styles from '../editor/Editor.module.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { plateSettings, filamentMappingError, plateOutlines } from '../export/preview.js';

import { mixedPlateColours, PLATE_GROUPS } from '../export/packing.js';
import { Select } from './Controls.jsx';

const formats = [
  ['portable', 'Portable 3MF · geometry only'],
  ['bambu', 'Bambu Studio project · native'],
  ['prusa', 'PrusaSlicer project · native'],
];

export default function PlateExport({ project, ready, onExport }) {
  const [format, setFormat] = useState('portable');
  const [group, setGroup] = useState('color');
  const [heightBand, setBand] = useState('10');
  const [reserve, setReserve] = useState('0');
  const [source, setSource] = useState(null);
  const [filaments, setFilaments] = useState({});
  const [plateNumber, selectPlate] = useState(1);
  const sequence = useRef(0),
    worker = useRef(null),
    fileId = useRef(0);
  const [result, setResult] = useState(null);
  const native = format !== 'portable';
  const settings = useMemo(
    () => plateSettings(group, heightBand, reserve),
    [group, heightBand, reserve],
  );
  const request = useMemo(
    () => ({ project, format, settings, source }),
    [project, format, settings, source],
  );
  useEffect(() => {
    const instance = new Worker(new URL('../workers/plates.worker.js', import.meta.url), {
      type: 'module',
    });
    worker.current = instance;
    return () => {
      instance.terminate();
      worker.current = null;
    };
  }, []);
  useEffect(() => {
    if (native && !source) return;
    const instance = worker.current,
      id = ++sequence.current;
    instance.onmessage = ({ data }) => {
      if (data.id === id) setResult({ request, ...data });
    };
    instance.onerror = () =>
      setResult({
        request,
        parts: [],
        plates: [],
        error: 'Plate planning failed. Close and reopen Export to retry.',
      });
    instance.postMessage({ id, project, settings, format, file: source?.file, fileId: source?.id });
    return () => {
      instance.onmessage = null;
      instance.onerror = null;
    };
  }, [request, project, native, format, settings, source]);
  const plan = result?.request === request ? result : { parts: [], plates: [], error: '' };
  const { parts, template } = plan;
  const print = template ? { ...project.print, ...template.bed } : project.print;
  const used = [...new Set(parts.map((p) => p.paletteIndex))].sort((a, b) => a - b);
  const mixedColours = mixedPlateColours(plan.plates);
  const mappingError = template ? filamentMappingError(plan.plates, template, filaments) : '';
  const selected = plan.plates.find((p) => p.index === plateNumber) ?? plan.plates[0];
  const shapePaths = useMemo(
    () => plateOutlines(selected, parts, print.bedY),
    [selected, parts, print.bedY],
  );
  const chooseFormat = (mode) => {
    setSource(null);
    setFilaments({});
    setFormat(mode);
    selectPlate(1);
  };
  const openTemplate = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSource({ file, id: ++fileId.current });
    setFilaments({});
    selectPlate(1);
  };
  const download = (plateIndex) =>
    onExport({
      format,
      ...settings,
      filaments,
      prepared: { template, placements: plan.plates },
      plateIndex,
    });
  const disabled = !ready || !selected || !!mappingError || !!plan.error;
  return (
    <section className={featureStyles.plateExport} aria-label="Printer plate export">
      <Select label="Plate format" options={formats} value={format} onChange={chooseFormat} />
      {native ? (
        <div className={featureStyles.templateSource}>
          <label>
            Load native template
            <input type="file" accept=".3mf" onChange={openTemplate} />
          </label>
          {source && (
            <p className={featureStyles.templateFile} aria-live="polite">
              {template || plan.error ? 'Template' : 'Reading'}: {source.file.name}
            </p>
          )}
          <p>
            Use <strong>Save Project As</strong> in{' '}
            {format === 'bambu' ? 'Bambu Studio' : 'PrusaSlicer'} with your real printer, nozzle and
            filaments selected. Use a trusted, unsliced project. Native downloads include profile
            names and supported custom printer instructions. Review them before printing or sharing.
            Choose portable 3MF for geometry only.
          </p>
          {template && (
            <p className={featureStyles.templateDetected}>
              {template.printer} · {template.bed.bedX} × {template.bed.bedY} × {template.bed.bedZ}{' '}
              mm · {template.slots.length} configured filament slot
              {template.slots.length !== 1 ? 's' : ''}
            </p>
          )}
          {template?.skippedSettings?.length > 0 && (
            <p className={featureStyles.templateSkipped} role="status">
              {template.skippedSettings.length} setting
              {template.skippedSettings.length !== 1 ? 's' : ''} not recognised (likely from a newer
              slicer) {template.skippedSettings.length !== 1 ? 'were' : 'was'} left out; the slicer
              will use its defaults: {template.skippedSettings.slice(0, 6).join(', ')}
              {template.skippedSettings.length > 6
                ? ` and ${template.skippedSettings.length - 6} more`
                : ''}
              .
            </p>
          )}
        </div>
      ) : (
        <p className={featureStyles.plateHelp}>
          Portable files contain geometry and placements only. Some Bambu Studio versions warn about
          missing project settings; that does not indicate a broken mesh.
        </p>
      )}
      <Select
        label="Group plates"
        options={PLATE_GROUPS}
        value={group}
        onChange={(value) => {
          setGroup(value);
          selectPlate(1);
        }}
      />
      {group === 'height' && (
        <label className={featureStyles.plateNumberField}>
          Height band (mm)
          <input
            type="number"
            min="1"
            max="200"
            step="1"
            value={heightBand}
            onChange={(event) => {
              setBand(event.target.value);
              selectPlate(1);
            }}
          />
        </label>
      )}
      <label className={featureStyles.plateNumberField}>
        Reserve right edge (mm)
        <input
          type="number"
          min="0"
          max="500"
          step="1"
          value={reserve}
          onChange={(event) => {
            setReserve(event.target.value);
            selectPlate(1);
          }}
        />
      </label>
      {group !== 'color' && (
        <p className={featureStyles.plateHelp}>
          Plates can mix colours. Confirm slots and leave room for a prime or wipe tower, supports
          and brims in the slicer. This does not detect or control an AMS, MMU or tool changer.
        </p>
      )}
      {template && used.length > 0 && (
        <div className={featureStyles.filamentMapping} aria-label="Colour to filament slots">
          <p>
            {group === 'color'
              ? 'By colour defaults to filament 1. Swap the corresponding spool between plates, or pick a configured slot.'
              : 'Colours on the same plate need different slots. Separate plates can reuse a slot.'}
          </p>
          {used.map((index) => (
            <label key={index}>
              <span
                className={featureStyles.plateSwatch}
                style={{ background: project.palette.colors[index] }}
              />
              Colour {index + 1}
              <select
                aria-label={`Filament slot for colour ${index + 1}`}
                value={filaments[index] ?? (mixedColours.has(index) ? '' : '1')}
                onChange={(event) =>
                  setFilaments((current) => ({ ...current, [index]: event.target.value }))
                }
              >
                <option value="" disabled>
                  Choose slot
                </option>
                {template.slots.map((slot) => (
                  <option key={slot.number} value={slot.number}>
                    {slot.number} · {slot.color ? `${slot.color} · ` : ''}
                    {slot.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      {plan.error && (
        <p className={styles.warning} role="alert">
          {plan.error}
        </p>
      )}
      {mappingError && <p className={styles.warning}>{mappingError}</p>}
      {selected && (
        <div className={featureStyles.platePreview}>
          {plan.plates.length <= 150 ? (
            <Select
              label="Preview plate"
              value={selected.index}
              options={plan.plates.map((p) => [
                p.index,
                `${p.index} · ${p.label} · ${p.parts.length} parts`,
              ])}
              onChange={selectPlate}
            />
          ) : (
            <label className={featureStyles.plateNumberField}>
              Preview plate
              <input
                type="number"
                min="1"
                max={plan.plates.length}
                value={plateNumber}
                onChange={(event) => selectPlate(Number(event.target.value))}
              />
            </label>
          )}
          <svg
            viewBox={`0 0 ${print.bedX} ${print.bedY}`}
            role="img"
            aria-label={`Packed plate ${selected.index}, ${selected.parts.length} parts`}
          >
            <rect width={print.bedX} height={print.bedY} fill="#eae4db" />
            {Number(reserve) > 0 && (
              <rect
                x={print.bedX - project.print.margin - Number(reserve)}
                width={Number(reserve)}
                height={print.bedY}
                fill="#d0b9ac"
              />
            )}
            {print.keepOuts?.map((o, i) => (
              <rect
                key={i}
                x={o.x}
                y={print.bedY - o.y - o.h}
                width={o.w}
                height={o.h}
                fill="#c6a18f"
              />
            ))}
            {shapePaths.map(([index, path]) => (
              <path
                key={index}
                d={path}
                fill={project.palette.colors[index]}
                stroke="#312320"
                strokeWidth=".35"
              />
            ))}
          </svg>
          <p>
            {plan.plates.length} plate{plan.plates.length !== 1 ? 's' : ''} · footprint bounds shown
            · lower-left origin
          </p>
        </div>
      )}
      <div className={featureStyles.plateDownloads}>
        <button
          type="button"
          className={styles.outlineButton}
          disabled={disabled}
          onClick={() => download(selected.index)}
        >
          Download this plate
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={disabled}
          onClick={() => download(undefined)}
        >
          <Download size={16} /> Download 3MF plates
        </button>
      </div>
    </section>
  );
}
