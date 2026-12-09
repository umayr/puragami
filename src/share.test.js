import { describe, expect, it } from 'vite-plus/test';
import { createDefaultProject } from './engine/project.js';
import { decodeDesignHash, encodeDesignHash } from './share.js';

describe('design share codec', () => {
  it('round trips canonical Unicode project data and a 48x48 stencil stably', () => {
    const project = createDefaultProject();
    project.title = 'Été 🌊';
    project.layout.silhouette = 'stencil';
    project.layout.rows = 48;
    project.layout.columns = 48;
    project.layout.stencil = '01'.repeat((48 * 48) / 2);
    const hash = encodeDesignHash(project);
    expect(hash).toMatch(/^#design=v1\.[A-Za-z0-9_-]+$/);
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
});
