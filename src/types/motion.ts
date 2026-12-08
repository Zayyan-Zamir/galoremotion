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
  | "editorial_lines";

export type StrokeStyle =
  | "hand_drawn"
  | "cutout_shadow"
  | "technical_line"
  | "ui_card"
  | "neon_glow"
  | "continuous_line"
  | "brutalist_hard"
  | "glass_frost"
  | "chalk_sketch";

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
}

export interface ProjectPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

export type SubtitleStyle =
  | "handwritten"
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
  musicMood: MusicMood;
  photos: ProjectPhoto[];
  updatedAt: number;
}
