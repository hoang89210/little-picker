import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Little Picker.
 */
export const CONFIG = {
  // Core game initialization values
  title: {
    value: 'Little Picker',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Thematic Palette & Typography
  backgroundColor: {
    value: '#FFF8EC',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#FF8A5B',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  secondaryColor: {
    value: '#56C596',
    type: 'color',
    label: 'Secondary Color',
    group: 'THEME',
  },
  accentColor: {
    value: '#FFD166',
    type: 'color',
    label: 'Accent Color',
    group: 'THEME',
  },
  textColor: {
    value: '#3D2C2E',
    type: 'color',
    label: 'Text Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Fredoka', 'Nunito', sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio Levels
  defaultMusicVolume: {
    value: 0.16,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.55,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Gameplay & Rules
  sessionDurationSec: {
    value: 180,
    type: 'number',
    label: 'Session Duration (sec)',
    group: 'Rules',
  },
  defaultRoundDurationSec: {
    value: 12,
    type: 'number',
    label: 'Default Round Duration (sec)',
    group: 'Rules',
  },
  speechRate: {
    value: 0.78,
    type: 'number',
    label: 'Speech Rate',
    group: 'Rules',
  },
  helperTravelDurationSec: {
    value: 0.52,
    type: 'number',
    label: 'Helper Travel Duration (sec)',
    group: 'Rules',
  },
  pointsPerCorrectPick: {
    value: 1,
    type: 'number',
    label: 'Stars Per Correct Pick',
    group: 'Rules',
  },
  autoAdvanceDelaySec: {
    value: 1.45,
    type: 'number',
    label: 'Timeout Reveal Delay (sec)',
    group: 'Rules',
  },
  hintPulseSpeed: {
    value: 4.0,
    type: 'number',
    label: 'Hint Halo Pulse Speed',
    group: 'Rules',
  },

  // Sprite slot (unused in static sprite mode, retained for template parity)
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Helper Sprite',
    group: 'Visuals',
  },

  // --- ASSETS (Derived strictly from read_assets_metadata resolutions) ---
  assetOrchardBgAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Orchard Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetOrchardBgWidth: {
    value: 1376,
    type: 'number',
    label: 'Orchard Background Width',
    group: 'ASSETS',
  },
  assetOrchardBgHeight: {
    value: 768,
    type: 'number',
    label: 'Orchard Background Height',
    group: 'ASSETS',
  },
  assetGardenBgAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Garden Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetGardenBgWidth: {
    value: 1376,
    type: 'number',
    label: 'Garden Background Width',
    group: 'ASSETS',
  },
  assetGardenBgHeight: {
    value: 768,
    type: 'number',
    label: 'Garden Background Height',
    group: 'ASSETS',
  },
  assetFruitTreeAspectRatio: {
    value: 676 / 774,
    type: 'number',
    label: 'Fruit Tree Aspect Ratio',
    group: 'ASSETS',
  },
  assetFruitTreeWidth: {
    value: 676,
    type: 'number',
    label: 'Fruit Tree Width',
    group: 'ASSETS',
  },
  assetFruitTreeHeight: {
    value: 774,
    type: 'number',
    label: 'Fruit Tree Height',
    group: 'ASSETS',
  },
  assetSquirrelAspectRatio: {
    value: 650 / 597,
    type: 'number',
    label: 'Squirrel Aspect Ratio',
    group: 'ASSETS',
  },
  assetSquirrelWidth: {
    value: 650,
    type: 'number',
    label: 'Squirrel Width',
    group: 'ASSETS',
  },
  assetSquirrelHeight: {
    value: 597,
    type: 'number',
    label: 'Squirrel Height',
    group: 'ASSETS',
  },
  assetBeeAspectRatio: {
    value: 582 / 540,
    type: 'number',
    label: 'Bee Aspect Ratio',
    group: 'ASSETS',
  },
  assetBeeWidth: {
    value: 582,
    type: 'number',
    label: 'Bee Width',
    group: 'ASSETS',
  },
  assetBeeHeight: {
    value: 540,
    type: 'number',
    label: 'Bee Height',
    group: 'ASSETS',
  },
  assetBasketAspectRatio: {
    value: 712 / 621,
    type: 'number',
    label: 'Basket Aspect Ratio',
    group: 'ASSETS',
  },
  assetBasketWidth: {
    value: 712,
    type: 'number',
    label: 'Basket Width',
    group: 'ASSETS',
  },
  assetBasketHeight: {
    value: 621,
    type: 'number',
    label: 'Basket Height',
    group: 'ASSETS',
  },
  assetStarAspectRatio: {
    value: 569 / 586,
    type: 'number',
    label: 'Star Aspect Ratio',
    group: 'ASSETS',
  },
  assetStarWidth: {
    value: 569,
    type: 'number',
    label: 'Star Width',
    group: 'ASSETS',
  },
  assetStarHeight: {
    value: 586,
    type: 'number',
    label: 'Star Height',
    group: 'ASSETS',
  },
  assetStarJarAspectRatio: {
    value: 494 / 723,
    type: 'number',
    label: 'Star Jar Aspect Ratio',
    group: 'ASSETS',
  },
  assetStarJarWidth: {
    value: 494,
    type: 'number',
    label: 'Star Jar Width',
    group: 'ASSETS',
  },
  assetStarJarHeight: {
    value: 723,
    type: 'number',
    label: 'Star Jar Height',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// ============================================================================
// GAME-SPECIFIC CONSTANTS & VOCABULARY ROSTERS
// ============================================================================

export type ThemeId = 'fruits' | 'flowers';

export interface VocabItemConfig {
  id: string;
  word: string;
  assetKey: string;
  imagePath: string;
  origWidth: number;
  origHeight: number;
  anchorX: number;
  anchorY: number;
  targetSize: number;
  hasLilyPad?: boolean;
}

export const ROUND_DURATION_OPTIONS = [10, 12, 15] as const;

export const BGM_URL = 'assets/audio/bgm_cheerful.mp3';

export const CORE_ASSET_MANIFEST: Record<string, string> = {
  orchard_bg: 'assets/images/orchard_bg.png',
  garden_bg: 'assets/images/garden_bg.png',
  fruit_tree: 'assets/images/fruit_tree.png',
  squirrel: 'assets/images/squirrel.png',
  bee: 'assets/images/bee.png',
  basket: 'assets/images/basket.png',
  star: 'assets/images/star.png',
  star_jar: 'assets/images/star_jar.png',
};

// Tree sits centered at x=688, y=735 bottom, height=700, width=611 (x: 382..994, y: 35..735)
// Fruits placed across the lush canopy & cozy orchard meadow with generous non-overlapping spacing.
export const FRUITS_ROSTER: VocabItemConfig[] = [
  {
    id: 'fruit_apple',
    word: 'Apple',
    assetKey: 'fruit_apple',
    imagePath: 'assets/images/fruit_apple.png',
    origWidth: 598,
    origHeight: 616,
    anchorX: 525,
    anchorY: 165,
    targetSize: 94,
  },
  {
    id: 'fruit_orange',
    word: 'Orange',
    assetKey: 'fruit_orange',
    imagePath: 'assets/images/fruit_orange.png',
    origWidth: 490,
    origHeight: 516,
    anchorX: 690,
    anchorY: 118,
    targetSize: 92,
  },
  {
    id: 'fruit_cherry',
    word: 'Cherry',
    assetKey: 'fruit_cherry',
    imagePath: 'assets/images/fruit_cherry.png',
    origWidth: 622,
    origHeight: 556,
    anchorX: 855,
    anchorY: 168,
    targetSize: 94,
  },
  {
    id: 'fruit_lemon',
    word: 'Lemon',
    assetKey: 'fruit_lemon',
    imagePath: 'assets/images/fruit_lemon.png',
    origWidth: 687,
    origHeight: 474,
    anchorX: 432,
    anchorY: 288,
    targetSize: 96,
  },
  {
    id: 'fruit_mango',
    word: 'Mango',
    assetKey: 'fruit_mango',
    imagePath: 'assets/images/fruit_mango.png',
    origWidth: 492,
    origHeight: 438,
    anchorX: 602,
    anchorY: 270,
    targetSize: 94,
  },
  {
    id: 'fruit_pear',
    word: 'Pear',
    assetKey: 'fruit_pear',
    imagePath: 'assets/images/fruit_pear.png',
    origWidth: 444,
    origHeight: 632,
    anchorX: 778,
    anchorY: 266,
    targetSize: 98,
  },
  {
    id: 'fruit_banana',
    word: 'Banana',
    assetKey: 'fruit_banana',
    imagePath: 'assets/images/fruit_banana.png',
    origWidth: 530,
    origHeight: 494,
    anchorX: 938,
    anchorY: 288,
    targetSize: 96,
  },
  {
    id: 'fruit_dragon_fruit',
    word: 'Dragon Fruit',
    assetKey: 'fruit_dragon_fruit',
    imagePath: 'assets/images/fruit_dragon_fruit.png',
    origWidth: 762,
    origHeight: 485,
    anchorX: 505,
    anchorY: 400,
    targetSize: 102,
  },
  {
    id: 'fruit_grapes',
    word: 'Grapes',
    assetKey: 'fruit_grapes',
    imagePath: 'assets/images/fruit_grapes.png',
    origWidth: 490,
    origHeight: 684,
    anchorX: 878,
    anchorY: 402,
    targetSize: 102,
  },
  {
    id: 'fruit_pineapple',
    word: 'Pineapple',
    assetKey: 'fruit_pineapple',
    imagePath: 'assets/images/fruit_pineapple.png',
    origWidth: 378,
    origHeight: 752,
    anchorX: 225,
    anchorY: 575,
    targetSize: 122,
  },
  {
    id: 'fruit_strawberry',
    word: 'Strawberry',
    assetKey: 'fruit_strawberry',
    imagePath: 'assets/images/fruit_strawberry.png',
    origWidth: 634,
    origHeight: 468,
    anchorX: 390,
    anchorY: 645,
    targetSize: 96,
  },
  {
    id: 'fruit_watermelon',
    word: 'Watermelon',
    assetKey: 'fruit_watermelon',
    imagePath: 'assets/images/fruit_watermelon.png',
    origWidth: 689,
    origHeight: 588,
    anchorX: 1045,
    anchorY: 625,
    targetSize: 112,
  },
];

// 12 Flowers arranged across the sunlit meadow in 3 staggered rows for zero overlap & easy tapping.
export const FLOWERS_ROSTER: VocabItemConfig[] = [
  {
    id: 'flower_sunflower',
    word: 'Sunflower',
    assetKey: 'flower_sunflower',
    imagePath: 'assets/images/flower_sunflower.png',
    origWidth: 452,
    origHeight: 716,
    anchorX: 195,
    anchorY: 365,
    targetSize: 124,
  },
  {
    id: 'flower_hibiscus',
    word: 'Hibiscus',
    assetKey: 'flower_hibiscus',
    imagePath: 'assets/images/flower_hibiscus.png',
    origWidth: 588,
    origHeight: 652,
    anchorX: 435,
    anchorY: 355,
    targetSize: 114,
  },
  {
    id: 'flower_orchid',
    word: 'Orchid',
    assetKey: 'flower_orchid',
    imagePath: 'assets/images/flower_orchid.png',
    origWidth: 536,
    origHeight: 686,
    anchorX: 688,
    anchorY: 348,
    targetSize: 118,
  },
  {
    id: 'flower_peach_blossom',
    word: 'Peach Blossom',
    assetKey: 'flower_peach_blossom',
    imagePath: 'assets/images/flower_peach_blossom.png',
    origWidth: 566,
    origHeight: 538,
    anchorX: 938,
    anchorY: 358,
    targetSize: 112,
  },
  {
    id: 'flower_cherry_blossom',
    word: 'Cherry Blossom',
    assetKey: 'flower_cherry_blossom',
    imagePath: 'assets/images/flower_cherry_blossom.png',
    origWidth: 590,
    origHeight: 546,
    anchorX: 1175,
    anchorY: 368,
    targetSize: 112,
  },
  {
    id: 'flower_rose',
    word: 'Rose',
    assetKey: 'flower_rose',
    imagePath: 'assets/images/flower_rose.png',
    origWidth: 483,
    origHeight: 618,
    anchorX: 295,
    anchorY: 505,
    targetSize: 114,
  },
  {
    id: 'flower_lavender',
    word: 'Lavender',
    assetKey: 'flower_lavender',
    imagePath: 'assets/images/flower_lavender.png',
    origWidth: 346,
    origHeight: 795,
    anchorX: 550,
    anchorY: 495,
    targetSize: 126,
  },
  {
    id: 'flower_tulip',
    word: 'Tulip',
    assetKey: 'flower_tulip',
    imagePath: 'assets/images/flower_tulip.png',
    origWidth: 462,
    origHeight: 780,
    anchorX: 825,
    anchorY: 498,
    targetSize: 124,
  },
  {
    id: 'flower_lily',
    word: 'Lily',
    assetKey: 'flower_lily',
    imagePath: 'assets/images/flower_lily.png',
    origWidth: 556,
    origHeight: 688,
    anchorX: 1082,
    anchorY: 505,
    targetSize: 118,
  },
  {
    id: 'flower_daisy',
    word: 'Daisy',
    assetKey: 'flower_daisy',
    imagePath: 'assets/images/flower_daisy.png',
    origWidth: 455,
    origHeight: 716,
    anchorX: 195,
    anchorY: 642,
    targetSize: 118,
  },
  {
    id: 'flower_marigold',
    word: 'Marigold',
    assetKey: 'flower_marigold',
    imagePath: 'assets/images/flower_marigold.png',
    origWidth: 521,
    origHeight: 669,
    anchorX: 465,
    anchorY: 648,
    targetSize: 114,
  },
  {
    id: 'flower_lotus',
    word: 'Lotus',
    assetKey: 'flower_lotus',
    imagePath: 'assets/images/flower_lotus.png',
    origWidth: 790,
    origHeight: 452,
    anchorX: 935,
    anchorY: 655,
    targetSize: 118,
    hasLilyPad: true,
  },
];

export const FULL_ASSETS_MANIFEST: Record<string, string> = {
  ...CORE_ASSET_MANIFEST,
  ...Object.fromEntries(FRUITS_ROSTER.map((item) => [item.assetKey, item.imagePath])),
  ...Object.fromEntries(FLOWERS_ROSTER.map((item) => [item.assetKey, item.imagePath])),
};

export const THEME_CONFIG: Record<
  ThemeId,
  {
    id: ThemeId;
    titleEn: string;
    titleVi: string;
    helperName: string;
    helperAssetKey: string;
    bgAssetKey: string;
    fallbackBgColor: string;
    storageKey: string;
    roster: VocabItemConfig[];
    helperRestX: number;
    helperRestY: number;
    basketX: number;
    basketY: number;
    accentBg: string;
    accentBorder: string;
    badgeBg: string;
  }
> = {
  fruits: {
    id: 'fruits',
    titleEn: 'Fruits Orchard',
    titleVi: 'Vườn Trái Cây',
    helperName: 'Squirrel',
    helperAssetKey: 'squirrel',
    bgAssetKey: 'orchard_bg',
    fallbackBgColor: '#DCEFE0',
    storageKey: 'little_picker_best_fruits',
    roster: FRUITS_ROSTER,
    helperRestX: 688,
    helperRestY: 662,
    basketX: 1248,
    basketY: 668,
    accentBg: '#FFF0E5',
    accentBorder: '#FF9F68',
    badgeBg: '#FFE3D0',
  },
  flowers: {
    id: 'flowers',
    titleEn: 'Flower Garden',
    titleVi: 'Vườn Hoa Rực Rỡ',
    helperName: 'Bee',
    helperAssetKey: 'bee',
    bgAssetKey: 'garden_bg',
    fallbackBgColor: '#FFF5E1',
    storageKey: 'little_picker_best_flowers',
    roster: FLOWERS_ROSTER,
    helperRestX: 688,
    helperRestY: 635,
    basketX: 1248,
    basketY: 668,
    accentBg: '#FFF6D8',
    accentBorder: '#F7B733',
    badgeBg: '#FFF0B3',
  },
};

export const VIETNAMESE_PRAISE_POOL = [
  'Giỏi quá!',
  'Tuyệt vời!',
  'Xuất sắc!',
  'Hay lắm bé ơi!',
];

export const ENGLISH_PRAISE_POOL = [
  'Great job!',
  'Awesome!',
  'Well done!',
  'You did it!',
];
