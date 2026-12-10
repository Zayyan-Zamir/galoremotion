export type AspectRatio = "9:16" | "16:9" | "1:1" | "3:4";

export type MotionPreset =
  | "kinetic_type"
  | "flowchart"
  | "stat_counter"
  | "split_compare"
  | "photo_showcase"
  | "checklist"
  | "quote_callout";

export type PatternType =
  | "paper_grain"
  | "dot_grid"
  | "blueprint_grid"
  | "retro_horizon"
  | "hud_scan"
  | "clean_minimal"
  | "brutalist_grid"
  | "glass_aurora"
  | "chalkboard_dust"
  | "comic_halftone"
  | "editorial_lines"
  | "washi_sobekan"
  | "watercolor_wash"
  | "pixel_arcade"
  | "cel_speedlines"
  | "ukiyoe_scroll"
  | "wayang_siluet"
  | "vintage_film"
  | "crayon_pastel"
  | "paper_lightbox"
  | "notebook_sketch"
  | "docu_noir";

export type StrokeStyle =
  | "hand_drawn"
  | "cutout_shadow"
  | "technical_line"
  | "ui_card"
  | "neon_glow"
  | "continuous_line"
  | "brutalist_hard"
  | "glass_frost"
  | "chalk_sketch"
  | "ripped_paper"
  | "pixel_box"
  | "woodblock_frame";

export type SfxName =
  | "whoosh"
  | "pop"
  | "pageflip"
  | "sparkle"
  | "tick"
  | "click"
  | "tada"
  | "ding"
  | "thud"
  | "kucing";

export interface SfxCue {
  name: SfxName;
  atSec: number;
  volume?: number;
  pitch?: number;
}

export type SceneMood = "auto" | "paper" | "dusk" | "night";

export type Illustration2dId =
  | "auto"
  | "none"
  | "cat_box"
  | "cozy_bed"
  | "note_question"
  | "stress_corner"
  | "shield_wall"
  | "heat_warm"
  | "laptop_tabs"
  | "clock_timer"
  | "coffee_steam"
  | "food_promo"
  | "chart_growth"
  | "lightbulb_idea"
  | "brain_focus"
  | "phone_viral"
  | "money_save"
  | "rocket_boost"
  | "science_flask"
  | "megaphone_cta"
  | "heart_care"
  | "book_story";

export interface MoodBgSpec {
  paper?: { top: string; bottom: string };
  dusk?: { top: string; bottom: string };
  night?: { top: string; bottom: string };
}

export interface VisualStyle {
  id: string;
  name: string;
  tagline: string;
  bgColor: string;
  surfaceColor: string;
  inkColor: string;
  mutedColor: string;
  accentColor: string;
  secondaryColor: string;
  pattern: PatternType;
  strokeStyle: StrokeStyle;
  isDark: boolean;
  isCustom?: boolean;
  bgSpec?: MoodBgSpec;
}

export interface VideoIdea {
  id: string;
  title: string;
  hook: string;
  angle: string;
  emotion: string;
  outline: string;
}

export interface SceneItem {
  id: string;
  headline: string;
  narasi: string;
  visualCue: string;
  motionPreset: MotionPreset;
  statValue: string;
  statLabel: string;
  bullets: string[];
  photoIndex: number;
  durationSec: number;
  audioDataUrl?: string;
  audioSource?: "ai" | "mic" | "upload";
  illustration2d?: Illustration2dId;
  sceneMood?: SceneMood;
  sfxCues?: SfxCue[];
  customCode?: string;
  customCodeRatio?: AspectRatio;
}

export interface ProjectPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

export type SubtitleStyle =
  | "handwritten"
  | "stiker_kertas"
  | "boxed"
  | "karaoke_pop"
  | "neon_pill"
  | "yellow_cinema"
  | "outline_bold"
  | "glass_blur"
  | "typewriter"
  | "minimal"
  | "off";

export type MusicMood = "none" | "lofi" | "upbeat" | "ambient";
export type VoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";
export type TtsEngineMode = "auto" | "chatterbox" | "edge";
export type ChatterboxPresetId = "default" | "ekspresif" | "santai" | "tegas";
export type ExportResolution = "720p" | "1080p";

export interface MotionProject {
  id: string;
  title: string;
  topic: string;
  goal: string;
  durationPreset: string;
  closingNote: string;
  aspectRatio: AspectRatio;
  sceneCount: number;
  ideas: VideoIdea[];
  selectedIdeaId: string | null;
  scenes: SceneItem[];
  styleId: string;
  customStyles: VisualStyle[];
  brandName: string;
  brandAccentOverride: string;
  subtitleStyle: SubtitleStyle;
  voiceName: VoiceName;
  speakingStyle: string;
  ttsEngine?: TtsEngineMode;
  chatterboxPreset?: ChatterboxPresetId;
  voiceSampleDataUrl?: string;
  voiceSampleName?: string;
  musicMood: MusicMood;
  sfxEnabled?: boolean;
  sfxVolume?: number;
  illustration2dEnabled?: boolean;
  photos: ProjectPhoto[];
  updatedAt: number;
}
