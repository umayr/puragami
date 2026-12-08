import { readFile, readdir, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const { packages } = JSON.parse(await readFile(resolve(root, 'package-lock.json'), 'utf8'));
const sections = [];
for (const [dir, info] of Object.entries(packages)) {
  // Include runtime package notices and Vite's generated browser helpers.
  if (!dir.startsWith('node_modules/') || (info.dev && dir !== 'node_modules/vite')) continue;
  const packageDir = resolve(root, dir);
  let files;
  try {
    files = await readdir(packageDir);
  } catch (error) {
    if (error.code === 'ENOENT' && info.optional) continue;
    throw error;
  }
  const manifest = JSON.parse(await readFile(resolve(packageDir, 'package.json'), 'utf8'));
  const paths = files
    .filter((name) => /^(licen[cs]e|copying|notice)(\.|$)/i.test(name))
    .sort()
    .map((name) => resolve(packageDir, name));
  if (!paths.length && manifest.name === '@react-three/fiber') {
    // This version's npm tarball omits its MIT license. Retain the text from
    // the corresponding upstream release, refusing an unnoticed version change.
    paths.push(
      resolve(root, `scripts/license-overrides/react-three-fiber-${manifest.version}.txt`),
    );
  }
  if (!paths.length) throw Error(`Missing license text for ${manifest.name}@${manifest.version}.`);
  const notices = await Promise.all(paths.map((path) => readFile(path, 'utf8')));
  sections.push(
    `${manifest.name}@${manifest.version} · ${manifest.license ?? info.license ?? 'see terms'}\n\n${notices.map((text) => text.trim()).join('\n\n')}`,
  );
}
await copyFile(resolve(root, 'LICENSE'), resolve(root, 'dist/LICENSE.txt'));
await writeFile(
  resolve(root, 'dist/THIRD_PARTY_NOTICES.txt'),
  `Puragami — third-party software notices\n\nThe bundled filament dictionary is separately attributed in filaments/LICENSE.txt and filaments/source.json.\n\n${sections.join('\n\n' + '='.repeat(72) + '\n\n')}\n`,
);
console.log(`Wrote notices for ${sections.length} installed packages.`);
