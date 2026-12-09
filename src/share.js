import { validateProject } from './engine/project.js';

const PREFIX = '#design=';
const MAX_TOKEN_LENGTH = 8192;
const encoder = new TextEncoder();

function encodeBytes(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBytes(token) {
  if (!/^[A-Za-z0-9_-]+$/.test(token) || token.length % 4 === 1) {
    throw new Error('Design link encoding is invalid.');
  }
  const base64 =
    token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (token.length % 4)) % 4);
  let binary;
  try {
    binary = atob(base64);
  } catch {
    throw new Error('Design link encoding is invalid.');
  }
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  if (encodeBytes(bytes) !== token) throw new Error('Design link encoding is invalid.');
  return bytes;
}

function canonical(project) {
  try {
    return validateProject(project);
  } catch (error) {
    throw new Error(`Cannot share this design: ${error.message}`);
  }
}

export function encodeDesignHash(project) {
  const design = canonical(project);
  if (design.layout.silhouette !== 'stencil') design.layout.stencil = '';
  if (design.field.type !== 'height-map') design.field.heightMap = '';
  const anchor = design.palette.anchor.field;
  if (design.palette.mode !== 'height' || anchor.type !== 'height-map') anchor.heightMap = '';
  design.palette.spools = design.palette.spools.map((id) => (id?.startsWith('own:') ? null : id));
  const json = JSON.stringify(design);
  const token = encodeBytes(encoder.encode(json));
  if (token.length > MAX_TOKEN_LENGTH)
    throw new Error('Design is too large to share (maximum link size is 8192 characters).');
  return `${PREFIX}v1.${token}`;
}

export function decodeDesignHash(hash) {
  if (typeof hash !== 'string' || !hash.startsWith(PREFIX)) return null;
  const encoded = hash.slice(PREFIX.length);
  if (!encoded.startsWith('v1.')) throw new Error('Unsupported design link version.');
  const token = encoded.slice(3);
  if (token.length > MAX_TOKEN_LENGTH)
    throw new Error('Design link is too large (maximum is 8192 characters).');
  if (!token) throw new Error('Design link encoding is invalid.');
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(decodeBytes(token));
  } catch (error) {
    if (error instanceof TypeError || error instanceof URIError)
      throw new Error('Design link contains invalid UTF-8.');
    throw error;
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Design link does not contain valid project data.');
  }
  return canonical(parsed);
}

export function designURL(project, base) {
  let url;
  try {
    url = new URL(base);
  } catch {
    throw new Error('A valid absolute editor URL is required.');
  }
  url.search = '';
  url.hash = encodeDesignHash(project);
  return url.toString();
}
