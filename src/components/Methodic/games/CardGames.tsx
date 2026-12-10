import { useEffect, useMemo, useState } from 'react';
import { RotateCw, Eye, Check, X } from 'lucide-react';
import { Btn, Panel, Progress } from '../shell';
import type { GameProps } from '../shell';
import { mt } from '../catalog';

// ── Ikki qutb (Flash cards) ────────────────────────────────────────────────
export function FlashcardsGame({ data, lang, onFinish }: GameProps<{ front: string; back: string }[]>) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knew, setKnew] = useState(0);
  const cur = data[i];
  const mark = (k: boolean) => {
    const n = knew + (k ? 1 : 0);
    if (i + 1 >= data.length) { onFinish({ correct: n, total: data.length, mistakes: data.length - n }); return; }
    setKnew(n); setI(i + 1); setFlipped(false);
  };
  return (
    <div className="max-w-xl mx-auto space-y-4">
      <Progress value={i} total={data.length} />
      <button onClick={() => setFlipped(f => !f)} className="relative w-full aspect-[3/2] [perspective:1200px]">
        <div className={`absolute inset-0 transition-transform duration-700 [transform-style:preserve-3d] ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-cyan-600 to-indigo-700 border-2 border-cyan-300/40 shadow-2xl flex flex-col items-center justify-center p-6 [backface-visibility:hidden]">
            <p className="text-3xl md:text-4xl font-black text-white text-center">{cur.front}</p>
            <p className="text-xs text-cyan-100/70 mt-4 flex items-center gap-1.5"><RotateCw size={12} /> {mt(lang, 'flip')}</p>
          </div>
          <div className="absolute inset-0 rounded-3xl bg-slate-100 border-2 border-white shadow-2xl flex items-center justify-center p-6 [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <p className="text-lg md:text-xl font-bold text-slate-800 text-center leading-relaxed">{cur.back}</p>
          </div>
        </div>
      </button>
      {flipped && (
        <div className="grid grid-cols-2 gap-3">
          <Btn variant="bad" onClick={() => mark(false)}><X size={16} /> {mt(lang, 'didntKnow')}</Btn>
          <Btn variant="good" onClick={() => mark(true)}><Check size={16} /> {mt(lang, 'knew')}</Btn>
        </div>
      )}
    </div>
  );
}

// ── Geolokatsiya (Labelled diagram on a world map) ─────────────────────────
// Pin x/y are percentages on an equirectangular world (x: lon −180…180,
// y: lat 90…−90), the same convention as the resource page.
let worldPathCache: Promise<string> | null = null;
function loadWorldPath(): Promise<string> {
  return (worldPathCache ??= fetch('data/world.geojson').then(r => r.json()).then((g: GeoJSON.FeatureCollection) => {
    const proj = ([lon, lat]: number[]) => `${((lon + 180) / 3.6).toFixed(2)},${((90 - lat) / 1.8).toFixed(2)}`;
    const ring = (r: number[][]) => `M${r.map(proj).join('L')}Z`;
    let d = '';
    for (const f of g.features) {
      const geom = f.geometry;
      if (geom.type === 'Polygon') geom.coordinates.forEach(r => { d += ring(r); });
      else if (geom.type === 'MultiPolygon') geom.coordinates.forEach(p => p.forEach(r => { d += ring(r); }));
    }
    return d;
  }));
}

interface Pin { id: number; x: number; y: number; label: string }

export function DiagramGame({ data, lang, onFinish }: GameProps<{ title: string; pins: Pin[] }>) {
  const [path, setPath] = useState('');
  const [selPin, setSelPin] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [mist, setMist] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const labels = useMemo(() => [...data.pins].sort(() => Math.random() - 0.5).map(p => p.label), [data]);
  useEffect(() => { loadWorldPath().then(setPath).catch(() => {}); }, []);

  const choose = (label: string) => {
    if (selPin === null) return;
    const pin = data.pins.find(p => p.id === selPin)!;
    if (pin.label === label) {
      const d = new Set(done).add(pin.id);
      setDone(d); setSelPin(null);
      if (d.size === data.pins.length) setTimeout(() => onFinish({ correct: data.pins.length, total: data.pins.length + mist, mistakes: mist }), 500);
    } else {
      setMist(m => m + 1); setFlash(label); setTimeout(() => setFlash(null), 450);
    }
  };
  const doneLabels = new Set(data.pins.filter(p => done.has(p.id)).map(p => p.label));

  return (
    <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_260px] gap-4 items-start">
      <Panel className="p-2 md:p-3">
        <p className="text-sm font-black text-white px-2 pb-2">📍 {data.title}</p>
        <div className="relative w-full aspect-[2/1] rounded-2xl overflow-hidden bg-sky-950">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
            <path d={path} fill="#334155" stroke="#64748b" strokeWidth="0.08" />
          </svg>
          {data.pins.map(p => {
            const ok = done.has(p.id);
            return (
              <button key={p.id} disabled={ok} onClick={() => setSelPin(p.id)}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 rounded-full font-black border-2 shadow-lg transition ${
                  ok ? 'px-2 py-0.5 text-[10px] md:text-xs bg-emerald-600 border-white text-white'
                    : selPin === p.id ? 'w-9 h-9 bg-amber-400 border-white text-slate-900 scale-125' : 'w-8 h-8 bg-indigo-600 border-white text-white hover:scale-110'}`}>
                {ok ? `✓ ${p.label}` : p.id}
              </button>
            );
          })}
        </div>
      </Panel>
      <Panel className="space-y-2">
        <Progress value={done.size} total={data.pins.length} label={selPin === null ? 'Raqamni tanlang' : `№ ${selPin}`} />
        {labels.map(l => !doneLabels.has(l) && (
          <button key={l} disabled={selPin === null} onClick={() => choose(l)}
            className={`w-full text-left px-3 py-2.5 rounded-xl border-2 font-bold text-sm transition disabled:opacity-40 ${
              flash === l ? 'border-rose-500 bg-rose-500/20 text-rose-200 animate-shake' : 'border-slate-700 bg-slate-800/60 text-slate-200 hover:border-indigo-400'}`}>
            {l}
          </button>
        ))}
        <p className="text-[11px] text-slate-500">{mt(lang, 'mistakes')}: {mist}</p>
      </Panel>
    </div>
  );
}

// ── Aylanadigan Yer (Wheel) ────────────────────────────────────────────────
interface WheelItem { label: string; question: string; answer: string; color: string }

export function WheelGame({ data, lang, onFinish }: GameProps<WheelItem[]>) {
  const n = data.length;
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [showAns, setShowAns] = useState(false);
  const [used, setUsed] = useState<Set<number>>(new Set());
  const [score, setScore] = useState(0);
  const seg = 360 / n;

  const spin = () => {
    const left = data.map((_, i) => i).filter(i => !used.has(i));
    if (!left.length || spinning) return;
    const pick = left[Math.floor(Math.random() * left.length)];
    // Pointer is at the top; segment `pick` centre must end there.
    const target = 360 * 5 + (360 - (pick * seg + seg / 2));
    const next = angle - (angle % 360) + target;
    setSpinning(true); setAngle(next); setShowAns(false); setCurrent(null);
    setTimeout(() => { setSpinning(false); setCurrent(pick); }, 3200);
  };
  const judge = (ok: boolean) => {
    if (current === null) return;
    const u = new Set(used).add(current);
    const s = score + (ok ? 1 : 0);
    setUsed(u); setScore(s); setCurrent(null);
    if (u.size === n) onFinish({ correct: s, total: n, mistakes: n - s });
  };

  const R = 48;
  return (
    <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-6 items-center">
      <div className="relative w-full max-w-md mx-auto aspect-square">
        <div className="absolute left-1/2 -top-1 -translate-x-1/2 z-10 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[26px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow" />
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-2xl" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 3.2s cubic-bezier(.17,.67,.2,1)' : 'none' }}>
          {data.map((d, i) => {
            const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
            const x0 = 50 + R * Math.cos(a0), y0 = 50 + R * Math.sin(a0), x1 = 50 + R * Math.cos(a1), y1 = 50 + R * Math.sin(a1);
            const mid = (i + 0.5) * seg - 90;
            return (
              <g key={i} opacity={used.has(i) ? 0.3 : 1}>
                <path d={`M50 50 L${x0} ${y0} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z`} fill={d.color} stroke="#0f172a" strokeWidth="0.5" />
                <text x="50" y="50" transform={`rotate(${mid} 50 50) translate(26 1.2)`} fontSize="3.6" fontWeight="800" fill="#fff" textAnchor="middle">{d.label}</text>
              </g>
            );
          })}
          <circle cx="50" cy="50" r="9" fill="#0f172a" stroke="#fff" strokeWidth="1" />
          <text x="50" y="52.5" fontSize="7" textAnchor="middle">🌍</text>
        </svg>
      </div>
      <Panel className="space-y-4">
        <Progress value={used.size} total={n} />
        {current === null ? (
          <Btn className="w-full py-5 text-lg" onClick={spin} disabled={spinning}><RotateCw size={20} className={spinning ? 'animate-spin' : ''} /> {mt(lang, 'spin')}</Btn>
        ) : (
          <>
            <span className="inline-block px-3 py-1 rounded-full text-xs font-black text-white" style={{ background: data[current].color }}>{data[current].label}</span>
            <p className="text-xl font-black text-white leading-snug">{data[current].question}</p>
            {!showAns ? (
              <Btn variant="soft" className="w-full" onClick={() => setShowAns(true)}><Eye size={16} /> {mt(lang, 'showAnswer')}</Btn>
            ) : (
              <>
                <p className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-emerald-200 font-bold">{data[current].answer}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Btn variant="bad" onClick={() => judge(false)}><X size={16} /> {mt(lang, 'wrong')}</Btn>
                  <Btn variant="good" onClick={() => judge(true)}><Check size={16} /> {mt(lang, 'correct')}</Btn>
                </div>
              </>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
