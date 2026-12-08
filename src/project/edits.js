// Project edits replace snapshots; all side effects belong to the editor hook.
export const emptyHistory = () => ({ past: [], future: [] });
export const sameProject = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function editProject(project, group, key, value) {
  const target = group ? project[group] : project;
  const next = { ...target, [key]: typeof value === 'function' ? value(target[key]) : value };
  if (!group) return next;
  if (group === 'print' && ['bedX', 'bedY', 'bedZ'].includes(key)) next.preset = 'custom';
  return { ...project, [group]: next };
}

export function pushHistory(history, project) {
  return { past: [...history.past.slice(-99), project], future: [] };
}

export function travelHistory(history, project, direction) {
  const undo = direction === 'undo';
  const source = undo ? 'past' : 'future';
  const destination = undo ? 'future' : 'past';
  if (!history[source].length) return null;
  return {
    project: history[source].at(-1),
    history: {
      [source]: history[source].slice(0, -1),
      [destination]: [...history[destination], project],
    },
  };
}
