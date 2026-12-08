import { sameProject } from './edits.js';
import { validateProject } from '../engine/project.js';

export function validateEdit(previous, value) {
  const next = validateProject(value);
  if (sameProject(previous.palette, next.palette)) next.palette = previous.palette;
  return next;
}
