import { create } from 'zustand';
import type {
  GameMode, GameStatus, Question, AnswerResult, AnswerFeedback, GameConfig,
} from '../types';
import { computeFinalScore } from '../utils/gameLogic';

/** A friend's result carried in a shared link ("beat my score"). */
export interface Challenge {
  score: number;
  time: number;
  correct: number;
  total: number;
}

interface GameState {
  status: GameStatus;
  mode: GameMode;
  scopeProvinceId: string | null;
  questions: Question[];
  currentIndex: number;
  score: number;
  lives: number;
  elapsedSeconds: number;
  answers: AnswerResult[];
  feedback: AnswerFeedback;
  highlightCorrectId: string | null;
  highlightWrongId: string | null;
  showStats: boolean;
  currentStreak: number;

  // Seterra/WorldGeo strategy state
  questionAttempts: number;
  revealedMap: Record<string, 'found_1' | 'found_2' | 'found_3' | 'missed'>;

  // Skip: question ids that have already used their one skip-and-requeue
  skippedIds: Set<string>;

  /** The exact settings this game was started with — used for share links. */
  config: GameConfig | null;
  challenge: Challenge | null;

  /** World "typing" quiz: the map registers how a typed answer is checked;
   *  the side panel's input calls it. Returns false for a wrong answer. */
  typedAnswerHandler: ((text: string) => boolean) | null;
  setTypedAnswerHandler: (h: ((text: string) => boolean) | null) => void;

  startGame: (mode: GameMode, questions: Question[], scopeProvinceId?: string | null, config?: GameConfig | null, challenge?: Challenge | null) => void;
  nextQuestion: () => void;
  skipQuestion: () => void;
  addAnswer: (result: AnswerResult) => void;
  setFeedback: (feedback: AnswerFeedback, correctId?: string, wrongId?: string) => void;
  clearFeedback: () => void;
  tickElapsed: () => void;
  loseLife: () => void;
  endGame: () => void;
  goToMenu: () => void;
  setShowStats: (v: boolean) => void;
  addAttempt: () => void;
  revealRegion: (id: string, type: 'found_1' | 'found_2' | 'found_3' | 'missed') => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  status: 'menu',
  mode: 'provinces',
  scopeProvinceId: null,
  questions: [],
  currentIndex: 0,
  score: 0,
  lives: Number.POSITIVE_INFINITY,
  elapsedSeconds: 0,
  answers: [],
  feedback: null,
  highlightCorrectId: null,
  highlightWrongId: null,
  showStats: false,
  currentStreak: 0,
  questionAttempts: 0,
  revealedMap: {},
  skippedIds: new Set(),
  config: null,
  challenge: null,
  typedAnswerHandler: null,
  setTypedAnswerHandler: (typedAnswerHandler) => set({ typedAnswerHandler }),

  startGame: (mode, questions, scopeProvinceId = null, config = null, challenge = null) => set({
    config,
    challenge,
    status: 'playing',
    mode,
    scopeProvinceId,
    questions,
    currentIndex: 0,
    score: 0,
    lives: Number.POSITIVE_INFINITY,
    elapsedSeconds: 0,
    answers: [],
    feedback: null,
    highlightCorrectId: null,
    highlightWrongId: null,
    currentStreak: 0,
    questionAttempts: 0,
    revealedMap: {},
    skippedIds: new Set(),
  }),

  nextQuestion: () => {
    const { currentIndex, questions } = get();
    if (currentIndex + 1 >= questions.length) {
      get().endGame();
    } else {
      set({
        currentIndex: currentIndex + 1,
        feedback: null,
        highlightCorrectId: null,
        highlightWrongId: null,
        questionAttempts: 0,
      });
    }
  },

  // Moves the current question to the end of the queue instead of scoring
  // it, so the player sees it again after everything else. Each question can
  // only be skipped once, and the last remaining question can't be skipped
  // (there is nothing left to bring forward).
  skipQuestion: () => {
    const { questions, currentIndex, skippedIds } = get();
    const current = questions[currentIndex];
    if (!current || skippedIds.has(current.id) || currentIndex >= questions.length - 1) return;
    const reordered = [...questions];
    const [moved] = reordered.splice(currentIndex, 1);
    reordered.push(moved);
    set({
      questions: reordered,
      skippedIds: new Set(skippedIds).add(current.id),
      feedback: null,
      highlightCorrectId: null,
      highlightWrongId: null,
      questionAttempts: 0,
    });
  },

  // The score shown everywhere is the final-score formula (accuracy +
  // attempts + time), evaluated on the answers so far.
  addAnswer: (result) => set((s) => {
    const answers = [...s.answers, result];
    return {
      answers,
      score: computeFinalScore(answers, s.elapsedSeconds, s.questions.length).score,
      currentStreak: result.correct ? s.currentStreak + 1 : 0,
    };
  }),

  setFeedback: (feedback, correctId, wrongId) => set({
    feedback,
    highlightCorrectId: correctId ?? null,
    highlightWrongId: wrongId ?? null,
  }),

  clearFeedback: () => set({
    feedback: null,
    highlightCorrectId: null,
    highlightWrongId: null,
  }),

  tickElapsed: () => set((s) => ({ elapsedSeconds: s.elapsedSeconds + 1 })),

  loseLife: () => {},

  // Recompute with the final elapsed time so the result screen, the stats
  // and the share card all show the same number.
  endGame: () => set((s) => ({
    status: 'results',
    score: computeFinalScore(s.answers, s.elapsedSeconds, s.questions.length).score,
  })),
  goToMenu: () => set({
    status: 'menu',
    challenge: null,
    scopeProvinceId: null,
    feedback: null,
    highlightCorrectId: null,
    highlightWrongId: null,
    questionAttempts: 0,
    revealedMap: {},
    skippedIds: new Set(),
  }),
  setShowStats: (showStats) => set({ showStats }),

  addAttempt: () => set((s) => ({ questionAttempts: s.questionAttempts + 1 })),
  revealRegion: (id, type) => set((s) => ({
    revealedMap: { ...s.revealedMap, [id]: type },
  })),
}));
