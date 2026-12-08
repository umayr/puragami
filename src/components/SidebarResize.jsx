import styles from '../editor/Editor.module.css';
import React, { useLayoutEffect, useRef, useState } from 'react';

const DEFAULT_WIDTH = 340;
const MIN_WIDTH = 240;
const MAX_WIDTH = 560;
const STORAGE_KEY = 'puragami.sidebarWidth';

function readSavedWidth() {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(value) && value > 0
      ? Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(value)))
      : DEFAULT_WIDTH;
  } catch {
    return DEFAULT_WIDTH;
  }
}

function getMaximum(workspaceWidth) {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.floor(workspaceWidth - 420)));
}

export default function SidebarResize() {
  const [desiredWidth, setDesiredWidth] = useState(readSavedWidth);
  const [availableMax, setAvailableMax] = useState(() => getMaximum(window.innerWidth));
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef(null);
  const handleRef = useRef(null);
  const renderedWidth = Math.min(desiredWidth, availableMax);

  useLayoutEffect(() => {
    const parent = handleRef.current.parentElement;
    const update = () => setAvailableMax(getMaximum(parent.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    // The separator's own ref is attached before this layout effect. An
    // ancestor ref may not be set yet during the initial child commit.
    const parent = handleRef.current.parentElement;
    parent.style.setProperty('--sidebar-width', `${renderedWidth}px`);
    return () => parent.style.removeProperty('--sidebar-width');
  }, [renderedWidth]);

  const clamp = (width) => Math.max(MIN_WIDTH, Math.min(availableMax, Math.round(width)));
  const persist = (width) => {
    setDesiredWidth(width);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(width));
    } catch {}
  };
  const finishDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (drag.width !== null) persist(drag.width);
  };

  const onPointerDown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: renderedWidth,
      width: null,
    };
    setDragging(true);
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.width = clamp(drag.startWidth + event.clientX - drag.startX);
    setDesiredWidth(drag.width);
  };

  const onKeyDown = (event) => {
    let value;
    if (event.key === 'ArrowLeft') value = renderedWidth - 16;
    else if (event.key === 'ArrowRight') value = renderedWidth + 16;
    else if (event.key === 'Home') value = MIN_WIDTH;
    else if (event.key === 'End') value = availableMax;
    else return;
    event.preventDefault();
    persist(clamp(value));
  };

  return (
    <div
      ref={handleRef}
      className={`${styles.sidebarResize}${dragging ? ' ' + styles.isResizing : ''}`}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Resize design sidebar"
      aria-controls="design-sidebar"
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={availableMax}
      aria-valuenow={renderedWidth}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
      onKeyDown={onKeyDown}
      onDoubleClick={() => persist(DEFAULT_WIDTH)}
    />
  );
}
