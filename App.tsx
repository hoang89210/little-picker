// tslint:disable
/* eslint-disable */
import {
  Clock,
  HelpCircle,
  Home,
  Menu,
  Music,
  Play,
  RotateCw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BGM_URL,
  ENGLISH_PRAISE_POOL,
  FULL_ASSETS_MANIFEST,
  getConfig,
  ROUND_DURATION_OPTIONS,
  THEME_CONFIG,
  ThemeId,
  VIETNAMESE_PRAISE_POOL,
  VocabItemConfig,
} from './constants';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  exitLandscape,
  isForcedLandscape,
  requestLandscape,
} from './utils/landscape';
import {
  clamp,
  createFixedStepper,
  drawAsset,
  drawBackground,
  formatTime,
  gameAudio,
  GameState,
  MenuOverlay,
  prepareCanvas,
  shuffle,
  useAssets,
  useInput,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

interface FlyingItem {
  item: VocabItemConfig;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  t: number;
  duration: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'star' | 'sparkle' | 'ring';
}

interface ItemAnimState {
  scale: number;
  shakeTimer: number;
  regrowTimer: number;
  popTimer: number;
}

interface HelperState {
  x: number;
  y: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  progress: number;
  phase: 'idle' | 'going' | 'returning';
  facingRight: boolean;
  tilt: number;
  headShakeTimer: number;
  pendingItem: VocabItemConfig | null;
}

interface SimState {
  themeId: ThemeId;
  roundDurationSec: number;
  sessionTimeLeft: number;
  roundTimeLeft: number;
  roundPhase: 'active' | 'revealing';
  revealTimer: number;
  deck: VocabItemConfig[];
  deckIndex: number;
  lastTargetId: string | null;
  currentTarget: VocabItemConfig;
  hintItemId: string | null;
  hintPulseTime: number;
  helper: HelperState;
  flyingItems: FlyingItem[];
  particles: Particle[];
  itemStates: Record<string, ItemAnimState>;
  basketBounce: number;
  elapsedTime: number;
  learnedIds: Set<string>;
  hoveredItemId: string | null;
  focusedItemIndex: number | null;
  sparkleTrailCooldown: number;
}

const STORAGE_BEST_PREFIX = 'little_picker_best_';

function readBestScore(themeId: ThemeId): number {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_BEST_PREFIX}${themeId}`);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(themeId: ThemeId, score: number): number {
  const prev = readBestScore(themeId);
  const next = Math.max(prev, score);
  try {
    window.localStorage.setItem(
      `${STORAGE_BEST_PREFIX}${themeId}`,
      String(next),
    );
  } catch {
    // Ignore storage quota or sandbox errors
  }
  return next;
}

function createDeckAvoidingRepeat(
  roster: VocabItemConfig[],
  lastId: string | null,
): VocabItemConfig[] {
  const shuffled = shuffle(roster);
  if (lastId && shuffled.length > 1 && shuffled[0].id === lastId) {
    const swapIdx = 1 + Math.floor(Math.random() * (shuffled.length - 1));
    [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
  }
  return shuffled;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let speechUnlocked = false;
let pendingSpeakTimer: number | null = null;

function refreshVoices(): void {
  try {
    const v = window.speechSynthesis?.getVoices?.() ?? [];
    if (v.length) cachedVoices = v;
  } catch {
    /* ignore */
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
  } catch {
    /* ignore */
  }
}

function pickEnglishVoice(): SpeechSynthesisVoice | undefined {
  if (!cachedVoices.length) refreshVoices();
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  return (
    cachedVoices.find((v) => norm(v.lang) === 'en-us') ||
    cachedVoices.find((v) => norm(v.lang) === 'en-gb') ||
    cachedVoices.find((v) => norm(v.lang).startsWith('en'))
  );
}

/** Call from a user gesture (tap) to unlock speech + audio on mobile browsers. */
export function unlockAudioAndSpeech(): void {
  try {
    gameAudio.resume();
  } catch {
    /* ignore */
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    refreshVoices();
    if (!speechUnlocked) {
      // A (near) silent utterance inside the gesture unlocks TTS on Android/iOS.
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0.01;
      u.lang = 'en-US';
      synth.speak(u);
      speechUnlocked = true;
    }
    if (synth.paused) synth.resume();
  } catch {
    /* ignore */
  }
}

function speakWord(text: string, rate: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    const wasBusy = synth.speaking || synth.pending;
    if (wasBusy) synth.cancel();
    if (pendingSpeakTimer !== null) {
      window.clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }
    const doSpeak = () => {
      pendingSpeakTimer = null;
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        const voice = pickEnglishVoice();
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang || 'en-US';
        utterance.rate = clamp(rate, 0.5, 1.2);
        utterance.pitch = 1.08;
        utterance.volume = 1.0;
        // Keep a reference: some browsers GC utterances and drop speech.
        (window as unknown as {__lpUtterance?: SpeechSynthesisUtterance}).__lpUtterance =
          utterance;
        synth.speak(utterance);
        // Chrome Android sometimes leaves the queue paused.
        window.setTimeout(() => {
          try {
            if (synth.paused) synth.resume();
          } catch {
            /* ignore */
          }
        }, 80);
      } catch {
        /* ignore */
      }
    };
    // Chrome Android can drop an utterance spoken right after cancel().
    if (wasBusy) pendingSpeakTimer = window.setTimeout(doSpeak, 60);
    else doSpeak();
  } catch {
    // Speech synthesis unavailable or blocked; gentle chime fallback still plays
  }
}

function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function quadBezierPoint(
  p0: number,
  p1: number,
  p2: number,
  t: number,
): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

function createInitialSim(
  themeId: ThemeId,
  roundDurationSec: number,
): SimState {
  const theme = THEME_CONFIG[themeId];
  const deck = createDeckAvoidingRepeat(theme.roster, null);
  const firstTarget = deck[0];
  const itemStates: Record<string, ItemAnimState> = {};
  for (const item of theme.roster) {
    itemStates[item.id] = {
      scale: 1,
      shakeTimer: 0,
      regrowTimer: 0,
      popTimer: 0,
    };
  }
  return {
    themeId,
    roundDurationSec,
    sessionTimeLeft: getConfig('sessionDurationSec'),
    roundTimeLeft: roundDurationSec,
    roundPhase: 'active',
    revealTimer: 0,
    deck,
    deckIndex: 0,
    lastTargetId: firstTarget.id,
    currentTarget: firstTarget,
    hintItemId: null,
    hintPulseTime: 0,
    helper: {
      x: theme.helperRestX,
      y: theme.helperRestY,
      startX: theme.helperRestX,
      startY: theme.helperRestY,
      ctrlX: theme.helperRestX,
      ctrlY: theme.helperRestY,
      targetX: theme.helperRestX,
      targetY: theme.helperRestY,
      progress: 0,
      phase: 'idle',
      facingRight: true,
      tilt: 0,
      headShakeTimer: 0,
      pendingItem: null,
    },
    flyingItems: [],
    particles: [],
    itemStates,
    basketBounce: 0,
    elapsedTime: 0,
    learnedIds: new Set<string>([firstTarget.id]),
    hoveredItemId: null,
    focusedItemIndex: null,
    sparkleTrailCooldown: 0,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const isMobile = useIsMobile();

  // --- GLOBAL PAUSE STATE ---
  const lastCancelRef = useRef(false);
  const lastPointerDownRef = useRef(false);
  const lastKeyNavRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    confirm: false,
  });

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(FULL_ASSETS_MANIFEST);

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;
  // Pixel-fit the play canvas to its panel (largest size keeping 1376:768), recomputed
  // whenever the panel or the visible viewport changes (rotation, browser chrome, etc.).
  const [playFit, setPlayFit] = useState<{w: number; h: number} | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const panel = canvas?.parentElement;
    if (!canvas || !panel) return;
    const ratio = canvasWidth / canvasHeight;
    const fit = () => {
      const cs = getComputedStyle(panel);
      const pw =
        panel.clientWidth -
        parseFloat(cs.paddingLeft || '0') -
        parseFloat(cs.paddingRight || '0');
      const ph =
        panel.clientHeight -
        parseFloat(cs.paddingTop || '0') -
        parseFloat(cs.paddingBottom || '0');
      if (pw <= 0 || ph <= 0) return;
      let w = pw;
      let h = w / ratio;
      if (h > ph) {
        h = ph;
        w = h * ratio;
      }
      w = Math.floor(w);
      h = Math.floor(h);
      setPlayFit((prev) =>
        prev && prev.w === w && prev.h === h ? prev : {w, h},
      );
    };
    fit();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(panel);
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', fit);
    window.visualViewport?.addEventListener('resize', fit);
    const timers = [80, 300, 700].map((ms) => window.setTimeout(fit, ms));
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', fit);
      window.removeEventListener('orientationchange', fit);
      window.visualViewport?.removeEventListener('resize', fit);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [canvasWidth, canvasHeight, assetsReady]);

  if (!stepperRef.current) {
    const stepMs = getConfig('stepMs');
    const maxSubSteps = getConfig('maxSubSteps');
    stepperRef.current = createFixedStepper(stepMs, maxSubSteps);
  }

  // Load Google Fonts ('Fredoka' & 'Nunito') cleanly
  useEffect(() => {
    const id = 'little-picker-google-fonts';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@600;700;800&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  // --- UI & SETTINGS STATE ---
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>('fruits');
  const [roundDurationSec, setRoundDurationSec] = useState<number>(
    getConfig('defaultRoundDurationSec'),
  );
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);

  const [bestScores, setBestScores] = useState<Record<ThemeId, number>>(() => ({
    fruits: readBestScore('fruits'),
    flowers: readBestScore('flowers'),
  }));

  // Reactive HUD mirrors (updated only when values change, not every frame)
  const [currentTargetItem, setCurrentTargetItem] = useState<VocabItemConfig>(
    THEME_CONFIG.fruits.roster[0],
  );
  const [hudSessionTime, setHudSessionTime] = useState<number>(
    getConfig('sessionDurationSec'),
  );
  const [hudRoundRatio, setHudRoundRatio] = useState<number>(1);
  const [hudRoundSecondsLeft, setHudRoundSecondsLeft] = useState<number>(
    getConfig('defaultRoundDurationSec'),
  );
  const [feedbackToast, setFeedbackToast] = useState<{
    id: number;
    textEn: string;
    textVi: string;
    tone: 'positive' | 'hint';
  } | null>(null);
  const [learnedItemsSnapshot, setLearnedItemsSnapshot] = useState<
    VocabItemConfig[]
  >([]);
  const [jarStarsLit, setJarStarsLit] = useState(0);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = initialLevel;
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const isMenuOpenRef = useRef(false);
  isMenuOpenRef.current = isGameMenuOpen || isHowToPlayOpen;

  const simRef = useRef<SimState>(
    createInitialSim(selectedTheme, roundDurationSec),
  );

  // Sync SFX volume on mount
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  // Victory sound + star jar cascade + save best score
  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare();
      const sim = simRef.current;
      const updatedBest = saveBestScore(sim.themeId, gameState.score);
      setBestScores((prev) => ({...prev, [sim.themeId]: updatedBest}));
      const roster = THEME_CONFIG[sim.themeId].roster;
      setLearnedItemsSnapshot(
        roster.filter((item) => sim.learnedIds.has(item.id)),
      );
      const totalStars = Math.min(gameState.score, 24);
      setJarStarsLit(0);
      if (totalStars > 0) {
        let current = 0;
        const interval = window.setInterval(() => {
          current += 1;
          setJarStarsLit(current);
          gameAudio.playHoverMicroTone();
          if (current >= totalStars) {
            window.clearInterval(interval);
            gameAudio.playPowerupChime();
          }
        }, 90);
        return () => window.clearInterval(interval);
      }
    }
  }, [gameState.status, gameState.score]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // Keep toast auto-clearing cleanly
  useEffect(() => {
    if (!feedbackToast) return;
    const t = window.setTimeout(() => {
      setFeedbackToast(null);
    }, 1800);
    return () => window.clearTimeout(t);
  }, [feedbackToast]);

  const inputRef = useInput(canvasRef, assetsReady, {
    width: canvasWidth,
    height: canvasHeight,
  });

  const showToast = useCallback(
    (textEn: string, textVi: string, tone: 'positive' | 'hint') => {
      setFeedbackToast({
        id: Date.now() + Math.random(),
        textEn,
        textVi,
        tone,
      });
    },
    [],
  );

  // --- Core Game Logic ---
  const startRun = useCallback(
    (level: number, score: number, themeOverride?: ThemeId) => {
      const themeToUse = themeOverride ?? selectedTheme;
      const freshSim = createInitialSim(themeToUse, roundDurationSec);
      simRef.current = freshSim;

      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;

      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setFeedbackToast(null);
      setCurrentTargetItem(freshSim.currentTarget);
      setHudSessionTime(freshSim.sessionTimeLeft);
      setHudRoundRatio(1);
      setHudRoundSecondsLeft(roundDurationSec);

      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level,
        score,
      }));

      if (sdk) {
        sdk.startGame();
      }

      console.log('GAME_STARTED');
      gameAudio.resume();
      gameAudio.playConfirmSelect();
      speakWord(freshSim.currentTarget.word, getConfig('speechRate'));
    },
    [sdk, selectedTheme, roundDurationSec],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const quitToStart = useCallback(() => {
    stopSpeech();
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setFeedbackToast(null);
    setGameState((prev) => ({
      ...prev,
      status: 'START',
      score: 0,
      level: 1,
    }));
  }, []);

  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      assetsReady &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame, assetsReady]);

  const advanceToNextRound = useCallback((sim: SimState) => {
    const theme = THEME_CONFIG[sim.themeId];
    let nextIndex = sim.deckIndex + 1;
    if (nextIndex >= sim.deck.length) {
      sim.deck = createDeckAvoidingRepeat(theme.roster, sim.lastTargetId);
      nextIndex = 0;
    }
    sim.deckIndex = nextIndex;
    sim.currentTarget = sim.deck[nextIndex];
    sim.lastTargetId = sim.currentTarget.id;
    sim.learnedIds.add(sim.currentTarget.id);
    sim.roundTimeLeft = sim.roundDurationSec;
    sim.roundPhase = 'active';
    sim.revealTimer = 0;
    sim.hintItemId = null;

    setCurrentTargetItem(sim.currentTarget);
    setHudRoundRatio(1);
    setHudRoundSecondsLeft(sim.roundDurationSec);
    speakWord(sim.currentTarget.word, getConfig('speechRate'));
  }, []);

  const spawnBurst = (
    sim: SimState,
    x: number,
    y: number,
    count: number,
    kind: 'star' | 'sparkle',
  ) => {
    const colors = ['#FFD166', '#FF8A5B', '#56C596', '#FF70A6', '#FFF3B0'];
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 110 + Math.random() * 190;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.4,
        size: kind === 'star' ? 14 + Math.random() * 10 : 7 + Math.random() * 6,
        color: colors[i % colors.length],
        kind,
      });
    }
    sim.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.45,
      size: 20,
      color: '#FFD166',
      kind: 'ring',
    });
  };

  const triggerItemPick = useCallback(
    (item: VocabItemConfig) => {
      const sim = simRef.current;
      if (gameStateRef.current.status !== 'PLAYING' || isMenuOpenRef.current) {
        return;
      }
      if (sim.roundPhase !== 'active') return;
      if (sim.helper.phase === 'going') return;

      const theme = THEME_CONFIG[sim.themeId];
      const itemState = sim.itemStates[item.id];
      if (itemState) {
        itemState.popTimer = 0.25;
      }

      const isCorrect = item.id === sim.currentTarget.id;

      if (isCorrect) {
        sim.helper.startX = sim.helper.x;
        sim.helper.startY = sim.helper.y;
        sim.helper.targetX = item.anchorX;
        sim.helper.targetY = item.anchorY + 14;
        // Curved path: squirrel routes via tree trunk if climbing high; bee arcs gracefully
        if (sim.themeId === 'fruits' && item.anchorY < 470) {
          sim.helper.ctrlX = theme.helperRestX;
          sim.helper.ctrlY = 470;
        } else {
          sim.helper.ctrlX = (sim.helper.startX + sim.helper.targetX) / 2;
          sim.helper.ctrlY =
            Math.min(sim.helper.startY, sim.helper.targetY) - 110;
        }
        sim.helper.progress = 0;
        sim.helper.phase = 'going';
        sim.helper.pendingItem = item;
        sim.helper.facingRight = item.anchorX >= sim.helper.x;
        sim.hintItemId = null;
        gameAudio.playCrispClick();
      } else {
        // Gentle non-punitive feedback: turn toward tap, head-shake, wiggle item, soft boop, warm halo hint
        sim.helper.facingRight = item.anchorX >= sim.helper.x;
        sim.helper.headShakeTimer = 0.55;
        if (itemState) {
          itemState.shakeTimer = 0.45;
        }
        sim.hintItemId = sim.currentTarget.id;
        gameAudio.playTone({
          type: 'sine',
          freq: 330,
          freqTo: 262,
          dur: 0.14,
          gain: 0.08,
        });
        showToast(
          `Find ${sim.currentTarget.word}!`,
          `Thử chạm vào hình đang tỏa sáng nhé!`,
          'hint',
        );
      }
    },
    [showToast],
  );

  // QA-only test hook. Does not change shipped defaults (180s session, 12s rounds).
  useEffect(() => {
    const api = {
      getState: () => {
        const sim = simRef.current;
        return {
          status: gameStateRef.current.status,
          score: gameStateRef.current.score,
          themeId: sim.themeId,
          currentTargetId: sim.currentTarget.id,
          currentTargetWord: sim.currentTarget.word,
          sessionTimeLeft: sim.sessionTimeLeft,
          roundTimeLeft: sim.roundTimeLeft,
          roundPhase: sim.roundPhase,
          helperPhase: sim.helper.phase,
          helperX: sim.helper.x,
          helperY: sim.helper.y,
          helperTargetX: sim.helper.targetX,
          helperTargetY: sim.helper.targetY,
          hintItemId: sim.hintItemId,
          roster: THEME_CONFIG[sim.themeId].roster.map((item) => ({
            id: item.id,
            word: item.word,
            anchorX: item.anchorX,
            anchorY: item.anchorY,
          })),
        };
      },
      start: (theme?: ThemeId) => {
        startRun(1, 0, theme);
      },
      pick: (id: string) => {
        const item = THEME_CONFIG[simRef.current.themeId].roster.find(
          (entry) => entry.id === id,
        );
        if (item) triggerItemPick(item);
      },
      setSessionTimeLeft: (sec: number) => {
        simRef.current.sessionTimeLeft = Math.max(0, sec);
        setHudSessionTime(Math.ceil(Math.max(0, sec)));
      },
      setRoundTimeLeft: (sec: number) => {
        simRef.current.roundTimeLeft = Math.max(0, sec);
        setHudRoundSecondsLeft(Math.ceil(Math.max(0, sec)));
        if (simRef.current.roundDurationSec > 0) {
          setHudRoundRatio(
            Math.max(0, sec) / simRef.current.roundDurationSec,
          );
        }
      },
    };
    (window as unknown as {__LITTLE_PICKER_TEST__?: typeof api}).__LITTLE_PICKER_TEST__ =
      api;
    return () => {
      delete (window as unknown as {__LITTLE_PICKER_TEST__?: typeof api})
        .__LITTLE_PICKER_TEST__;
    };
  }, [startRun, triggerItemPick]);

  const handleRepeatAudio = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    speakWord(simRef.current.currentTarget.word, getConfig('speechRate'));
  }, []);

  const handleHintButton = useCallback(() => {
    const sim = simRef.current;
    gameAudio.resume();
    gameAudio.playHoverMicroTone();
    sim.hintItemId = sim.currentTarget.id;
    speakWord(sim.currentTarget.word, getConfig('speechRate'));
    showToast(
      `Look for ${sim.currentTarget.word}!`,
      `Gợi ý nè: ${sim.currentTarget.word}!`,
      'hint',
    );
  }, [showToast]);

  // --- Update Loop ---
  const update = (deltaTime: number) => {
    const sim = simRef.current;
    sim.elapsedTime += deltaTime;

    if (gameStateRef.current.status !== 'PLAYING' || isMenuOpenRef.current) {
      return;
    }

    const theme = THEME_CONFIG[sim.themeId];
    const input = inputRef.current;

    // 1. Session 3-Minute Timer
    const prevSessionSec = Math.ceil(sim.sessionTimeLeft);
    sim.sessionTimeLeft = Math.max(0, sim.sessionTimeLeft - deltaTime);
    const nextSessionSec = Math.ceil(sim.sessionTimeLeft);
    if (nextSessionSec !== prevSessionSec) {
      setHudSessionTime(nextSessionSec);
    }

    if (sim.sessionTimeLeft <= 0) {
      stopSpeech();
      setGameState((prev) => ({...prev, status: 'VICTORY'}));
      return;
    }

    // 2. Round Countdown Timer (10s / 12s / 15s)
    if (sim.roundPhase === 'active' && sim.helper.phase !== 'going') {
      const prevRoundSec = Math.ceil(sim.roundTimeLeft);
      sim.roundTimeLeft = Math.max(0, sim.roundTimeLeft - deltaTime);
      const nextRoundSec = Math.ceil(sim.roundTimeLeft);
      if (nextRoundSec !== prevRoundSec) {
        setHudRoundSecondsLeft(nextRoundSec);
      }
      setHudRoundRatio(
        sim.roundDurationSec > 0
          ? sim.roundTimeLeft / sim.roundDurationSec
          : 0,
      );

      if (sim.roundTimeLeft <= 0) {
        sim.roundPhase = 'revealing';
        sim.revealTimer = getConfig('autoAdvanceDelaySec');
        sim.hintItemId = sim.currentTarget.id;
        gameAudio.playConfirmSelect();
        speakWord(`It's ${sim.currentTarget.word}!`, getConfig('speechRate'));
        showToast(
          `It's ${sim.currentTarget.word}!`,
          `Đáp án là ${sim.currentTarget.word}!`,
          'hint',
        );
      }
    } else if (sim.roundPhase === 'revealing') {
      sim.revealTimer -= deltaTime;
      if (sim.revealTimer <= 0) {
        advanceToNextRound(sim);
      }
    }

    // 3. Pointer Hit-Testing on Panel 2 Canvas
    const pointer = input.pointer;
    let hovered: string | null = null;
    for (const item of theme.roster) {
      const hitRadius = Math.max(66, item.targetSize * 0.72);
      const dx = pointer.x - item.anchorX;
      const dy = pointer.y - item.anchorY;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        hovered = item.id;
        break;
      }
    }
    sim.hoveredItemId = hovered;

    if (pointer.down && !lastPointerDownRef.current) {
      let bestItem: VocabItemConfig | null = null;
      let bestDistSq = Infinity;
      for (const item of theme.roster) {
        const hitRadius = Math.max(76, item.targetSize * 0.8);
        const dx = pointer.x - item.anchorX;
        const dy = pointer.y - item.anchorY;
        const distSq = dx * dx + dy * dy;
        if (distSq <= hitRadius * hitRadius && distSq < bestDistSq) {
          bestDistSq = distSq;
          bestItem = item;
        }
      }
      if (bestItem) {
        triggerItemPick(bestItem);
      }
    }
    lastPointerDownRef.current = pointer.down;

    // 4. Optional Keyboard Navigation Support
    const {left, right, up, down, confirm} = input.actions;
    const navMoved =
      (left && !lastKeyNavRef.current.left) ||
      (right && !lastKeyNavRef.current.right) ||
      (up && !lastKeyNavRef.current.up) ||
      (down && !lastKeyNavRef.current.down);
    if (navMoved) {
      const count = theme.roster.length;
      const cur = sim.focusedItemIndex ?? 0;
      const step = left || up ? -1 : 1;
      sim.focusedItemIndex = (cur + step + count) % count;
      gameAudio.playHoverMicroTone();
    }
    if (
      confirm &&
      !lastKeyNavRef.current.confirm &&
      sim.focusedItemIndex !== null
    ) {
      const targetItem = theme.roster[sim.focusedItemIndex];
      if (targetItem) triggerItemPick(targetItem);
    }
    lastKeyNavRef.current = {left, right, up, down, confirm};

    // 5. Helper Traversal & Animation
    const h = sim.helper;
    const travelDur = Math.max(0.25, getConfig('helperTravelDurationSec'));
    if (h.headShakeTimer > 0) {
      h.headShakeTimer = Math.max(0, h.headShakeTimer - deltaTime);
    }

    if (h.phase === 'going' || h.phase === 'returning') {
      h.progress = Math.min(1, h.progress + deltaTime / travelDur);
      const eased = easeInOutCubic(h.progress);
      const prevX = h.x;
      const prevY = h.y;
      h.x = quadBezierPoint(h.startX, h.ctrlX, h.targetX, eased);
      h.y = quadBezierPoint(h.startY, h.ctrlY, h.targetY, eased);

      const vx = h.x - prevX;
      const vy = h.y - prevY;
      if (Math.abs(vx) > 0.1) {
        h.facingRight = vx > 0;
      }
      h.tilt = clamp(vy * 0.025, -0.32, 0.32);

      // Sparkle trail during movement
      sim.sparkleTrailCooldown -= deltaTime;
      if (sim.sparkleTrailCooldown <= 0) {
        sim.sparkleTrailCooldown = 0.045;
        sim.particles.push({
          x: h.x + (Math.random() - 0.5) * 18,
          y: h.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 24,
          vy: -20 - Math.random() * 25,
          life: 0,
          maxLife: 0.42,
          size: 7,
          color: sim.themeId === 'fruits' ? '#FFE194' : '#FFF3B0',
          kind: 'sparkle',
        });
      }

      if (h.progress >= 1) {
        if (h.phase === 'going' && h.pendingItem) {
          const picked = h.pendingItem;
          h.pendingItem = null;

          // Correct pick resolution!
          sim.flyingItems.push({
            item: picked,
            startX: picked.anchorX,
            startY: picked.anchorY,
            endX: theme.basketX,
            endY: theme.basketY - 22,
            t: 0,
            duration: 0.48,
          });
          const itemSt = sim.itemStates[picked.id];
          if (itemSt) {
            itemSt.regrowTimer = 0.7;
          }

          spawnBurst(sim, picked.anchorX, picked.anchorY, 12, 'star');
          gameAudio.playCoinPickup();

          const points = getConfig('pointsPerCorrectPick');
          const nextScore = gameStateRef.current.score + points;
          console.log('SCORE_UPDATED', nextScore);
          setGameState((prev) => ({
            ...prev,
            score: nextScore,
          }));

          const viPraise =
            VIETNAMESE_PRAISE_POOL[
              Math.floor(Math.random() * VIETNAMESE_PRAISE_POOL.length)
            ];
          const enPraise =
            ENGLISH_PRAISE_POOL[
              Math.floor(Math.random() * ENGLISH_PRAISE_POOL.length)
            ];
          showToast(
            `${picked.word}! ${enPraise}`,
            `${viPraise} ${picked.word}!`,
            'positive',
          );
          speakWord(`${picked.word}! ${enPraise}`, getConfig('speechRate'));

          // Return helper smoothly to rest
          h.startX = h.x;
          h.startY = h.y;
          h.targetX = theme.helperRestX;
          h.targetY = theme.helperRestY;
          h.ctrlX = (h.startX + h.targetX) / 2;
          h.ctrlY = Math.min(h.startY, h.targetY) - 80;
          h.progress = 0;
          h.phase = 'returning';
          h.facingRight = h.targetX >= h.startX;

          advanceToNextRound(sim);
        } else {
          h.phase = 'idle';
          h.tilt = 0;
          h.facingRight = true;
        }
      }
    } else {
      h.tilt = 0;
    }

    // 6. Hint Pulse
    if (sim.hintItemId) {
      sim.hintPulseTime += deltaTime * getConfig('hintPulseSpeed');
    }

    // 7. Item Animations
    for (const item of theme.roster) {
      const st = sim.itemStates[item.id];
      if (!st) continue;
      if (st.shakeTimer > 0) st.shakeTimer = Math.max(0, st.shakeTimer - deltaTime);
      if (st.regrowTimer > 0)
        st.regrowTimer = Math.max(0, st.regrowTimer - deltaTime);
      if (st.popTimer > 0) st.popTimer = Math.max(0, st.popTimer - deltaTime);
      const isHovered = sim.hoveredItemId === item.id;
      const targetScale = isHovered ? 1.12 : 1.0;
      st.scale += (targetScale - st.scale) * Math.min(1, deltaTime * 12);
    }

    // 8. Flying Items to Basket
    for (let i = sim.flyingItems.length - 1; i >= 0; i -= 1) {
      const fi = sim.flyingItems[i];
      fi.t += deltaTime / fi.duration;
      if (fi.t >= 1) {
        sim.flyingItems.splice(i, 1);
        sim.basketBounce = 1.0;
        spawnBurst(sim, theme.basketX, theme.basketY - 26, 6, 'sparkle');
      }
    }
    if (sim.basketBounce > 0) {
      sim.basketBounce = Math.max(0, sim.basketBounce - deltaTime * 3.5);
    }

    // 9. Particles
    for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
      const p = sim.particles[i];
      p.life += deltaTime;
      if (p.life >= p.maxLife) {
        sim.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.vy += 240 * deltaTime;
    }
  };

  // --- Render Loop ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, canvasWidth, canvasHeight);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const sim = simRef.current;
    const activeThemeId =
      gameStateRef.current.status === 'START' ? selectedTheme : sim.themeId;
    const theme = THEME_CONFIG[activeThemeId];

    // 1. Scenic Pastel Background
    drawBackground(
      ctx,
      assets[theme.bgAssetKey],
      canvasWidth,
      canvasHeight,
      theme.fallbackBgColor,
    );

    // 2. Fruits Tree OR Garden Pond Props
    if (activeThemeId === 'fruits') {
      const treeH = 700;
      const treeW = treeH * getConfig('assetFruitTreeAspectRatio');
      const treeX = canvasWidth / 2 - treeW / 2;
      const treeY = canvasHeight - 33 - treeH;
      drawAsset(
        ctx,
        assets['fruit_tree'],
        treeX,
        treeY,
        treeW,
        treeH,
        (c) => {
          c.fillStyle = '#8D5B4C';
          c.fillRect(canvasWidth / 2 - 45, 320, 90, 410);
          c.fillStyle = '#97D8A3';
          c.beginPath();
          c.arc(canvasWidth / 2, 270, 230, 0, Math.PI * 2);
          c.fill();
        },
      );
    } else {
      // Cozy soft pastel pond beneath Lotus
      const lotusItem = theme.roster.find((r) => r.hasLilyPad);
      if (lotusItem) {
        ctx.save();
        ctx.fillStyle = 'rgba(130, 209, 234, 0.55)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(
          lotusItem.anchorX,
          lotusItem.anchorY + 26,
          105,
          36,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Draw 12 Collectible Vocabulary Items
    theme.roster.forEach((item, index) => {
      const st = sim.itemStates[item.id];
      if (!st) return;

      // Smooth regrow scale after being picked
      let regrowScale = 1;
      if (st.regrowTimer > 0) {
        const progress = 1 - st.regrowTimer / 0.7;
        regrowScale = progress < 0.4 ? 0 : Math.min(1, (progress - 0.4) / 0.6);
      }
      if (regrowScale <= 0.02) return;

      const aspect = item.origWidth / item.origHeight;
      const drawH = item.targetSize;
      const drawW = drawH * aspect;

      const isHinted = sim.hintItemId === item.id;
      const isKeyboardFocused = sim.focusedItemIndex === index;
      const bob = Math.sin(sim.elapsedTime * 2.2 + index * 0.9) * 3.5;
      const shakeX =
        st.shakeTimer > 0 ? Math.sin(st.shakeTimer * 44) * 7 : 0;
      const popBoost =
        st.popTimer > 0 ? Math.sin((st.popTimer / 0.25) * Math.PI) * 0.16 : 0;

      const cx = item.anchorX + shakeX;
      const cy = item.anchorY + bob;

      // Soft warm halo for hinted item or keyboard focus
      if (isHinted || isKeyboardFocused) {
        const pulse = 0.5 + 0.5 * Math.sin(sim.hintPulseTime * 2);
        const haloRadius = Math.max(
          0,
          Math.max(drawW, drawH) * 0.58 + pulse * 12,
        );
        ctx.save();
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, haloRadius);
        grad.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
        grad.addColorStop(0.65, 'rgba(255, 209, 102, 0.35)');
        grad.addColorStop(1, 'rgba(255, 209, 102, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isHinted
          ? 'rgba(255, 183, 3, 0.9)'
          : 'rgba(86, 197, 150, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(0, haloRadius * 0.85), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft ground/canopy drop shadow
      ctx.save();
      ctx.fillStyle = 'rgba(61, 44, 46, 0.14)';
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy + drawH * 0.44,
        Math.max(0, drawW * 0.36 * regrowScale),
        Math.max(0, 9 * regrowScale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();

      // Draw item sprite preserving aspect ratio
      const totalScale = st.scale * regrowScale * (1 + popBoost);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(totalScale, totalScale);
      drawAsset(
        ctx,
        assets[item.assetKey],
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH,
        (c) => {
          c.fillStyle = '#FF8A5B';
          c.beginPath();
          c.arc(0, 0, drawW * 0.4, 0, Math.PI * 2);
          c.fill();
        },
      );
      ctx.restore();
    });

    // 4. Woven Picnic Basket (Bottom Right)
    {
      const basketH = 122;
      const basketW = basketH * getConfig('assetBasketAspectRatio');
      const bounceScale =
        1 + Math.sin(sim.basketBounce * Math.PI) * 0.16;
      ctx.save();
      ctx.fillStyle = 'rgba(61, 44, 46, 0.16)';
      ctx.beginPath();
      ctx.ellipse(
        theme.basketX,
        theme.basketY + basketH * 0.44,
        Math.max(0, basketW * 0.42),
        12,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.translate(theme.basketX, theme.basketY);
      ctx.scale(bounceScale, 2 - bounceScale);
      drawAsset(
        ctx,
        assets['basket'],
        -basketW / 2,
        -basketH / 2,
        basketW,
        basketH,
        (c) => {
          c.fillStyle = '#D49A6A';
          c.fillRect(-basketW / 2, -basketH / 2, basketW, basketH);
        },
      );
      ctx.restore();
    }

    // 5. Flying Picked Items Arcing to Basket
    for (const fi of sim.flyingItems) {
      const t = clamp(fi.t, 0, 1);
      const x = fi.startX + (fi.endX - fi.startX) * t;
      const linearY = fi.startY + (fi.endY - fi.startY) * t;
      const arcLift = Math.sin(t * Math.PI) * 180;
      const y = linearY - arcLift;
      const scale = 1.0 - 0.38 * t;
      const drawH = fi.item.targetSize * scale;
      const drawW = drawH * (fi.item.origWidth / fi.item.origHeight);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * Math.PI * 0.4);
      drawAsset(
        ctx,
        assets[fi.item.assetKey],
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH,
        (c) => {
          c.fillStyle = '#FFD166';
          c.beginPath();
          c.arc(0, 0, 20, 0, Math.PI * 2);
          c.fill();
        },
      );
      ctx.restore();
    }

    // 6. Helper Character (Squirrel or Bee)
    {
      const h = sim.helper;
      const isFruits = activeThemeId === 'fruits';
      const baseH = isFruits ? 128 : 108;
      const aspect = isFruits
        ? getConfig('assetSquirrelAspectRatio')
        : getConfig('assetBeeAspectRatio');
      const baseW = baseH * aspect;

      const idleBreath =
        h.phase === 'idle' ? Math.sin(sim.elapsedTime * 3.5) * 0.04 : 0;
      const beeHoverY =
        !isFruits && h.phase === 'idle'
          ? Math.sin(sim.elapsedTime * 3.8) * 10
          : 0;
      const squirrelHopY =
        isFruits && h.phase !== 'idle'
          ? -Math.abs(Math.sin(h.progress * Math.PI * 4)) * 18
          : 0;
      const shakeRot =
        h.headShakeTimer > 0 ? Math.sin(h.headShakeTimer * 36) * 0.22 : 0;

      const drawX = h.x;
      const drawY = h.y + beeHoverY + squirrelHopY;

      // Ground shadow
      ctx.save();
      ctx.fillStyle = 'rgba(61, 44, 46, 0.16)';
      ctx.beginPath();
      ctx.ellipse(
        drawX,
        h.y + baseH * 0.46,
        Math.max(0, baseW * 0.36),
        10,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(drawX, drawY);
      if (!h.facingRight) {
        ctx.scale(-1, 1);
      }
      ctx.rotate(h.tilt + shakeRot);
      ctx.scale(1 - idleBreath * 0.5, 1 + idleBreath);
      drawAsset(
        ctx,
        assets[theme.helperAssetKey],
        -baseW / 2,
        -baseH / 2,
        baseW,
        baseH,
        (c) => {
          c.fillStyle = isFruits ? '#E07A5F' : '#FFD166';
          c.beginPath();
          c.arc(0, 0, baseW * 0.4, 0, Math.PI * 2);
          c.fill();
        },
      );
      ctx.restore();
    }

    // 7. Particles (Sparkles, Stars, Rings)
    for (const p of sim.particles) {
      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        const radius = Math.max(0, p.size + (p.life / p.maxLife) * 65);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'star' && assets['star']) {
        const starSize = p.size * 2 * (0.6 + 0.4 * alpha);
        const starW = starSize * getConfig('assetStarAspectRatio');
        drawAsset(
          ctx,
          assets['star'],
          p.x - starW / 2,
          p.y - starSize / 2,
          starW,
          starSize,
          (c) => {
            c.fillStyle = p.color;
            c.beginPath();
            c.arc(p.x, p.y, Math.max(0, p.size * 0.5), 0, Math.PI * 2);
            c.fill();
          },
        );
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0, p.size * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  // --- Main Animation Loop ---
  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (isHowToPlayOpen) {
            setIsHowToPlayOpen(false);
          } else if (currentStatus === 'PLAYING') {
            setIsGameMenuOpen((open) => !open);
          } else if (currentStatus === 'PAUSED') {
            setGameState((prev) => ({...prev, status: 'PLAYING'}));
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [exitChat, isHowToPlayOpen]);

  // Unlock audio + speech on every user tap (mobile browsers suspend audio).
  useEffect(() => {
    const unlock = () => unlockAudioAndSpeech();
    window.addEventListener('pointerdown', unlock, {passive: true, capture: true});
    window.addEventListener('touchend', unlock, {passive: true, capture: true});
    window.addEventListener('click', unlock, {passive: true, capture: true});
    return () => {
      window.removeEventListener('pointerdown', unlock, {capture: true} as EventListenerOptions);
      window.removeEventListener('touchend', unlock, {capture: true} as EventListenerOptions);
      window.removeEventListener('click', unlock, {capture: true} as EventListenerOptions);
    };
  }, []);

  const [, setOrientTick] = useState(0);
  useEffect(() => {
    const onOrient = () => setOrientTick((t) => t + 1);
    window.addEventListener('lp-orient-changed', onOrient);
    return () => window.removeEventListener('lp-orient-changed', onOrient);
  }, []);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;

  const activeTheme =
    gameState.status === 'START'
      ? THEME_CONFIG[selectedTheme]
      : THEME_CONFIG[simRef.current.themeId];

  const isUrgentRound = hudRoundSecondsLeft <= 3;

  // Dynamic font style
  const fontStyle = useMemo(
    () => ({fontFamily: getConfig('fontFamily')}),
    [],
  );

  return (
    <div
      style={fontStyle}
      className="absolute inset-0 w-full h-full overflow-hidden touch-none flex flex-col bg-[#FFF8EC] text-[#3D2C2E] select-none">
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#FFF8EC] text-[#3D2C2E]">
          <div className="w-16 h-16 rounded-full border-4 border-[#FFD166] border-t-[#FF8A5B] animate-spin mb-4" />
          <div className="text-xl font-bold">Loading Little Picker...</div>
        </div>
      )}

      <BackgroundMusic
        url={BGM_URL}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* TOP DEDICATED HUD BAR (Only visible during gameplay, completely outside canvas) */}
      {gameState.status !== 'START' && (
        <header
          className="w-full shrink-0 flex flex-nowrap items-center justify-between gap-1 bg-[#FFFDF8] border-b-2 border-[#F3DFC1] shadow-sm z-10 px-2 py-1.5">
          {/* Left HUD Info Cluster */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 3-Minute Session Timer */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold ${
                hudSessionTime <= 15
                  ? 'bg-[#FFE5D9] border-[#FF8A5B] text-[#B5441C]'
                  : 'bg-[#E9F7EF] border-[#95D5B2] text-[#2D6A4F]'
              }`}>
              <Clock size={14} />
              <span>{formatTime(hudSessionTime)}</span>
            </div>

            {/* Star Basket Counter */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF4D6] border border-[#FFD166] text-xs font-bold text-[#7A4E00]">
              <img
                src="assets/images/basket.png"
                alt=""
                className="w-5 h-5 object-contain"
              />
              <img
                src="assets/images/star.png"
                alt=""
                className="w-4 h-4 object-contain"
              />
              <span>{gameState.score}</span>
            </div>

            {/* Best Score Badge */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3EFFE] border border-[#D4C5F9] text-xs font-bold text-[#5A3E99]">
              <Trophy size={13} />
              <span>Best: {bestScores[simRef.current.themeId]}</span>
            </div>
          </div>

          {/* Back to portrait (only while CSS forced-landscape is active) */}
          <button
            type="button"
            onClick={() => {
              unlockAudioAndSpeech();
              exitLandscape();
            }}
            aria-label="Xoay dọc"
            className="lp-portrait-btn min-h-[40px] px-3 py-1 rounded-2xl bg-[#6C8EBF] active:scale-95 text-white font-bold text-xs items-center justify-center gap-1 shadow-md touch-none pointer-events-auto">
            <RotateCw size={16} />
            <span>Xoay dọc</span>
          </button>
          {/* Top-Right Exclusive Game Menu Button */}
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsGameMenuOpen(true);
            }}
            aria-label="Open Game Menu"
            className="min-w-[48px] min-h-[48px] px-3 py-1.5 rounded-2xl bg-[#FF8A5B] hover:bg-[#FF733D] active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-transform touch-none pointer-events-auto">
            <Menu size={18} />
            <span>Menu</span>
          </button>
        </header>
      )}

      {/* MAIN DUAL-PANEL WORKSPACE (Panel 1 Flashcard + Panel 2 Play Area Canvas) */}
      <main
        className="lp-main flex-1 w-full min-h-0 flex flex-col landscape:flex-row md:flex-row gap-2 p-2">
        {/* PANEL 1: FLASHCARD PANEL */}
        {gameState.status !== 'START' && (
          <section
            aria-label="Word Flashcard"
            className="lp-flash shrink-0 w-full landscape:w-[235px] md:w-[270px] lg:w-[300px] bg-[#FFFDF8] border-4 border-[#F6D59B] rounded-3xl shadow-md p-2.5 md:p-4 flex flex-row landscape:flex-col md:flex-col items-center justify-between gap-2.5">
            {/* Theme pill (hidden on tiny portrait heights to save room) */}
            <div
              className="lp-flash-pill hidden landscape:inline-flex md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
              style={{
                backgroundColor: activeTheme.badgeBg,
                color: '#5B3E2B',
              }}>
              <span>{activeTheme.titleEn}</span>
            </div>

            {/* Target Item Illustration */}
            <div className="lp-flash-img w-16 h-16 sm:w-20 sm:h-20 landscape:w-28 landscape:h-28 md:w-36 md:h-36 rounded-2xl bg-[#FFF6E5] border-2 border-[#FCE4B8] flex items-center justify-center p-2 shrink-0">
              <img
                src={currentTargetItem.imagePath}
                alt={currentTargetItem.word}
                className="w-full h-full object-contain drop-shadow-sm"
              />
            </div>

            {/* Word & Speaker Control */}
            <div className="lp-flash-text flex-1 landscape:flex-none md:flex-none flex flex-col items-center justify-center gap-2 min-w-0 w-full">
              <div className="text-xl sm:text-2xl md:text-3xl font-bold text-[#3D2C2E] text-center leading-tight break-words">
                {currentTargetItem.word}
              </div>

              {/* Round Countdown Bar */}
              <div className="w-full max-w-[200px] flex flex-col gap-1">
                <div className="w-full h-3 rounded-full bg-[#F2E6D0] overflow-hidden border border-[#E5D3B3]">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${clamp(hudRoundRatio * 100, 0, 100)}%`,
                      backgroundColor: isUrgentRound ? '#FF8A5B' : '#56C596',
                    }}
                  />
                </div>
                <div className="text-[11px] font-bold text-center text-[#7A635A]">
                  {hudRoundSecondsLeft}s
                </div>
              </div>
            </div>

            {/* Big Kid-Friendly Speaker Repeat Button (>=60px touch target) */}
            <button
              type="button"
              onClick={handleRepeatAudio}
              aria-label={`Hear ${currentTargetItem.word}`}
              className="lp-flash-listen min-w-[60px] min-h-[60px] px-4 py-2 rounded-2xl bg-[#56C596] hover:bg-[#44B384] active:scale-95 text-white font-bold text-sm md:text-base flex items-center justify-center gap-2 shadow-md transition-transform touch-none shrink-0">
              <Volume2 size={24} />
              <span className="hidden sm:inline">Listen</span>
            </button>
            {/* Landscape: Say Word + Hint live in the flashcard panel so they never
                cover playable items (e.g. strawberry) on the play canvas. */}
            {isMobile && gameState.status === 'PLAYING' && (
              <div className="lp-flash-controls w-full items-center justify-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRepeatAudio}
                  aria-label="Say Word"
                  className="touch-none min-h-[44px] px-2.5 rounded-2xl bg-[#56C596] active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-md border-2 border-white">
                  <Volume2 size={16} />
                  <span>Say Word</span>
                </button>
                <button
                  type="button"
                  onClick={handleHintButton}
                  aria-label="Show Hint"
                  className="touch-none min-h-[44px] px-2.5 rounded-2xl bg-[#FFD166] active:scale-95 text-[#3D2C2E] font-bold text-xs flex items-center justify-center gap-1 shadow-md border-2 border-white">
                  <Sparkles size={16} />
                  <span>Hint</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* PANEL 2: PLAY AREA CANVAS CONTAINER */}
        <section
          aria-label="Play Area"
          style={{containerType: 'size'}}
          className="lp-play flex-1 w-full min-h-0 min-w-0 relative flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            style={{
              aspectRatio: `${canvasWidth} / ${canvasHeight}`,
              width: playFit
                ? `${playFit.w}px`
                : `min(100%, calc(100cqh * ${canvasWidth} / ${canvasHeight}))`,
              height: playFit ? `${playFit.h}px` : undefined,
            }}
            className="h-auto max-w-full max-h-full rounded-3xl shadow-xl border-4 border-white cursor-pointer touch-none"
          />

          {/* Non-obstructing Bilingual Feedback Toast at Top-Center of Panel 2 */}
          {gameState.status === 'PLAYING' && feedbackToast && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-10 px-4 py-1.5 rounded-full shadow-md border-2 bg-white/95 flex items-center gap-2 whitespace-nowrap animate-bounce">
              <span
                className={`text-xs md:text-sm font-bold ${
                  feedbackToast.tone === 'positive'
                    ? 'text-[#2D6A4F]'
                    : 'text-[#B5441C]'
                }`}>
                {feedbackToast.textVi}
              </span>
              <span className="text-xs text-[#8C7A70]">•</span>
              <span className="text-xs md:text-sm font-bold text-[#3D2C2E]">
                {feedbackToast.textEn}
              </span>
            </div>
          )}

          <div className="lp-rotate-btn absolute left-0 right-0 bottom-16 z-20 items-center justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => {
                unlockAudioAndSpeech();
                void requestLandscape();
              }}
              aria-label="Xoay ngang"
              className="pointer-events-auto touch-none min-h-[64px] px-7 py-3 rounded-full bg-[#FF8A5B] active:scale-95 text-white font-extrabold text-xl flex items-center justify-center gap-3 shadow-xl border-4 border-white">
              <RotateCw size={28} />
              <span>📱↻ Xoay ngang</span>
            </button>
          </div>

          {/* Persistent Mobile Controls for Touch Devices (pointer-events-none wrapper) */}
          {isMobile && gameState.status === 'PLAYING' && (
            <div className="lp-mobile-controls pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-start gap-3 z-10">
              <button
                type="button"
                onClick={handleRepeatAudio}
                aria-label="Say Word"
                className="pointer-events-auto touch-none min-w-[48px] h-12 px-3 rounded-2xl bg-[#56C596]/95 hover:bg-[#44B384] active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg border-2 border-white">
                <Volume2 size={18} />
                <span>Say Word</span>
              </button>
              <button
                type="button"
                onClick={handleHintButton}
                aria-label="Show Hint"
                className="pointer-events-auto touch-none min-w-[48px] h-12 px-3 rounded-2xl bg-[#FFD166]/95 hover:bg-[#F5C044] active:scale-95 text-[#3D2C2E] font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg border-2 border-white">
                <Sparkles size={18} />
                <span>Hint</span>
              </button>
            </div>
          )}
        </section>
      </main>

      {/* START SCREEN */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-lg bg-[#FFFDF8] border-4 border-[#F4C07A] rounded-3xl p-5 md:p-7 shadow-2xl flex flex-col items-center gap-4 text-[#3D2C2E]">
            {/* Title Banner */}
            <div className="flex flex-col items-center text-center gap-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF0D6] border border-[#F6D59B] text-xs font-bold text-[#9C5B15]">
                <Sparkles size={14} />
                <span>Bé Học Từ Vựng Tiếng Anh</span>
              </div>
              <h1 className="text-3xl md:text-5xl font-bold text-[#FF7A45] tracking-tight drop-shadow-sm">
                Little Picker
              </h1>
              <p className="text-sm md:text-base font-semibold text-[#6E5A53]">
                Learn English words picking nature!
              </p>
            </div>

            {/* Theme Selection Cards */}
            <div className="w-full grid grid-cols-2 gap-3">
              {(['fruits', 'flowers'] as ThemeId[]).map((tId) => {
                const cfg = THEME_CONFIG[tId];
                const isSelected = selectedTheme === tId;
                return (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      setSelectedTheme(tId);
                    }}
                    className={`min-h-[120px] p-3 rounded-2xl border-4 flex flex-col items-center justify-center gap-1.5 transition-all touch-none ${
                      isSelected
                        ? 'bg-[#FFF3DC] border-[#FF8A5B] shadow-md scale-[1.02]'
                        : 'bg-[#FFFBF2] border-[#EADBC3] hover:border-[#F4C07A]'
                    }`}>
                    <div className="flex items-center justify-center gap-1 h-14">
                      <img
                        src={
                          tId === 'fruits'
                            ? 'assets/images/squirrel.png'
                            : 'assets/images/bee.png'
                        }
                        alt={cfg.helperName}
                        className="h-14 w-auto object-contain"
                      />
                      <img
                        src={
                          tId === 'fruits'
                            ? 'assets/images/fruit_apple.png'
                            : 'assets/images/flower_sunflower.png'
                        }
                        alt=""
                        className="h-11 w-auto object-contain"
                      />
                    </div>
                    <div className="text-base md:text-lg font-bold text-[#3D2C2E]">
                      {cfg.titleEn}
                    </div>
                    <div className="text-xs font-semibold text-[#7A635A]">
                      {cfg.titleVi}
                    </div>
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#EBD8B7] text-[11px] font-bold text-[#9C5B15]">
                      <Trophy size={11} />
                      <span>Best: {bestScores[tId]}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Parent Controls: Round Duration & Gentle Music Toggle */}
            <div className="w-full bg-[#FFF7E8] border-2 border-[#F2DFBE] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#6E5A53]">
                  Round Timer:
                </span>
                <div className="flex items-center gap-1.5">
                  {ROUND_DURATION_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setRoundDurationSec(sec);
                      }}
                      className={`min-w-[48px] min-h-[48px] px-2.5 rounded-xl font-bold text-xs transition-colors ${
                        roundDurationSec === sec
                          ? 'bg-[#56C596] text-white shadow-sm'
                          : 'bg-white border border-[#E5D3B3] text-[#3D2C2E] hover:bg-[#FFF0D6]'
                      }`}>
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMusicMuted((m) => !m);
                }}
                aria-label="Toggle Background Music"
                className="min-w-[48px] min-h-[48px] px-3 rounded-xl bg-white border border-[#E5D3B3] hover:bg-[#FFF0D6] font-bold text-xs flex items-center gap-1.5 text-[#3D2C2E]">
                <Music size={15} />
                <span>{isMusicMuted ? 'Music Off' : 'Music On'}</span>
              </button>
            </div>

            {/* Primary Play Button & How to Play */}
            <div className="w-full flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="flex-1 min-h-[60px] bg-[#FF8A5B] hover:bg-[#FF733D] active:scale-95 text-white px-6 py-3 rounded-2xl font-bold text-xl shadow-lg transition-all flex items-center justify-center gap-2.5 touch-none">
                <Play size={24} />
                <span>PLAY</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[60px] min-w-[48px] bg-[#E9F7EF] hover:bg-[#D5F0E0] text-[#2D6A4F] border-2 border-[#95D5B2] px-4 py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 transition-colors touch-none">
                <HelpCircle size={20} />
                <span>How to Play</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME MENU (PAUSE OVERLAY) */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md bg-[#FFFDF8] border-4 border-[#F4C07A] rounded-3xl p-6 shadow-2xl flex flex-col items-center gap-3.5 text-[#3D2C2E]">
            <h2 className="text-3xl md:text-4xl font-bold text-[#FF7A45] text-center">
              Game Menu
            </h2>

            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[52px] bg-[#56C596] hover:bg-[#44B384] text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 shadow-md transition-colors">
              <Play size={20} />
              <span>Resume</span>
            </button>

            {/* Independent Music & SFX Toggles */}
            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMusicMuted((m) => !m);
                }}
                className="min-h-[52px] bg-[#FFF4D6] hover:bg-[#FFE9B0] border-2 border-[#FFD166] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 text-[#5B3E2B]">
                <Music size={18} />
                <span>Music: {isMusicMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMuted = gameAudio.toggleMute();
                  setIsSfxMuted(nextMuted);
                  if (!nextMuted) gameAudio.playCrispClick();
                }}
                className="min-h-[52px] bg-[#FFF4D6] hover:bg-[#FFE9B0] border-2 border-[#FFD166] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 text-[#5B3E2B]">
                {isSfxMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                <span>SFX: {isSfxMuted ? 'Off' : 'On'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
                startRun(
                  gameStateRef.current.level,
                  levelStartScoreRef.current,
                );
              }}
              className="w-full min-h-[52px] bg-[#FFF0E5] hover:bg-[#FFE1CC] border-2 border-[#FFB899] text-[#9C4221] rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-colors">
              <RotateCw size={18} />
              <span>Try Level Again</span>
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(true);
              }}
              className="w-full min-h-[52px] bg-[#E9F7EF] hover:bg-[#D5F0E0] border-2 border-[#95D5B2] text-[#2D6A4F] rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-colors">
              <HelpCircle size={18} />
              <span>How to Play</span>
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                quitToStart();
              }}
              className="w-full min-h-[52px] bg-[#F5EFE6] hover:bg-[#EAE0D0] border-2 border-[#D8C9B4] text-[#5C4B43] rounded-2xl font-bold text-base flex items-center justify-center gap-2 transition-colors">
              <Home size={18} />
              <span>Quit to Menu</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY OVERLAY (Stacks cleanly above Game Menu or Start Screen) */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60}>
          <div className="w-full max-w-md bg-[#FFFDF8] border-4 border-[#7BD3A8] rounded-3xl p-6 shadow-2xl flex flex-col items-center gap-4 text-[#3D2C2E]">
            <div className="w-full flex items-center justify-between">
              <h2 className="text-2xl md:text-3xl font-bold text-[#2D6A4F]">
                How to Play
              </h2>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(false);
                }}
                aria-label="Close How to Play"
                className="min-w-[48px] min-h-[48px] rounded-2xl bg-[#F5EFE6] hover:bg-[#EAE0D0] flex items-center justify-center text-[#3D2C2E]">
                <X size={20} />
              </button>
            </div>

            <div className="w-full bg-[#F8FBF9] border-2 border-[#CBEBD8] rounded-2xl p-4 flex flex-col gap-3 text-sm md:text-base font-semibold text-[#4A3B36]">
              <p>
                1. Look at the picture and English word on the{' '}
                <span className="text-[#FF7A45] font-bold">Flashcard</span>, and
                listen carefully!
              </p>
              <p>
                2. Tap the matching fruit or flower in the{' '}
                <span className="text-[#2D6A4F] font-bold">Play Area</span> so
                the Squirrel or Bee picks it into the basket.
              </p>
              <p>
                3. Tap the{' '}
                <span className="text-[#2D6A4F] font-bold">Listen</span>{' '}
                speaker button anytime to hear the word again.
              </p>
              <p>
                4. No mistakes are punished! Wrong taps give a warm golden glow
                hint. Collect as many stars as you can in 3 minutes!
              </p>
            </div>

            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
              }}
              className="w-full min-h-[52px] bg-[#56C596] hover:bg-[#44B384] text-white rounded-2xl font-bold text-lg shadow-md transition-colors">
              Back
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* VICTORY / SESSION END SCREEN (Star Jar + Bilingual Praise + Tappable Learned Words) */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={50}>
          <div className="w-full max-w-xl bg-[#FFFDF8] border-4 border-[#FFD166] rounded-3xl p-5 md:p-6 shadow-2xl flex flex-col items-center gap-4 text-[#3D2C2E]">
            <h2 className="text-3xl md:text-4xl font-bold text-[#FF7A45] text-center">
              Great Job!
            </h2>

            {/* Glass Star Jar with Cascading Stars */}
            <div className="relative w-36 h-44 flex items-center justify-center">
              <img
                src="assets/images/star_jar.png"
                alt="Star Jar"
                className="w-full h-full object-contain relative z-10 pointer-events-none"
              />
              <div className="absolute inset-x-7 bottom-4 top-12 z-20 flex flex-wrap-reverse items-start justify-center content-start gap-0.5 overflow-hidden pointer-events-none">
                {Array.from({length: jarStarsLit}).map((_, idx) => (
                  <img
                    key={idx}
                    src="assets/images/star.png"
                    alt=""
                    className="w-6 h-6 object-contain drop-shadow-sm animate-bounce"
                    style={{animationDuration: '1.6s'}}
                  />
                ))}
              </div>
            </div>

            {/* Bilingual Encouragement */}
            <div className="w-full bg-[#FFF7E8] border-2 border-[#F6D59B] rounded-2xl p-3 text-center flex flex-col gap-1">
              <div className="text-lg md:text-xl font-bold text-[#2D6A4F]">
                {simRef.current.themeId === 'fruits'
                  ? `Giỏi quá! Con đã hái được ${gameState.score} quả!`
                  : `Tuyệt vời! Bé đã thu thập ${gameState.score} bông hoa!`}
              </div>
              <div className="text-sm md:text-base font-bold text-[#3D2C2E]">
                {simRef.current.themeId === 'fruits'
                  ? `Great job! You picked ${gameState.score} fruits!`
                  : `Awesome! You collected ${gameState.score} flowers!`}
              </div>
              <div className="text-xs md:text-sm font-semibold text-[#7A635A]">
                Con làm tốt lắm, mai mình chơi tiếp nhé! • Best:{' '}
                {bestScores[simRef.current.themeId]} stars
              </div>
            </div>

            {/* Tappable Learned Words Grid */}
            {learnedItemsSnapshot.length > 0 && (
              <div className="w-full flex flex-col gap-2">
                <div className="text-xs font-bold text-[#7A635A] text-center">
                  Tap any word to hear it again:
                </div>
                <div className="w-full grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto p-1">
                  {learnedItemsSnapshot.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        speakWord(item.word, getConfig('speechRate'));
                      }}
                      className="min-h-[60px] p-2 rounded-2xl bg-[#FFFBF2] hover:bg-[#FFF0D6] border-2 border-[#EADBC3] active:scale-95 flex flex-col items-center justify-center gap-1 transition-transform">
                      <img
                        src={item.imagePath}
                        alt={item.word}
                        className="w-9 h-9 object-contain"
                      />
                      <span className="text-[11px] font-bold text-[#3D2C2E] leading-tight text-center">
                        {item.word}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* End Screen Actions */}
            <div className="w-full flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={resetGame}
                className="flex-1 min-h-[56px] bg-[#56C596] hover:bg-[#44B384] text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 shadow-md transition-colors">
                <RotateCw size={20} />
                <span>PLAY AGAIN</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  quitToStart();
                }}
                className="flex-1 min-h-[56px] bg-[#FFF0E5] hover:bg-[#FFE1CC] border-2 border-[#FFB899] text-[#9C4221] rounded-2xl font-bold text-lg flex items-center justify-center gap-2 transition-colors">
                <Home size={20} />
                <span>CHANGE THEME</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
