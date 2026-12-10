// Share links for the methodical games: #m=<token>
// The token carries the game id and — when the teacher changed the questions —
// the whole content, deflate-compressed and base64url-encoded, so no server or
// account is needed: the link itself is the game.

export interface MethodicPayload {
  g: string;          // game id
  d?: unknown;        // custom content (omitted = built-in default content)
}

const b64url = (bytes: Uint8Array) => {
  let s = '';
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};

const hasStreams = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeMethodic(p: MethodicPayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(p));
  if (hasStreams()) return 'z' + b64url(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'j' + b64url(raw);
}

export async function decodeMethodic(token: string): Promise<MethodicPayload | null> {
  try {
    const kind = token[0];
    const bytes = fromB64url(token.slice(1));
    const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
    const p = JSON.parse(new TextDecoder().decode(raw)) as MethodicPayload;
    return typeof p?.g === 'string' ? p : null;
  } catch {
    return null;
  }
}

/** Synchronous: returns the raw token from the address bar (decoded later). */
export function parseMethodicLink(hash: string = window.location.hash): string | null {
  const m = hash.match(/[#&]m=([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

export async function buildMethodicLink(p: MethodicPayload): Promise<string> {
  return `${window.location.origin}${window.location.pathname}#m=${await encodeMethodic(p)}`;
}

export function clearMethodicLinkFromUrl() {
  if (window.location.hash.includes('m=')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}
