import { deflateSync } from 'fflate';
import { describe, expect, it } from 'vite-plus/test';
import { createDefaultProject, validateProject } from './engine/project.js';
import { decodeDesignHash, encodeDesignHash } from './share.js';

const base64url = (bytes) =>
  Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const legacyHash = (project) =>
  `#design=v1.${base64url(new TextEncoder().encode(JSON.stringify(validateProject(project))))}`;

describe('design share codec', () => {
  it('round trips canonical Unicode project data and a 48x48 stencil stably', () => {
    const project = createDefaultProject();
    project.title = 'Été 🌊';
    project.layout.silhouette = 'stencil';
    project.layout.rows = 48;
    project.layout.columns = 48;
    project.layout.stencil = '01'.repeat((48 * 48) / 2);
    const hash = encodeDesignHash(project);
    expect(hash).toMatch(/^#design=v2\.[A-Za-z0-9_-]+$/);
    expect(decodeDesignHash(hash).layout.stencil).toBe(project.layout.stencil);
    expect(encodeDesignHash(decodeDesignHash(hash))).toBe(hash);
  });

  it('omits inactive grids and personal spool IDs without changing the backup', () => {
    const p = createDefaultProject();
    p.layout.stencil = '10'.repeat(1152);
    p.field.heightMap = '12'.repeat(288);
    p.palette.anchor.field = { ...p.field, type: 'height-map' };
    p.palette.spools = p.palette.colors.map((_, i) => (i ? null : 'own:0000000000000001'));
    p.palette.mode = 'height';
    const shared = () => decodeDesignHash(encodeDesignHash(p));
    expect(shared().layout.stencil).toBe('');
    expect(shared().field.heightMap).toBe('');
    expect(shared().palette.spools[0]).toBeNull();
    expect(shared().palette.anchor.field.heightMap).toBe(p.field.heightMap);
    p.palette.mode = 'position';
    expect(shared().palette.anchor.field.heightMap).toBe('');
    expect(p.layout.stencil).toHaveLength(2304);
    expect(p.palette.spools[0]).toMatch(/^own:/);
  });

  it('rejects bad versions, malformed/padded tokens and invalid JSON or project schemas', () => {
    for (const hash of [
      '#design=v3.abc',
      '#design=v2.abc',
      '#design=v1.a',
      '#design=v1.!!!!',
      '#design=v1.e30=',
      '#design=v1.bm90anNvbg',
    ]) {
      expect(() => decodeDesignHash(hash)).toThrow();
    }
    const badVersion = btoa(JSON.stringify({ schemaVersion: 99, generatorVersion: 99 }));
    expect(() => decodeDesignHash(`#design=v1.${badVersion.replace(/=/g, '')}`)).toThrow(
      /version/i,
    );
    expect(() => decodeDesignHash('#design=v1._w')).toThrow(/UTF-8/i);
    expect(() => decodeDesignHash('#design=v1._x')).toThrow(/encoding/i);
  });

  it('rejects truncation and oversized tokens before decoding', () => {
    const hash = encodeDesignHash(createDefaultProject());
    expect(() => decodeDesignHash(hash.slice(0, -4))).toThrow();
    expect(() => decodeDesignHash(`#design=v1.${'A'.repeat(8193)}`)).toThrow(/too large/i);
  });

  it('keeps reading v1 links and writes much shorter v2 links', () => {
    const project = createDefaultProject();
    project.layout.silhouette = 'stencil';
    project.layout.rows = 48;
    project.layout.columns = 48;
    project.layout.stencil = '0011'.repeat((48 * 48) / 4);
    const v1 = legacyHash(project),
      v2 = encodeDesignHash(project);
    expect(decodeDesignHash(v1)).toEqual(decodeDesignHash(v2));
    expect(v2.length).toBeLessThan(v1.length / 3);
    const plain = createDefaultProject();
    expect(encodeDesignHash(plain).length).toBeLessThan(legacyHash(plain).length * 0.6);
  });

  it('rejects v2 links that are truncated, corrupt or inflate beyond 1 MiB', () => {
    const hash = encodeDesignHash(createDefaultProject());
    expect(() => decodeDesignHash(hash.slice(0, -8))).toThrow(/incomplete|corrupted|encoding/i);
    expect(() => decodeDesignHash(`#design=v2.${base64url([0xff, 0xff, 0xff, 0xff])}`)).toThrow(
      /corrupted|incomplete/i,
    );
    const bomb = base64url(deflateSync(new Uint8Array(2 * 1048576), { level: 9 }));
    expect(bomb.length).toBeLessThan(8192);
    expect(() => decodeDesignHash(`#design=v2.${bomb}`)).toThrow(/1 MiB/);
  });
});
