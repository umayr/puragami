import { useDrawerFocus } from './editor/focus.js';
import { useProjectImport } from './project/useProjectImport.js';
import styles from './editor/Editor.module.css';
import EditorHeader from './editor/EditorHeader.jsx';
import EditorNotices from './editor/EditorNotices.jsx';
import PreviewStage from './editor/PreviewStage.jsx';
import ExportDialog from './editor/ExportDialog.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, X } from 'lucide-react';
import { PRESETS, PRINTERS, colorIndex, dimensions } from './engine/project';
import StudyArt from './components/StudyArt.jsx';
import SidebarResize from './components/SidebarResize.jsx';
import ShareDialog from './components/ShareDialog.jsx';
import { designURL } from './share.js';
import { randomizeProject } from './engine/randomize.js';
import { printWarnings } from './engine/geometry';
import { useProject } from './project/useProject.js';
import { useStudioWorker } from './workers/useStudioWorker.js';
import { SectionGroup, Slider, Select, Toggle } from './components/Controls';
import { UnitsContext, useUnitPreference } from './editor/units.js';
import FirstRunGuide from './editor/FirstRunGuide.jsx';
import LayoutPanel from './editor/LayoutPanel.jsx';
import ShapePanel from './editor/ShapePanel.jsx';
import PatternPanel from './editor/PatternPanel.jsx';
import PalettePanel from './editor/PalettePanel.jsx';
import ProjectSettings from './editor/ProjectSettings.jsx';

const CATEGORIES = [...new Set(PRESETS.map(({ category }) => category))];
export default function App({ initialProject = null, linkError = null, beforeSwitchRef }) {
  const {
    project,
    loadingProject,
    update,
    replace,
    undo,
    redo,
    canUndo,
    canRedo,
    beginEdit,
    endEdit,
    saveState,
    recovery,
    resumeAutosave,
    validationError,
    clearValidation,
  } = useProject(initialProject, beforeSwitchRef);
  const {
    panel,
    busy,
    error,
    retry,
    exportError,
    clearExportError,
    job,
    canExport,
    exportPart,
    exportPackage,
    exportPlates,
    cancelExport,
    clearError,
  } = useStudioWorker(project);
  const [selectedId, setSelectedId] = useState(null);
  const [collection, setCollection] = useState('Featured');
  const [canCapture, setCanCapture] = useState(false);
  const rendererReady = useCallback(() => setCanCapture(true), []);
  const rendererUnavailable = useCallback(() => setCanCapture(false), []);
  const [cameraMode, setCameraMode] = useState('perspective');
  const [fitToken, setFitToken] = useState(0);
  const [maximized, setMaximized] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [units, setUnits] = useUnitPreference();
  const [sharing, setSharing] = useState(null),
    [showLinkError, setShowLinkError] = useState(!!linkError);
  const shareRef = useRef(null);
  const openShare = () => {
    try {
      setSharing({ url: designURL(project, window.location.href) });
    } catch (error) {
      setSharing({ error: error.message });
    }
  };
  const closeShare = () => {
    setSharing(null);
    requestAnimationFrame(() => shareRef.current?.focus());
  };
  const [mobile, setMobile] = useState(false);
  const viewportRef = useRef(null),
    fileRef = useRef(null),
    exportRef = useRef(null);
  const inspectRef = useRef(null);
  const dismissSelection = useCallback(() => {
    setSelectedId(null);
    inspectRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (dialog || sharing || mobile || (!selectedId && !maximized)) return;
    const exit = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (selectedId) dismissSelection();
      else setMaximized(false);
    };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [dialog, sharing, mobile, selectedId, maximized, dismissSelection]);
  const menuRef = useRef(null);
  const drawerRef = useRef(null);
  const closeControls = useCallback(() => {
    setMobile(false);
    requestAnimationFrame(() => menuRef.current?.focus());
  }, []);
  const closeOnDesktop = useCallback(() => setMobile(false), []);
  const closeDialog = useCallback(() => {
    setDialog(false);
    exportRef.current?.focus();
  }, []);
  useDrawerFocus(mobile, drawerRef, closeControls, closeOnDesktop);
  const { importFile, importStencil, importError, setImportError, discardPendingImport } =
    useProjectImport({ replace, update, onImported: () => setSelectedId(null) });
  const selected = panel?.tiles?.find((tile) => tile.id === selectedId) || null;
  const size = dimensions(project);
  const printer = PRINTERS.find((p) => p.id === project.print.preset)?.name ?? 'Custom';
  const deepest =
    panel?.tiles.reduce((max, tile) => Math.max(max, tile.height), 0) ?? project.shape.maxHeight;
  const randomize = (group) => {
    endEdit();
    replace(randomizeProject(project, group));
    if (group === 'all' || group === 'layout') setSelectedId(null);
  };
  const warnings = selected ? printWarnings(project, selected) : [];
  const selectedColor = selected && project.palette.colors[colorIndex(project, selected)];
  const exportWarnings = printWarnings(project, { height: deepest });
  const set = (group, key) => (value) => update(group, key, value);
  const slider = (group, key, label, min, max, step, unit) => (
    <Slider
      key={key}
      label={label}
      value={project[group][key]}
      min={min}
      max={max}
      step={step}
      unit={unit}
      // Design lengths follow the display unit; printer settings stay in mm like slicers.
      length={unit === 'mm' && group !== 'print'}
      onChange={set(group, key)}
      beginEdit={beginEdit}
      endEdit={endEdit}
    />
  );
  const select = (group, key, label, options) => (
    <Select
      label={label}
      value={project[group][key]}
      options={options}
      onChange={set(group, key)}
    />
  );
  const toggle = (group, key, label) => (
    <Toggle label={label} checked={project[group][key]} onChange={set(group, key)} />
  );
  const studies = PRESETS.filter((item) => item.category === collection);
  const panels = {
    project,
    controls: { set, slider, select, toggle },
    actions: { update, replace, randomize, beginEdit, endEdit, importStencil, size },
    units: { units, setUnits },
  };
  const loadStudy = (preset) => {
    discardPendingImport();
    replace({
      ...structuredClone(preset.project),
      palette: project.palette,
      print: project.print,
      view: project.view,
    });
    setSelectedId(null);
  };
  if (loadingProject) return <p role="status">Opening local project…</p>;
  return (
    <UnitsContext.Provider value={units}>
      <div className={styles.appShell}>
        <EditorHeader
          mobile={mobile}
          saveState={saveState}
          initialProject={initialProject}
          project={project}
          canUndo={canUndo}
          canRedo={canRedo}
          undo={undo}
          redo={redo}
          fileRef={fileRef}
          importFile={importFile}
          shareRef={shareRef}
          openShare={openShare}
          exportRef={exportRef}
          setDialog={setDialog}
          menuRef={menuRef}
          setMobile={setMobile}
        />
        <EditorNotices
          showLinkError={showLinkError}
          linkError={linkError}
          setShowLinkError={setShowLinkError}
          recovery={recovery}
          resumeAutosave={resumeAutosave}
          validationError={validationError}
          clearValidation={clearValidation}
          importError={importError}
          setImportError={setImportError}
          error={error}
          clearError={clearError}
          retry={retry}
        />
        {!dialog && exportError && (
          <div role="alert">
            {exportError}{' '}
            <button type="button" onClick={clearExportError}>
              Dismiss export error
            </button>
          </div>
        )}
        <FirstRunGuide />
        <main className={styles.workspace}>
          <aside
            id="design-sidebar"
            ref={drawerRef}
            className={`${styles.sidebar} ${mobile ? styles.isOpen : ''}`}
            aria-label="Design controls"
          >
            <div className={styles.sidebarTitle}>
              <button
                type="button"
                className={[styles.iconButton, styles.mobileClose].join(' ')}
                aria-label="Close controls"
                onClick={closeControls}
              >
                <X size={19} />
              </button>
              <div>
                <h1>Design</h1>
                <button
                  type="button"
                  className={styles.randomDesign}
                  onClick={() => randomize('all')}
                >
                  <Dices size={16} /> Randomize design
                </button>
              </div>
            </div>
            <div className={styles.presetBlock}>
              <div className={styles.blockHeading}>
                <span>Presets</span>
                <span>{PRESETS.length} designs</span>
              </div>
              <Select
                label="Study collection"
                value={collection}
                options={CATEGORIES}
                onChange={setCollection}
              />
              <div className={styles.presets}>
                {studies.map((preset) => (
                  <button
                    type="button"
                    className={styles.preset}
                    key={preset.id}
                    title={preset.description}
                    onClick={() => loadStudy(preset)}
                  >
                    <StudyArt project={preset.project} />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <SectionGroup initial="Layout">
              <LayoutPanel {...panels} />
              <ShapePanel {...panels} />
              <PatternPanel {...panels} />
              <PalettePanel {...panels} />
              <ProjectSettings {...panels} />
            </SectionGroup>
          </aside>
          <SidebarResize />
          {mobile && (
            <button
              type="button"
              className={styles.mobileScrim}
              aria-label="Dismiss controls backdrop"
              tabIndex={-1}
              onClick={closeControls}
            />
          )}
          <PreviewStage
            mobile={mobile}
            maximized={maximized}
            setMaximized={setMaximized}
            viewportRef={viewportRef}
            rendererReady={rendererReady}
            rendererUnavailable={rendererUnavailable}
            project={project}
            panel={panel}
            setSelectedId={setSelectedId}
            selected={selected}
            cameraMode={cameraMode}
            setCameraMode={setCameraMode}
            fitToken={fitToken}
            setFitToken={setFitToken}
            size={size}
            busy={busy}
            error={error}
            warnings={warnings}
            selectedColor={selectedColor}
            dismissSelection={dismissSelection}
            canExport={canExport}
            exportPart={exportPart}
            job={job}
            inspectRef={inspectRef}
            canCapture={canCapture}
            initialProject={initialProject}
            update={update}
          />
        </main>
        {sharing && <ShareDialog {...sharing} onClose={closeShare} />}
        {dialog && (
          <ExportDialog
            closeDialog={closeDialog}
            size={size}
            printer={printer}
            panel={panel}
            canExport={canExport}
            job={job}
            exportPackage={exportPackage}
            exportWarnings={exportWarnings}
            project={project}
            exportPlates={exportPlates}
            error={exportError || error}
            cancelExport={cancelExport}
          />
        )}
      </div>
    </UnitsContext.Provider>
  );
}
