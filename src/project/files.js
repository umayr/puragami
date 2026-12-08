import { parseProject } from '../engine/project.js';

export function downloadBytes(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type })),
    link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const filename = (title) =>
  title
    .trim()
    .replace(/[^a-z0-9_-]+/gi, '-')
    .slice(0, 70) || 'relief';
export function downloadProject(project) {
  downloadBytes(
    JSON.stringify(project, null, 2),
    `${filename(project.title)}.puragami.json`,
    'application/json',
  );
}
export async function openProjectFile(file) {
  if (file.size > 1048576) throw Error('Project JSON exceeds 1 MiB.');
  return parseProject(await file.text());
}
