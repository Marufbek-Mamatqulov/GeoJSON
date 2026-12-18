import type { GameConfig, GameMode, GameStrategy } from '../types';
import type { Challenge } from '../store/gameStore';
import { MODES } from '../config/modes';

// ── Game link ─────────────────────────────────────────────────────────────
// Short, human-readable query string, e.g.
//   /?play=districts&st=s&sc=andijan&n=all&lb=1&fn=1&seed=123456
// Opening it starts that exact game straight away (same questions, same
// order thanks to the seed). A result share adds &vs=score.time.correct.total
// so the friend sees the score to beat.

export function buildGameLink(config: GameConfig, challenge?: Challenge | null): string {
  const p = new URLSearchParams();
  p.set('play', config.mode);
  p.set('st', config.strategy === 'seterra' ? 's' : 'w');
  if (config.scope) p.set('sc', config.scope);
  p.set('n', config.count === null ? 'all' : String(config.count));
  p.set('lb', config.labels ? '1' : '0');
  p.set('fn', config.foundNames ? '1' : '0');
  p.set('seed', String(config.seed));
  if (config.typing) p.set('ty', '1');
  if (challenge) p.set('vs', [challenge.score, challenge.time, challenge.correct, challenge.total].join('.'));
  return `${window.location.origin}${window.location.pathname}?${p.toString()}`;
}

export function parseGameLink(search: string = window.location.search):
  { config: GameConfig; challenge: Challenge | null } | null {
  const p = new URLSearchParams(search);
  const mode = p.get('play') as GameMode | null;
  if (!mode || !(mode in MODES)) return null;
  const strategy: GameStrategy = p.get('st') === 'w' ? 'worldgeo' : 'seterra';
  const n = p.get('n');
  const count = n === 'all' ? null : Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : 15;
  const seed = Number(p.get('seed'));
  let challenge: Challenge | null = null;
  const vs = p.get('vs');
  if (vs) {
    const [score, time, correct, total] = vs.split('.').map(Number);
    if ([score, time, correct, total].every(Number.isFinite)) challenge = { score, time, correct, total };
  }
  return {
    config: {
      mode,
      strategy,
      scope: p.get('sc') || null,
      count,
      labels: p.get('lb') !== '0',
      foundNames: p.get('fn') !== '0',
      seed: Number.isFinite(seed) && seed > 0 ? seed : Math.floor(Math.random() * 2 ** 31),
      typing: p.get('ty') === '1',
    },
    challenge,
  };
}

/** Removes ?play=… from the address bar once the game has been started. */
export function clearGameLinkFromUrl() {
  if (!window.location.search) return;
  window.history.replaceState(null, '', window.location.pathname + window.location.hash);
}

// ── Sharing helpers ───────────────────────────────────────────────────────
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / non-secure context fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
}

export const canNativeShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

export async function nativeShare(data: { title?: string; text?: string; url?: string; files?: File[] }): Promise<boolean> {
  if (!canNativeShare()) return false;
  try {
    if (data.files && !(navigator.canShare?.({ files: data.files }))) {
      const { files: _ignored, ...rest } = data;
      await navigator.share(rest);
    } else {
      await navigator.share(data);
    }
    return true;
  } catch {
    return false; // cancelled by the user
  }
}

export const telegramShareUrl = (url: string, text: string) =>
  `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

export const whatsappShareUrl = (url: string, text: string) =>
  `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;

// ── Result card image ─────────────────────────────────────────────────────
export interface ResultCardData {
  title: string;        // mode name
  subtitle: string;     // e.g. "Andijon viloyati · Seterra uslubi"
  score: number;
  scoreLabel: string;
  rows: [string, string][];
  footer: string;       // site / app name
}

/** Draws a 1080×1080 share card (Instagram/Telegram friendly) and returns a PNG blob. */
export async function renderResultCard(d: ResultCardData): Promise<Blob | null> {
  const W = 1080, H = 1080;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;

  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b1026');
  bg.addColorStop(1, '#1e1b4b');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // soft glows
  const glow = (x: number, y: number, r: number, col: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  };
  glow(200, 120, 420, 'rgba(99,102,241,.35)');
  glow(900, 950, 460, 'rgba(139,92,246,.30)');

  const font = (w: number, s: number) => `${w} ${s}px Inter, "Segoe UI", system-ui, sans-serif`;
  g.textAlign = 'center';

  g.fillStyle = '#a5b4fc';
  g.font = font(800, 40);
  g.fillText("GeoO'yin", W / 2, 110);

  g.fillStyle = '#ffffff';
  g.font = font(900, 58);
  g.fillText(d.title, W / 2, 210, W - 120);
  g.fillStyle = '#94a3b8';
  g.font = font(600, 32);
  g.fillText(d.subtitle, W / 2, 262, W - 120);

  // score
  const sg = g.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0);
  sg.addColorStop(0, '#818cf8');
  sg.addColorStop(1, '#c084fc');
  g.fillStyle = sg;
  g.font = font(900, 200);
  g.fillText(String(d.score), W / 2, 500);
  g.fillStyle = '#64748b';
  g.font = font(700, 32);
  g.fillText(d.scoreLabel, W / 2, 555);

  // stat rows (2 columns)
  const colW = 420, rowH = 120, top = 620;
  d.rows.slice(0, 6).forEach(([label, value], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = W / 2 - colW - 15 + col * (colW + 30);
    const y = top + row * (rowH + 18);
    g.fillStyle = 'rgba(30,41,59,.72)';
    roundRect(g, x, y, colW, rowH, 24);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = font(900, 46);
    g.fillText(value, x + colW / 2, y + 60);
    g.fillStyle = '#94a3b8';
    g.font = font(700, 24);
    g.fillText(label.toUpperCase(), x + colW / 2, y + 96);
  });

  g.fillStyle = '#6366f1';
  g.font = font(700, 28);
  g.fillText(d.footer, W / 2, H - 40);

  return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
