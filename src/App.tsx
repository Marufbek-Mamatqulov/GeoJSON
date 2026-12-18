import { useEffect, useState, useCallback, useMemo, lazy, Suspense } from 'react';
import { Map } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { useGameStore } from './store/gameStore';
import type { Challenge } from './store/gameStore';
import { useSettingsStore } from './store/settingsStore';
import { Header } from './components/Layout/Header';
import { LandingPage } from './components/Landing/LandingPage';
import { MainMenu } from './components/Menu/MainMenu';
import { GameMap } from './components/Map/GameMap';
import { GamePanel } from './components/Game/GamePanel';
import { ResultModal } from './components/Game/ResultModal';
import { DemographicsView } from './components/Demographics/DemographicsView';
import { EncyclopediaView } from './components/Encyclopedia/EncyclopediaView';
import { Tour360View } from './components/Tour360/Tour360View';
import { ChatBot } from './components/Chat/ChatBot';
import { WorldMenu } from './components/World/WorldMenu';
import { WorldQuiz } from './components/World/WorldQuiz';
import type { QuizKind, QuizSub } from './components/World/WorldQuiz';
import { MethodicFrame } from './components/Methodic/MethodicFrame';
import {
  buildProvinceQuestions, buildDistrictQuestions,
  buildCapitalQuestions, buildCityQuestions,
  buildGeoFeatureQuestions, buildMapFeatureQuestions, buildWorldQuestions,
  featuresInScope, newSeed, countriesInScope,
} from './utils/gameLogic';
import { parseGameLink, clearGameLinkFromUrl } from './utils/share';
import { parseMethodicLink } from './utils/methodicShare';
import { FEATURE_MODES, isFeatureMode, isWorldMode } from './config/modes';
import type {
  Province, District, City, GeoDistrictCollection, GeoProvinceCollection,
  GeoFeature, MapFeature, FeatureMode, GameConfig, Question, WorldData,
} from './types';

// The world map geometry (~0.5 MB) is code-split and only downloads when opened.
// The methodical games are a standalone HTML (public/metodik.html) shown in an iframe.
const WorldMap = lazy(() => import('./components/World/WorldMap'));
const WorldExplore = lazy(() => import('./components/World/WorldExplore'));

export type AppView = 'landing' | 'game' | 'world' | 'methodic' | 'demographics' | 'encyclopedia' | 'tour360';

// Inside "Dunyo geografiyasi": the menu (and the map quiz it starts), the
// map-free capitals / flags quiz, or the explore map.
type WorldSub =
  | { kind: 'menu' }
  | { kind: 'quiz'; quiz: QuizKind; sub: QuizSub; count: number | null; scope: string }
  | { kind: 'explore'; scope: string; then?: GameConfig };

type FeatureData = Record<FeatureMode, MapFeature[]>;
const EMPTY_FEATURES = Object.fromEntries(FEATURE_MODES.map(m => [m, []])) as unknown as FeatureData;

function Spinner({ label }: { label: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050814]">
      <div className="text-center space-y-4">
        <div className="relative w-16 h-16 mx-auto">
          <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20" />
          <div className="absolute inset-0 rounded-full border-t-2 border-indigo-500 animate-spin" />
          <div className="absolute inset-3 rounded-full bg-indigo-500/10 flex items-center justify-center">
            <Map size={18} className="text-indigo-400" strokeWidth={1.5} />
          </div>
        </div>
        <p className="text-slate-500 text-sm font-medium tracking-wide">{label}</p>
      </div>
    </div>
  );
}

// A game link opened from someone else: ?play=… (map games) or #m=… (methodical)
const initialLink = typeof window !== 'undefined' ? parseGameLink() : null;
const initialMethodic = typeof window !== 'undefined' ? parseMethodicLink() : null;
// The methodical HTML's own share link (#play=…) opened on the main site
const initialPlayHash = typeof window !== 'undefined' && /[#&]play=/.test(window.location.hash)
  ? window.location.hash : null;

export default function App() {
  const { status, startGame, goToMenu, mode } = useGameStore();
  const { theme, setGameStrategy, setShowLabels, setShowFoundNames } = useSettingsStore();

  const [view, setViewRaw] = useState<AppView>(
    initialMethodic || initialPlayHash ? 'methodic' : initialLink ? (isWorldMode(initialLink.config.mode) ? 'world' : 'game') : 'landing',
  );
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [geoData, setGeoData] = useState<GeoDistrictCollection | null>(null);
  const [provinceGeoData, setProvinceGeoData] = useState<GeoProvinceCollection | null>(null);
  const [historical, setHistorical] = useState<GeoFeature[]>([]);
  const [attractions, setAttractions] = useState<GeoFeature[]>([]);
  const [features, setFeatures] = useState<FeatureData>(EMPTY_FEATURES);
  const [world, setWorld] = useState<WorldData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingLink, setPendingLink] = useState(initialLink);
  const [worldSub, setWorldSub] = useState<WorldSub>({ kind: 'menu' });

  // Leaving a section in the middle of a game returns the shared game state
  // to its menu, so the next section never opens on a stale map.
  const setView = useCallback((v: AppView) => {
    if (useGameStore.getState().status !== 'menu') goToMenu();
    setWorldSub({ kind: 'menu' });
    setViewRaw(v);
  }, [goToMenu]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const get = (f: string) => fetch(`data/${f}`).then(r => r.json());
    Promise.all([
      get('provinces.json'),
      get('districts.geojson'),
      get('provinces-geo.geojson'),
      get('cities.json'),
      get('historical.json'),
      get('attractions.json'),
      Promise.all(FEATURE_MODES.map(m => get(`${m}.json`))),
    ]).then(([prov, geo, provGeo, city, hist, attr, feats]) => {
      setProvinces(prov);
      setGeoData(geo);
      setProvinceGeoData(provGeo);
      setDistricts((geo as GeoDistrictCollection).features.map(f => ({
        id:         f.properties.id,
        nameUz:     f.properties.nameUz,
        nameRu:     f.properties.nameRu,
        nameEn:     f.properties.nameEn,
        provinceId: f.properties.provinceId,
        kind:       f.properties.kind,
        center:     f.properties.center,
      })));
      setCities(city);
      setHistorical(hist);
      setAttractions(attr);
      setFeatures(Object.fromEntries(FEATURE_MODES.map((m, i) => [m, feats[i]])) as FeatureData);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  // World data is only needed for "Dunyo geografiyasi"
  const needWorld = view === 'world';
  useEffect(() => {
    if (!needWorld || world) return;
    fetch('data/world.json').then(r => r.json()).then(setWorld).catch(() => {});
  }, [needWorld, world]);

  const buildQuestions = useCallback((c: GameConfig): Question[] => {
    const o = { scope: c.scope, count: c.count, seed: c.seed };
    const m = c.mode;
    if (m === 'provinces')   return buildProvinceQuestions(provinces, o);
    if (m === 'districts')   return buildDistrictQuestions(districts, o);
    if (m === 'capitals')    return buildCapitalQuestions(provinces, o);
    if (m === 'cities')      return buildCityQuestions(cities, o);
    if (m === 'historical')  return buildGeoFeatureQuestions(historical, m, o);
    if (m === 'attractions') return buildGeoFeatureQuestions(attractions, m, o);
    if (isFeatureMode(m))    return buildMapFeatureQuestions(features[m], m, o);
    if (isWorldMode(m))      return world ? buildWorldQuestions(world.countries, m, o) : [];
    return buildProvinceQuestions(provinces, o);
  }, [provinces, districts, cities, historical, attractions, features, world]);

  const startFromConfig = useCallback((c: GameConfig, challenge: Challenge | null = null) => {
    setGameStrategy(c.strategy);
    setShowLabels(c.labels);
    setShowFoundNames(c.foundNames);
    let qs = buildQuestions(c);
    // A link with an unknown region/group must still open a game: fall back to the whole map.
    if (!qs.length && c.scope) { c = { ...c, scope: null }; qs = buildQuestions(c); }
    if (!qs.length) return;
    startGame(c.mode, qs, c.scope, c, challenge);
  }, [buildQuestions, setGameStrategy, setShowLabels, setShowFoundNames, startGame]);

  // Shared link: start the game as soon as the data it needs is loaded.
  useEffect(() => {
    if (!pendingLink || loading) return;
    if (isWorldMode(pendingLink.config.mode) && !world) return;
    startFromConfig(pendingLink.config, pendingLink.challenge);
    setPendingLink(null);
    clearGameLinkFromUrl();
  }, [pendingLink, loading, world, startFromConfig]);

  const handlePlayAgain = useCallback(() => {
    const { config } = useGameStore.getState();
    if (!config) return;
    // Fresh order of questions; same settings.
    startFromConfig({ ...config, seed: newSeed() });
  }, [startFromConfig]);

  const handleGoToMenu = () => { goToMenu(); };

  const handleRetryWrong = useCallback(() => {
    const { answers, questions, mode: m, scopeProvinceId, config } = useGameStore.getState();
    const wrongIds = new Set(answers.filter(a => !a.correct).map(a => a.questionId));
    const wrongQuestions = questions
      .filter(q => wrongIds.has(q.id))
      .map((q, i) => ({ ...q, id: `retry-${i}` }));
    if (wrongQuestions.length === 0) return;
    startGame(m, wrongQuestions, scopeProvinceId, config);
  }, [startGame]);

  const handlePlayProvinceFromEncyclopedia = useCallback(() => {
    if (!provinces.length) return;
    const { gameStrategy, showLabels, showFoundNames } = useSettingsStore.getState();
    startFromConfig({ mode: 'provinces', strategy: gameStrategy, scope: null, count: 15, labels: showLabels, foundNames: showFoundNames, seed: newSeed() });
    setViewRaw('game');
  }, [provinces, startFromConfig]);

  // Objects shown on the map for the current feature mode (group filter)
  const scope = useGameStore(s => s.scopeProvinceId);
  const currentFeatures = useMemo(
    () => (isFeatureMode(mode) ? featuresInScope(features[mode], scope) : []),
    [mode, features, scope],
  );

  if (loading) return <Spinner label="Ma'lumotlar yuklanmoqda…" />;

  const chrome = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#050814] text-slate-100">
      <Header view={view} onViewChange={setView} />
      {children}
      <ChatBot />
      <Analytics />
    </div>
  );

  if (view === 'landing') {
    return (
      <>
        <Header view={view} onViewChange={setView} />
        <LandingPage
          onPlay={() => setView('game')}
          onWorld={() => setView('world')}
          onMethodic={() => setView('methodic')}
          onDemographics={() => setView('demographics')}
          onEncyclopedia={() => setView('encyclopedia')}
        />
        <ChatBot />
        <Analytics />
      </>
    );
  }

  if (view === 'demographics' && geoData) {
    return chrome(<DemographicsView geoData={geoData} provinces={provinces} />);
  }

  if (view === 'encyclopedia') {
    return chrome(<EncyclopediaView provinces={provinces} onPlayProvince={handlePlayProvinceFromEncyclopedia} />);
  }

  if (view === 'tour360') return chrome(<Tour360View />);

  if (view === 'methodic') {
    return chrome(<MethodicFrame playHash={initialPlayHash} />);
  }

  const results = status === 'results' && (
    <ResultModal
      onPlayAgain={handlePlayAgain}
      onGoToMenu={handleGoToMenu}
      onRetryWrong={handleRetryWrong}
      provinces={provinces}
      features={isFeatureMode(mode) ? features[mode] : []}
    />
  );

  if (view === 'world') {
    if (!world) return chrome(<Spinner label="Dunyo xaritasi yuklanmoqda…" />);
    if (status === 'menu' && worldSub.kind === 'quiz') {
      return chrome(
        <WorldQuiz
          key={`${worldSub.quiz}-${worldSub.sub}-${worldSub.scope}-${worldSub.count}`}
          world={world}
          pool={countriesInScope(world.countries, worldSub.scope)}
          kind={worldSub.quiz}
          sub={worldSub.sub}
          count={worldSub.count}
          onMenu={() => setWorldSub({ kind: 'menu' })}
        />,
      );
    }
    if (status === 'menu' && worldSub.kind === 'explore') {
      const then = worldSub.then;
      return chrome(
        <Suspense fallback={<Spinner label="Dunyo xaritasi yuklanmoqda…" />}>
          <WorldExplore
            world={world}
            pool={countriesInScope(world.countries, worldSub.scope)}
            scope={worldSub.scope}
            onBack={() => setWorldSub({ kind: 'menu' })}
            onStartGame={then ? () => { setWorldSub({ kind: 'menu' }); startFromConfig({ ...then, seed: newSeed() }); } : undefined}
          />
        </Suspense>,
      );
    }
    return chrome(
      <>
        {status === 'menu' && (
          <WorldMenu
            world={world}
            onStart={c => startFromConfig(c)}
            onQuiz={o => setWorldSub({ kind: 'quiz', quiz: o.kind, sub: o.sub, count: o.count, scope: o.scope })}
            onExplore={o => setWorldSub({ kind: 'explore', scope: o.scope, then: o.then })}
            onBackToLanding={() => setView('landing')}
          />
        )}
        {status === 'playing' && isWorldMode(mode) && (
          <div className="flex flex-col md:flex-row h-screen pt-16">
            <aside className="w-full md:w-72 lg:w-80 flex-shrink-0 border-b md:border-b-0 md:border-r border-slate-800/60 game-panel md:h-full overflow-hidden">
              <GamePanel provinces={provinces} />
            </aside>
            <main className="flex-1 relative">
              <Suspense fallback={<Spinner label="Xarita yuklanmoqda…" />}>
                <WorldMap world={world} />
              </Suspense>
            </main>
          </div>
        )}
        {results}
      </>,
    );
  }

  return chrome(
    <>
      {status === 'menu' && (
        <MainMenu
          provinces={provinces}
          features={features}
          districtCount={districts.length}
          cityCount={cities.length}
          onStart={c => startFromConfig(c)}
          onBackToLanding={() => setView('landing')}
        />
      )}

      {status === 'playing' && geoData && provinceGeoData && !isWorldMode(mode) && (
        <div className="flex flex-col md:flex-row h-screen pt-16">
          <aside className="w-full md:w-72 lg:w-80 flex-shrink-0 border-b md:border-b-0 md:border-r
            border-slate-800/60 game-panel md:h-full overflow-hidden">
            <GamePanel provinces={provinces} />
          </aside>
          <main className="flex-1 relative">
            <GameMap
              geoData={geoData}
              provinceGeoData={provinceGeoData}
              provinces={provinces}
              cities={cities}
              features={currentFeatures}
            />
          </main>
        </div>
      )}

      {results}
    </>,
  );
}
