import styles from './Editor.module.css';
import { downloadProject } from '../project/files.js';
import {
  ArrowDownToLine,
  Box,
  FolderOpen,
  Link2,
  Images,
  Menu,
  Redo2,
  Undo2,
  Download,
} from 'lucide-react';

export default function EditorHeader({
  mobile,
  saveState,
  initialProject,
  project,
  canUndo,
  canRedo,
  undo,
  redo,
  fileRef,
  importFile,
  shareRef,
  openShare,
  exportRef,
  setDialog,
  menuRef,
  setMobile,
}) {
  return (
    <header className={styles.topbar} inert={mobile ? true : undefined}>
      <div className={styles.brand}>
        <span className={styles.brandMark}>
          <Box size={19} strokeWidth={1.7} />
        </span>
        <span className={styles.brandName}>Puragami</span>
      </div>
      <nav className={styles.workspaceNav} aria-label="Workspace">
        <span className={styles.editorNav} aria-current="page">
          Editor
        </span>
        <a href="./showcase.html" aria-label="Showcase">
          <Images size={16} />
          <span>Showcase</span>
        </a>
      </nav>
      <div className={styles.topActions}>
        <span
          className={styles.saveStatus}
          title={
            initialProject
              ? 'Edits to a shared copy aren’t autosaved. Use Save to keep them.'
              : undefined
          }
        >
          <span className={styles.statusDot} />
          {saveState}
        </span>
        <div className={styles.divider} />
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Undo"
          title="Undo"
          onClick={undo}
          disabled={!canUndo}
        >
          <Undo2 size={17} />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Redo"
          title="Redo"
          onClick={redo}
          disabled={!canRedo}
        >
          <Redo2 size={17} />
        </button>
        <div className={styles.divider} />
        <input
          ref={fileRef}
          className={styles.srOnly}
          type="file"
          accept=".json,application/json"
          onChange={importFile}
          aria-label="Open project file"
          tabIndex={-1}
        />
        <button
          type="button"
          className={styles.textButton}
          aria-label="Open"
          title="Open project"
          onClick={() => fileRef.current?.click()}
        >
          <FolderOpen size={16} />
          <span>Open</span>
        </button>
        <button
          type="button"
          className={styles.textButton}
          aria-label="Save"
          title="Save project file"
          onClick={() => downloadProject(project)}
        >
          <ArrowDownToLine size={16} />
          <span>Save</span>
        </button>
        <button
          type="button"
          className={styles.textButton}
          ref={shareRef}
          aria-label="Share design"
          title="Share design"
          disabled={saveState === 'Loading'}
          onClick={openShare}
        >
          <Link2 size={17} />
          <span>Share</span>
        </button>
        <button
          type="button"
          className={[styles.primaryButton, styles.exportTrigger].join(' ')}
          ref={exportRef}
          aria-label="Export parts"
          title="Export parts"
          onClick={() => setDialog(true)}
        >
          <Download size={16} />
          <span>Export parts</span>
        </button>
        <button
          type="button"
          className={[styles.iconButton, styles.mobileMenu].join(' ')}
          ref={menuRef}
          aria-label="Open controls"
          aria-expanded={mobile}
          aria-controls="design-sidebar"
          onClick={() => setMobile(true)}
        >
          <Menu size={20} />
        </button>
      </div>
    </header>
  );
}
