import styles from '../editor/Editor.module.css';
import React, { memo, useMemo } from 'react';
import { generateTile } from '../engine/geometry.js';
import { activeCells } from '../engine/layout.js';

const projectPoint = (x, y, z) => [(x - y) * 0.866, (x + y) * 0.4 - z * 0.92];
const pathNumber = (value) => value.toFixed(1);
function shade(hex, amount) {
  const rgb = [1, 3, 5].map((i) =>
    Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * amount)),
  );
  return `rgb(${rgb.join(' ')})`;
}

export default memo(function StudyArt({ project }) {
  const preview = useMemo(() => {
    const cells = activeCells(project.layout),
      columns = project.layout.columns,
      cell = cells[Math.floor(cells.length * 0.44)] ?? 0;
    const { positions } = generateTile(
      project,
      Math.floor(cell / columns),
      cell % columns,
      true,
      1,
    );
    const color = project.palette.colors[Math.floor(project.palette.colors.length / 2)],
      faces = [];
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (let i = 0; i < positions.length; i += 9) {
      const [x, y, z, a, b, c, d, e, f] = positions.subarray(i, i + 9);
      const u = [a - x, b - y, c - z],
        v = [d - x, e - y, f - z],
        nx = u[1] * v[2] - u[2] * v[1],
        ny = u[2] * v[0] - u[0] * v[2],
        nz = u[0] * v[1] - u[1] * v[0];
      if (nx + ny + nz * 0.87 <= 0) continue;
      const normal = Math.hypot(nx, ny, nz),
        light = normal ? (-0.35 * nx + 0.45 * ny + 0.8 * nz) / normal : 0;
      const points = [projectPoint(x, y, z), projectPoint(a, b, c), projectPoint(d, e, f)];
      for (const [px, py] of points) {
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
      faces.push({
        depth: x + y + z * 0.87 + a + b + c * 0.87 + d + e + f * 0.87,
        points,
        fill: shade(color, 0.79 + 0.39 * light),
      });
    }
    const scale = Math.min(69 / Math.max(1, maxX - minX), 45 / Math.max(1, maxY - minY));
    for (const face of faces) {
      face.path = `M${face.points.map(([x, y]) => `${pathNumber(40 + (x - (minX + maxX) / 2) * scale)} ${pathNumber(28 + (y - (minY + maxY) / 2) * scale)}`).join('L')}Z`;
    }
    return faces.sort((a, b) => a.depth - b.depth);
  }, [project]);
  return (
    <svg viewBox="0 0 80 56" aria-hidden="true" className={styles.presetArt}>
      <ellipse cx="41" cy="44" rx="23" ry="5" fill="#574334" opacity=".10" />
      {preview.map(({ path, fill }, i) => (
        <path key={i} d={path} fill={fill} stroke={fill} strokeWidth=".28" />
      ))}
    </svg>
  );
});
