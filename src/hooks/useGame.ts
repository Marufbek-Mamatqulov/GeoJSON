import { useEffect, useRef, useCallback } from 'react';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  haversineKm, calcPolygonScore, calcProximityScore,
  isProximityCorrect, findNearestCandidate, computeFinalScore, answerMatches,
} from '../utils/gameLogic';
import { updateStats } from '../utils/storage';
import { playCorrectSound, playWrongSound, playTimeoutSound } from '../utils/sound';
import type { GeoDistrictFeature, City, Province } from '../types';

// Seterra: reveal the correct answer and move on after this many wrong tries,
// on EVERY mode (provinces, districts, capitals, cities, geo-features — not
// just provinces). WorldGeo never auto-reveals — attempts stay unlimited.
const MAX_ATTEMPTS = 3;

// Kept short so the game feels continuous — just enough to register the
// correct/wrong flash and sound before the next question appears.
const CORRECT_ADVANCE_DELAY = 450;
const REVEAL_ADVANCE_DELAY = 1500;  // Seterra give-up: long enough to see where the answer was
const WRONG_FLASH_DELAY = 350;      // brief flash while attempts remain

type FoundType = 'found_1' | 'found_2' | 'found_3';

// A typed world quiz always uses Seterra rules (3 tries, colour per try),
// whatever click style is saved in the settings.
const strategyNow = () =>
  useGameStore.getState().config?.typing ? 'seterra' : useSettingsStore.getState().gameStrategy;

// Seterra: the reveal color tracks how many tries it took (1st green, 2nd
// blue, 3rd yellow). WorldGeo has unlimited tries, so a find is always green.
function foundTypeFor(previousAttempts: number): FoundType {
  if (strategyNow() !== 'seterra') return 'found_1';
  return previousAttempts === 0 ? 'found_1' : previousAttempts === 1 ? 'found_2' : 'found_3';
}

export function useGame(cities: City[], provinces: Province[]) {
  const game = useGameStore();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // waitingRef = true: question resolved, waiting to advance (clicks blocked)
  const waitingRef = useRef(false);
  // feedbackRef = true: showing brief wrong flash, clicks blocked
  const feedbackRef = useRef(false);
  // Timestamp the current question appeared, used to compute time-to-answer
  const questionStartedAt = useRef(Date.now());

  const clearTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const advance = useCallback(() => {
    waitingRef.current = false;
    feedbackRef.current = false;
    const { currentIndex, questions } = useGameStore.getState();
    if (currentIndex + 1 >= questions.length) {
      finalizeGame();
    } else {
      game.nextQuestion();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const finalizeGame = useCallback(() => {
    clearTimer();
    const { answers, currentStreak, elapsedSeconds, mode, questions } = useGameStore.getState();
    const { score, correct, wrong } = computeFinalScore(answers, elapsedSeconds, questions.length);
    updateStats(score, correct, wrong, elapsedSeconds, mode, currentStreak);
    game.endGame();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Whole-game stopwatch — ticks once per second for as long as the game is
  // being played, from the first question to the last answer. It must never
  // be stopped by an individual answer (that was the "time freezes after the
  // first correct answer" bug): only finalizeGame / leaving the game stop it.
  useEffect(() => {
    if (game.status !== 'playing') { clearTimer(); return; }
    clearTimer();
    timerRef.current = setInterval(() => {
      const { status } = useGameStore.getState();
      if (status !== 'playing') { clearTimer(); return; }
      game.tickElapsed();
    }, 1000);
    return clearTimer;
  }, [game.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset the per-question stopwatch whenever a new question is shown
  // (including after a skip, which swaps in a different question at the
  // same index).
  const currentQuestionId = useGameStore(s => s.questions[s.currentIndex]?.id);
  useEffect(() => {
    questionStartedAt.current = Date.now();
  }, [currentQuestionId]);

  const timeUsedSec = () => (Date.now() - questionStartedAt.current) / 1000;

  // Shared wrong-answer handling for every click type: Seterra reveals the
  // answer and moves on after MAX_ATTEMPTS misses; WorldGeo (and Seterra
  // before it runs out of tries) just flashes red and lets the player retry.
  const handleWrongAttempt = useCallback((
    questionId: string,
    revealId: string | undefined,
    wrongMarkId: string | undefined,
    timeUsed: number,
  ) => {
    playWrongSound();
    const { questionAttempts } = useGameStore.getState();
    const gameStrategy = strategyNow();
    const newAttempts = questionAttempts + 1;
    game.addAttempt();

    if (gameStrategy === 'seterra' && newAttempts >= MAX_ATTEMPTS) {
      waitingRef.current = true;
      feedbackRef.current = true;
      game.addAnswer({ questionId, correct: false, timeUsed, pointsEarned: 0, attempts: newAttempts });
      if (revealId) game.revealRegion(revealId, 'missed');
      game.setFeedback('wrong', revealId, wrongMarkId);
      playTimeoutSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, REVEAL_ADVANCE_DELAY);
    } else {
      feedbackRef.current = true;
      game.setFeedback('wrong', undefined, wrongMarkId);
      setTimeout(() => {
        if (!waitingRef.current) { game.clearFeedback(); feedbackRef.current = false; }
      }, WRONG_FLASH_DELAY);
    }
  }, [game, advance]); // eslint-disable-line react-hooks/exhaustive-deps

  // Province click (provinces, mountains, rivers, etc.)
  const handleProvinceClick = useCallback((feature: GeoDistrictFeature) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, questionAttempts } = useGameStore.getState();
    const q = questions[currentIndex];
    const clickedProvince = feature.properties.provinceId;
    const correct = clickedProvince === q.correctProvinceId;
    const timeUsed = timeUsedSec();

    if (correct) {
      waitingRef.current = true;
      feedbackRef.current = true;
      const points = calcPolygonScore(true, timeUsed, questionAttempts + 1);
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, attempts: questionAttempts + 1 });
      game.revealRegion(q.correctProvinceId!, foundTypeFor(questionAttempts));
      game.setFeedback('correct', q.correctProvinceId ?? undefined, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    handleWrongAttempt(q.id, q.correctProvinceId, feature.properties.id, timeUsed);
  }, [game, advance, handleWrongAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // District click
  const handleDistrictClick = useCallback((feature: GeoDistrictFeature) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, questionAttempts } = useGameStore.getState();
    const q = questions[currentIndex];
    const correct = feature.properties.id === q.correctDistrictId;
    const timeUsed = timeUsedSec();

    if (correct) {
      waitingRef.current = true;
      feedbackRef.current = true;
      const points = calcPolygonScore(true, timeUsed, questionAttempts + 1);
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, attempts: questionAttempts + 1 });
      game.revealRegion(q.correctDistrictId!, foundTypeFor(questionAttempts));
      game.setFeedback('correct', q.correctDistrictId ?? undefined, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    handleWrongAttempt(q.id, q.correctDistrictId, feature.properties.id, timeUsed);
  }, [game, advance, handleWrongAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Location click (capitals / cities)
  const handleLocationClick = useCallback((lat: number, lng: number) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, questionAttempts, mode } = useGameStore.getState();
    const q = questions[currentIndex];
    if (!q.coords) { advance(); return; }

    const [tLng, tLat] = q.coords;
    const dist = haversineKm(lat, lng, tLat, tLng);

    // The click must land nearer to the target than to any OTHER real city/
    // capital on the map — a plain distance-to-target radius let clicks on a
    // neighboring (wrong) city register as "correct" whenever that city
    // happened to also fall within the threshold radius of the target.
    const candidates = mode === 'cities'
      ? cities.map(c => ({ id: c.id, lat: c.coords[1], lng: c.coords[0] }))
      : provinces.map(p => ({ id: p.id, lat: p.capitalCoords[1], lng: p.capitalCoords[0] }));
    const targetKey = mode === 'cities' ? q.targetId : q.correctProvinceId;
    const nearest = findNearestCandidate(lat, lng, candidates);
    const correct = nearest.id === targetKey && isProximityCorrect(dist);
    const timeUsed = timeUsedSec();
    const points = calcProximityScore(dist, timeUsed, questionAttempts + 1);

    if (correct) {
      waitingRef.current = true;
      feedbackRef.current = true;
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, distanceKm: Math.round(dist), attempts: questionAttempts + 1 });
      const foundType = foundTypeFor(questionAttempts);
      if (q.correctProvinceId) game.revealRegion(q.correctProvinceId, foundType);
      if (mode === 'cities') game.revealRegion(q.targetId, foundType);
      game.setFeedback('correct', q.correctProvinceId || q.targetId, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    handleWrongAttempt(q.id, q.correctProvinceId ?? q.targetId, undefined, timeUsed);
  }, [game, advance, cities, provinces, handleWrongAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Map-feature and world modes: the clicked object's id is the answer.
  const handleFeatureClick = useCallback((clickedId: string) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, questionAttempts } = useGameStore.getState();
    const q = questions[currentIndex];
    if (!q) return;
    const timeUsed = timeUsedSec();

    if (clickedId === q.targetId) {
      waitingRef.current = true;
      feedbackRef.current = true;
      const points = calcPolygonScore(true, timeUsed, questionAttempts + 1);
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, attempts: questionAttempts + 1 });
      game.revealRegion(q.targetId, foundTypeFor(questionAttempts));
      game.setFeedback('correct', q.targetId, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    handleWrongAttempt(q.id, q.targetId, clickedId, timeUsed);
  }, [game, advance, handleWrongAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // World typing quiz: the typed text is checked against the target's name in
  // the current language; right = same as clicking the right country.
  const handleTypedAnswer = useCallback((text: string): boolean => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return true;
    const { questions, currentIndex } = useGameStore.getState();
    const q = questions[currentIndex];
    if (!q || !text.trim()) return true;
    const lang = useSettingsStore.getState().language;
    const expected = lang === 'ru' ? q.targetNameRu : lang === 'en' ? q.targetNameEn : q.targetNameUz;
    if (answerMatches(text, expected)) { handleFeatureClick(q.targetId); return true; }
    handleWrongAttempt(q.id, q.targetId, undefined, timeUsedSec());
    return false;
  }, [game, handleFeatureClick, handleWrongAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return { handleProvinceClick, handleDistrictClick, handleLocationClick, handleFeatureClick, handleTypedAnswer };
}
