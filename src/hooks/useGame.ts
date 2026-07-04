import { useEffect, useRef, useCallback } from 'react';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  haversineKm, calcPolygonScore, calcProximityScore,
  isProximityCorrect, findNearestCandidate, TOTAL_TIME,
} from '../utils/gameLogic';
import { updateStats } from '../utils/storage';
import { playCorrectSound, playWrongSound, playTimeoutSound } from '../utils/sound';
import type { GeoDistrictFeature, City, Province } from '../types';

const MAX_ATTEMPTS = 3; // Seterra provinces mode: auto-reveal after this many wrong tries

// Kept short so the game feels continuous — just enough to register the
// correct/wrong flash and sound before the next question appears.
const CORRECT_ADVANCE_DELAY = 450;
const REVEAL_ADVANCE_DELAY = 900;   // timeout / final wrong attempt (shows the correct answer first)
const WRONG_FLASH_DELAY = 350;      // brief flash while attempts remain, timer keeps running

export function useGame(cities: City[], provinces: Province[]) {
  const game = useGameStore();
  const { difficulty } = useSettingsStore();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // waitingRef = true: question resolved, timer stopped, waiting to advance
  const waitingRef = useRef(false);
  // feedbackRef = true: showing brief wrong flash, timer keeps ticking, clicks blocked
  const feedbackRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const advance = useCallback(() => {
    clearTimer();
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
    const { answers, currentStreak } = useGameStore.getState();
    const correct = answers.filter(a => a.correct).length;
    const wrong = answers.filter(a => !a.correct).length;
    const timeSec = answers.reduce((s, a) => s + a.timeUsed, 0);
    const score = Math.max(0, useGameStore.getState().score);
    const mode = useGameStore.getState().mode;
    updateStats(score, correct, wrong, timeSec, mode, difficulty, currentStreak);
    game.endGame();
  }, [difficulty]); // eslint-disable-line react-hooks/exhaustive-deps

  // Timer — only paused by waitingRef, NOT feedbackRef (brief wrong flash lets timer tick)
  useEffect(() => {
    if (game.status !== 'playing' || waitingRef.current) return;
    clearTimer();
    timerRef.current = setInterval(() => {
      const { timeLeft, status } = useGameStore.getState();
      if (status !== 'playing' || waitingRef.current) { clearTimer(); return; }
      if (timeLeft <= 1) {
        clearTimer();
        handleTimeout();
      } else {
        game.tickTimer();
      }
    }, 1000);
    return clearTimer;
  }, [game.status, game.currentIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTimeout = useCallback(() => {
    if (waitingRef.current) return;
    feedbackRef.current = false;
    waitingRef.current = true;

    const { questions, currentIndex, questionAttempts } = useGameStore.getState();
    const q = questions[currentIndex];
    const correctId = q?.correctDistrictId ?? q?.correctProvinceId ?? q?.targetId;

    game.addAnswer({
      questionId: q?.id ?? '',
      correct: false,
      timeUsed: TOTAL_TIME[difficulty],
      pointsEarned: 0,
      attempts: questionAttempts + 1,
    });
    if (correctId) game.revealRegion(correctId, 'missed');
    game.setFeedback('wrong', correctId, undefined);
    playTimeoutSound();
    setTimeout(() => { game.clearFeedback(); advance(); }, REVEAL_ADVANCE_DELAY);
  }, [difficulty, advance]); // eslint-disable-line react-hooks/exhaustive-deps

  // Province click (provinces, mountains, rivers, etc.)
  const handleProvinceClick = useCallback((feature: GeoDistrictFeature) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, timeLeft, questionAttempts, mode } = useGameStore.getState();
    const { gameStrategy } = useSettingsStore.getState();
    const q = questions[currentIndex];
    const clickedProvince = feature.properties.provinceId;
    const correct = clickedProvince === q.correctProvinceId;
    const timeUsed = TOTAL_TIME[difficulty] - timeLeft;

    if (correct) {
      waitingRef.current = true;
      feedbackRef.current = true;
      clearTimer();
      const points = calcPolygonScore(true, timeLeft, TOTAL_TIME[difficulty], difficulty);
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, attempts: questionAttempts + 1 });
      // Seterra provinces: color tracks attempts. All other cases: always green (found_1).
      const foundType = (mode === 'provinces' && gameStrategy === 'seterra')
        ? (questionAttempts === 0 ? 'found_1' as const : questionAttempts === 1 ? 'found_2' as const : 'found_3' as const)
        : 'found_1' as const;
      game.revealRegion(q.correctProvinceId!, foundType);
      game.setFeedback('correct', q.correctProvinceId ?? undefined, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    // Wrong click
    playWrongSound();
    if (gameStrategy === 'seterra' && mode === 'provinces') {
      // Seterra provinces only: auto-reveal after MAX_ATTEMPTS wrong tries
      const newAttempts = questionAttempts + 1;
      game.addAttempt();
      if (newAttempts >= MAX_ATTEMPTS) {
        waitingRef.current = true;
        feedbackRef.current = true;
        clearTimer();
        game.addAnswer({ questionId: q.id, correct: false, timeUsed, pointsEarned: 0, attempts: newAttempts });
        game.revealRegion(q.correctProvinceId!, 'missed');
        game.setFeedback('wrong', q.correctProvinceId ?? undefined, feature.properties.id);
        setTimeout(() => { game.clearFeedback(); advance(); }, REVEAL_ADVANCE_DELAY);
      } else {
        feedbackRef.current = true;
        game.setFeedback('wrong', undefined, feature.properties.id);
        setTimeout(() => {
          if (!waitingRef.current) { game.clearFeedback(); feedbackRef.current = false; }
        }, WRONG_FLASH_DELAY);
      }
    } else {
      // All other modes (WorldGeo provinces + all non-province modes): unlimited, no reveal
      game.addAttempt();
      feedbackRef.current = true;
      game.setFeedback('wrong', undefined, feature.properties.id);
      setTimeout(() => {
        if (!waitingRef.current) { game.clearFeedback(); feedbackRef.current = false; }
      }, WRONG_FLASH_DELAY);
    }
  }, [game, difficulty, advance]); // eslint-disable-line react-hooks/exhaustive-deps

  // District click — always unlimited attempts, never auto-reveal
  const handleDistrictClick = useCallback((feature: GeoDistrictFeature) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, timeLeft, questionAttempts } = useGameStore.getState();
    const q = questions[currentIndex];
    const correct = feature.properties.id === q.correctDistrictId;
    const timeUsed = TOTAL_TIME[difficulty] - timeLeft;

    if (correct) {
      waitingRef.current = true;
      feedbackRef.current = true;
      clearTimer();
      const points = calcPolygonScore(true, timeLeft, TOTAL_TIME[difficulty], difficulty);
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, attempts: questionAttempts + 1 });
      game.revealRegion(q.correctDistrictId!, 'found_1'); // Always green for districts
      game.setFeedback('correct', q.correctDistrictId ?? undefined, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    // Wrong click — unlimited, no reveal
    game.addAttempt();
    feedbackRef.current = true;
    game.setFeedback('wrong', undefined, feature.properties.id);
    playWrongSound();
    setTimeout(() => {
      if (!waitingRef.current) { game.clearFeedback(); feedbackRef.current = false; }
    }, WRONG_FLASH_DELAY);
  }, [game, difficulty, advance]); // eslint-disable-line react-hooks/exhaustive-deps

  // Location click (capitals / cities) — always unlimited, no reveal
  const handleLocationClick = useCallback((lat: number, lng: number) => {
    if (waitingRef.current || feedbackRef.current || game.status !== 'playing') return;

    const { questions, currentIndex, timeLeft, mode } = useGameStore.getState();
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
    const correct = nearest.id === targetKey && isProximityCorrect(dist, difficulty);
    const timeUsed = TOTAL_TIME[difficulty] - timeLeft;
    const points = calcProximityScore(dist, timeLeft, TOTAL_TIME[difficulty], difficulty);

    if (correct) {
      waitingRef.current = true;
      feedbackRef.current = true;
      clearTimer();
      game.addAnswer({ questionId: q.id, correct: true, timeUsed, pointsEarned: points, distanceKm: Math.round(dist) });
      if (q.correctProvinceId) game.revealRegion(q.correctProvinceId, 'found_1');
      game.setFeedback('correct', q.correctProvinceId || q.targetId, undefined);
      playCorrectSound();
      setTimeout(() => { game.clearFeedback(); advance(); }, CORRECT_ADVANCE_DELAY);
      return;
    }

    // Wrong click — unlimited, no reveal
    game.addAttempt();
    feedbackRef.current = true;
    game.setFeedback('wrong', undefined, undefined);
    playWrongSound();
    setTimeout(() => {
      if (!waitingRef.current) { game.clearFeedback(); feedbackRef.current = false; }
    }, WRONG_FLASH_DELAY);
  }, [game, difficulty, advance, cities, provinces]); // eslint-disable-line react-hooks/exhaustive-deps

  return { handleProvinceClick, handleDistrictClick, handleLocationClick };
}
