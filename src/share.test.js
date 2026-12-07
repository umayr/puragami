import { describe, expect, it } from 'vitest';
import { createDefaultProject } from './engine/project.js';
import { decodeDesignHash, designURL, encodeDesignHash } from './share.js';

describe('design share codec', () => {
  it('round trips canonical Unicode project data and a 48x48 stencil stably', () => {
    const project = createDefaultProject();
    project.title = 'Été 🌊';
    project.layout.rows = 48;
    project.layout.columns = 48;
    project.layout.stencil = '01'.repeat(48 * 48 / 2);
    const hash = encodeDesignHash(project);
    expect(hash).toMatch(/^#design=v1\.[A-Za-z0-9_-]+$/);
    expect(encodeDesignHash(decodeDesignHash(hash))).toBe(hash);
  });

  it('returns null for unrelated hashes and creates absolute URLs without search state', () => {
    const project = createDefaultProject();
    expect(decodeDesignHash('#section')).toBeNull();
    expect(decodeDesignHash('')).toBeNull();
    expect(new URL(designURL(project, 'https://example.test/app/editor?private=x#old')).pathname).toBe('/app/editor');
    expect(designURL(project, 'https://example.test/app/editor?private=x')).not.toContain('private');
  });

  it('rejects bad versions, malformed/padded tokens and invalid JSON or project schemas', () => {
    for (const hash of ['#design=v2.abc', '#design=v1.a', '#design=v1.!!!!', '#design=v1.e30=', '#design=v1.bm90anNvbg']) {
      expect(() => decodeDesignHash(hash)).toThrow();
    }
    const badVersion = btoa(JSON.stringify({ schemaVersion: 99, generatorVersion: 99 }));
    expect(() => decodeDesignHash(`#design=v1.${badVersion.replace(/=/g, '')}`)).toThrow(/version/i);
    expect(() => decodeDesignHash('#design=v1._w')).toThrow(/UTF-8/i);
    expect(() => decodeDesignHash('#design=v1._x')).toThrow(/encoding/i);
  });

  it('rejects truncation and oversized tokens before decoding', () => {
    const hash = encodeDesignHash(createDefaultProject());
    expect(() => decodeDesignHash(hash.slice(0, -4))).toThrow();
    expect(() => decodeDesignHash(`#design=v1.${'A'.repeat(8193)}`)).toThrow(/too large/i);
  });

  it('returns a validated deep copy and rejects invalid input projects', () => {
    const source = createDefaultProject();
    source.unknownExtension = 'not part of the project schema';
    const result = decodeDesignHash(encodeDesignHash(source));
    expect(result).not.toBe(source);
    expect(result).not.toHaveProperty('unknownExtension');
    result.layout.rows = 3;
    expect(source.layout.rows).toBe(20);
    source.schemaVersion = 99;
    expect(() => encodeDesignHash(source)).toThrow(/version/i);
  });
});
