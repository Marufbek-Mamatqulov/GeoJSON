import {
  Map, MapPin, Landmark, Building2, Mountain, Waves, Clock, Star,
  Droplets, ShieldCheck, Droplet, Flame, Zap, Globe2, Flag, Crown,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { GameMode, FeatureMode, WorldMode } from '../types';
import type { TranslationKey } from '../i18n';

/** How a mode is answered on the map. */
export type ModeKind =
  | 'province'   // click a province polygon
  | 'district'   // click a district / city-unit polygon
  | 'location'   // click a point (cities, capitals) — proximity checked
  | 'feature'    // click a marker / line of the category
  | 'world';     // click a country on the world map

export interface ModeStyle {
  gradient: string;
  glow: string;
  iconBg: string;
  iconGlow: string;
  textColor: string;
  /** Hex used on the map for this category's objects */
  hex: string;
}

export interface ModeMeta {
  Icon: LucideIcon;
  kind: ModeKind;
  promptKey: TranslationKey;
  style: ModeStyle;
}

// Class names are written out in full so Tailwind's scanner picks them up.
export const MODES: Record<GameMode, ModeMeta> = {
  provinces:   { Icon: Map,        kind: 'province', promptKey: 'findProvince',   style: { gradient: 'from-indigo-600/25 via-indigo-600/10 to-indigo-600/5', glow: 'border-indigo-500/60 shadow-[0_0_28px_rgba(99,102,241,.25)]', iconBg: 'from-indigo-500 to-blue-600', iconGlow: 'shadow-[0_4px_18px_rgba(99,102,241,.6)]', textColor: 'text-indigo-300', hex: '#6366f1' } },
  districts:   { Icon: MapPin,     kind: 'district', promptKey: 'findDistrict',   style: { gradient: 'from-violet-600/25 via-violet-600/10 to-violet-600/5', glow: 'border-violet-500/60 shadow-[0_0_28px_rgba(139,92,246,.25)]', iconBg: 'from-violet-500 to-purple-600', iconGlow: 'shadow-[0_4px_18px_rgba(139,92,246,.6)]', textColor: 'text-violet-300', hex: '#8b5cf6' } },
  capitals:    { Icon: Landmark,   kind: 'location', promptKey: 'findCapital',    style: { gradient: 'from-amber-600/25 via-amber-600/10 to-amber-600/5', glow: 'border-amber-500/60 shadow-[0_0_28px_rgba(245,158,11,.25)]', iconBg: 'from-amber-400 to-orange-500', iconGlow: 'shadow-[0_4px_18px_rgba(245,158,11,.6)]', textColor: 'text-amber-300', hex: '#f59e0b' } },
  cities:      { Icon: Building2,  kind: 'location', promptKey: 'findCity',       style: { gradient: 'from-cyan-600/25 via-cyan-600/10 to-cyan-600/5', glow: 'border-cyan-500/60 shadow-[0_0_28px_rgba(6,182,212,.25)]', iconBg: 'from-cyan-500 to-teal-500', iconGlow: 'shadow-[0_4px_18px_rgba(6,182,212,.6)]', textColor: 'text-cyan-300', hex: '#06b6d4' } },
  ies:         { Icon: Flame,      kind: 'feature',  promptKey: 'findIes',        style: { gradient: 'from-orange-600/25 via-orange-600/10 to-orange-600/5', glow: 'border-orange-500/60 shadow-[0_0_28px_rgba(249,115,22,.25)]', iconBg: 'from-orange-400 to-red-500', iconGlow: 'shadow-[0_4px_18px_rgba(249,115,22,.6)]', textColor: 'text-orange-300', hex: '#f97316' } },
  ges:         { Icon: Zap,        kind: 'feature',  promptKey: 'findGes',        style: { gradient: 'from-yellow-600/25 via-yellow-600/10 to-yellow-600/5', glow: 'border-yellow-500/60 shadow-[0_0_28px_rgba(234,179,8,.25)]', iconBg: 'from-yellow-400 to-amber-500', iconGlow: 'shadow-[0_4px_18px_rgba(234,179,8,.6)]', textColor: 'text-yellow-300', hex: '#eab308' } },
  mountains:   { Icon: Mountain,   kind: 'feature',  promptKey: 'findMountain',   style: { gradient: 'from-slate-600/25 via-slate-600/10 to-slate-600/5', glow: 'border-slate-500/60 shadow-[0_0_28px_rgba(148,163,184,.25)]', iconBg: 'from-slate-400 to-zinc-500', iconGlow: 'shadow-[0_4px_18px_rgba(148,163,184,.6)]', textColor: 'text-slate-300', hex: '#d97706' } },
  rivers:      { Icon: Waves,      kind: 'feature',  promptKey: 'findRiver',      style: { gradient: 'from-sky-600/25 via-sky-600/10 to-sky-600/5', glow: 'border-sky-500/60 shadow-[0_0_28px_rgba(14,165,233,.25)]', iconBg: 'from-sky-400 to-blue-500', iconGlow: 'shadow-[0_4px_18px_rgba(14,165,233,.6)]', textColor: 'text-sky-300', hex: '#38bdf8' } },
  reservoirs:  { Icon: Droplets,   kind: 'feature',  promptKey: 'findReservoir',  style: { gradient: 'from-teal-600/25 via-teal-600/10 to-teal-600/5', glow: 'border-teal-500/60 shadow-[0_0_28px_rgba(20,184,166,.25)]', iconBg: 'from-teal-400 to-cyan-500', iconGlow: 'shadow-[0_4px_18px_rgba(20,184,166,.6)]', textColor: 'text-teal-300', hex: '#14b8a6' } },
  protected:   { Icon: ShieldCheck,kind: 'feature',  promptKey: 'findProtected',  style: { gradient: 'from-emerald-600/25 via-emerald-600/10 to-emerald-600/5', glow: 'border-emerald-500/60 shadow-[0_0_28px_rgba(16,185,129,.25)]', iconBg: 'from-emerald-400 to-green-500', iconGlow: 'shadow-[0_4px_18px_rgba(16,185,129,.6)]', textColor: 'text-emerald-300', hex: '#10b981' } },
  lakes:       { Icon: Droplet,    kind: 'feature',  promptKey: 'findLake',       style: { gradient: 'from-blue-600/25 via-blue-600/10 to-blue-600/5', glow: 'border-blue-500/60 shadow-[0_0_28px_rgba(59,130,246,.25)]', iconBg: 'from-blue-400 to-sky-500', iconGlow: 'shadow-[0_4px_18px_rgba(59,130,246,.6)]', textColor: 'text-blue-300', hex: '#3b82f6' } },
  historical:  { Icon: Clock,      kind: 'province', promptKey: 'findHistorical', style: { gradient: 'from-orange-600/25 via-orange-600/10 to-orange-600/5', glow: 'border-orange-500/60 shadow-[0_0_28px_rgba(249,115,22,.25)]', iconBg: 'from-orange-400 to-amber-500', iconGlow: 'shadow-[0_4px_18px_rgba(249,115,22,.6)]', textColor: 'text-orange-300', hex: '#f97316' } },
  attractions: { Icon: Star,       kind: 'province', promptKey: 'findAttraction', style: { gradient: 'from-pink-600/25 via-pink-600/10 to-pink-600/5', glow: 'border-pink-500/60 shadow-[0_0_28px_rgba(236,72,153,.25)]', iconBg: 'from-pink-500 to-rose-500', iconGlow: 'shadow-[0_4px_18px_rgba(236,72,153,.6)]', textColor: 'text-pink-300', hex: '#ec4899' } },
  world_countries: { Icon: Globe2, kind: 'world',    promptKey: 'findCountry',    style: { gradient: 'from-sky-600/25 via-sky-600/10 to-sky-600/5', glow: 'border-sky-500/60 shadow-[0_0_28px_rgba(14,165,233,.25)]', iconBg: 'from-sky-400 to-indigo-500', iconGlow: 'shadow-[0_4px_18px_rgba(14,165,233,.6)]', textColor: 'text-sky-300', hex: '#0ea5e9' } },
  world_capitals:  { Icon: Crown,  kind: 'world',    promptKey: 'findCountryByCapital', style: { gradient: 'from-amber-600/25 via-amber-600/10 to-amber-600/5', glow: 'border-amber-500/60 shadow-[0_0_28px_rgba(245,158,11,.25)]', iconBg: 'from-amber-400 to-orange-500', iconGlow: 'shadow-[0_4px_18px_rgba(245,158,11,.6)]', textColor: 'text-amber-300', hex: '#f59e0b' } },
  world_flags:     { Icon: Flag,   kind: 'world',    promptKey: 'findCountryByFlag',    style: { gradient: 'from-rose-600/25 via-rose-600/10 to-rose-600/5', glow: 'border-rose-500/60 shadow-[0_0_28px_rgba(244,63,94,.25)]', iconBg: 'from-rose-400 to-pink-500', iconGlow: 'shadow-[0_4px_18px_rgba(244,63,94,.6)]', textColor: 'text-rose-300', hex: '#f43f5e' } },
};

export const FEATURE_MODES: FeatureMode[] = ['mountains', 'rivers', 'reservoirs', 'protected', 'lakes', 'ies', 'ges'];
export const WORLD_MODES: WorldMode[] = ['world_countries', 'world_capitals', 'world_flags'];

export const isFeatureMode = (m: GameMode): m is FeatureMode => MODES[m]?.kind === 'feature';
export const isWorldMode = (m: GameMode): m is WorldMode => MODES[m]?.kind === 'world';

/** Uzbekistan map menu, grouped as the client requested. */
export const MENU_CATEGORIES: { labelKey: TranslationKey; color: string; modes: GameMode[] }[] = [
  { labelKey: 'cat_geography', color: 'text-indigo-400',  modes: ['provinces', 'districts', 'cities', 'ies', 'ges'] },
  { labelKey: 'cat_nature',    color: 'text-emerald-400', modes: ['mountains', 'rivers', 'reservoirs', 'protected', 'lakes'] },
  { labelKey: 'cat_culture',   color: 'text-amber-400',   modes: ['historical', 'attractions'] },
];

/** Every mode, for statistics. */
export const ALL_MODES = Object.keys(MODES) as GameMode[];
