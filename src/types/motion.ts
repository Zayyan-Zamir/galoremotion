export type AspectRatio = "9:16" | "16:9" | "1:1" | "3:4";

export type MotionPreset =
  | "kinetic_type"
  | "kinetic_slam"
  | "flowchart"
  | "stat_counter"
  | "split_compare"
  | "photo_showcase"
  | "checklist"
  | "quote_callout"
  | "chat_bubble";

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
  | "docu_noir"
  | "modern_3d_soft"
  | "popart_sunburst"
  | "neon_tubes"
  | "pixel_dither_lab"
  | "mixed_media_collage"
  | "isometric_edu_3d"
  | "blocky_story_3d"
  | "whiteboard_marker"
  | "terminal_crt"
  | "red_string_board"
  | "chat_bubble_pov"
  | "risograph_indie"
  | "classified_archive"
  | "lowpoly_origami";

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

export type KnownSfxName =
  | "pop"
  | "tick"
  | "click"
  | "tap"
  | "thud"
  | "boing"
  | "swish"
  | "whoosh"
  | "boom"
  | "rise"
  | "ding"
  | "sparkle"
  | "coin"
  | "cash"
  | "type"
  | "shutter"
  | "heart"
  | "tock"
  | "rocket"
  | "notify"
  | "drop"
  | "paper"
  | "chalk"
  | "beep"
  | "blip"
  | "laser"
  | "step"
  | "pageflip"
  | "bubble"
  | "snap"
  | "clap"
  | "impact"
  | "kick"
  | "braam"
  | "swipe"
  | "whip"
  | "glitch"
  | "stamp"
  | "slide"
  | "scratch"
  | "buzzer"
  | "correct"
  | "tada"
  | "magic"
  | "hujan"
  | "hujan_deras"
  | "angin"
  | "petir"
  | "pintu"
  | "ketuk"
  | "langkah"
  | "jantung"
  | "alarm"
  | "ketik"
  | "koin"
  | "kaca_pecah"
  | "bel"
  | "kertas"
  | "ledakan"
  | "kucing"
  | "vine_boom"
  | "bruh"
  | "bonk"
  | "record_scratch"
  | "dramatic_sting"
  | "sad_trombone"
  | "rimshot"
  | "airhorn"
  | "slap"
  | "pan_hit"
  | "slip_whistle"
  | "gasp"
  | "sus_sting"
  | "anime_wow"
  | "door_slam"
  | "wa_notif"
  | "phone_vibrate"
  | "drumroll"
  | "awkward_cough"
  | "crowd_gasp"
  | "fail_horn"
  | "level_up"
  | "beep_censor"
  | "sip_slurp"
  | "kentut"
  | "jangkrik"
  | "tawa"
  | "klakson"
  | "rem"
  | "telepon"
  | "bel_sepeda"
  | "rantai"
  | "bel_sekolah"
  | "mesin_motor";

export type SfxName = KnownSfxName | (string & {});

export interface SfxCue {
  name: SfxName;
  atSec: number;
  volume?: number;
  pitch?: number;
}

export interface SceneWordTiming {
  text: string;
  at: number;
  end: number;
  key?: boolean;
}

export type SceneMood = "auto" | "paper" | "dusk" | "night";

export type CameraMotion =
  | "auto"
  | "push"
  | "pull"
  | "pan-left"
  | "pan-right"
  | "tilt-up"
  | "tilt-down"
  | "roll"
  | "orbit"
  | "crash"
  | "handheld"
  | "shake";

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

export interface ArtDirectorSpec {
  name: string;
  description: string;
  palette: string[];
  isDark?: boolean;
}

export interface VideoIdea {
  id: string;
  title: string;
  hook: string;
  angle: string;
  emotion: string;
  outline: string;
  visualStyle?: string;
}

export interface VideoSeoMetadata {
  title: string;
  description: string;
  short: string;
  tags: string[];
  hashtags: string[];
}

export interface SceneItem {
  id: string;
  headline: string;
  narasi: string;
  visualCue: string;
  visualAction?: string;
  emphasis?: string;
  camera?: CameraMotion;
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
  wordTimings?: SceneWordTiming[];
  customCode?: string;
  customCodeRatio?: AspectRatio;
  imagePrompt?: string;
  customImageDataUrl?: string;
  videoPrompt?: string;
  customVideoDataUrl?: string;
  customVideoName?: string;
  characterPose?: string;
  speakerName?: string;
  speakerVoice?: VoiceName;
  speakerElevenLabsVoiceId?: string;
}

export interface ProjectPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

export type SubtitleStyle =
  | "ai_default"
  | "handwritten"
  | "stiker_kertas"
  | "boxed"
  | "karaoke_pop"
  | "neon_pill"
  | "yellow_cinema"
  | "outline_bold"
  | "glass_blur"
  | "typewriter"
  | "kapsul_melayang"
  | "kinetic_slam"
  | "minimal"
  | "off";

export type SubtitlePosition =
  | "top_left"
  | "top"
  | "top_right"
  | "center_left"
  | "center"
  | "center_right"
  | "bottom_left"
  | "bottom"
  | "bottom_right";

export type WatermarkPosition = "top_left" | "top_right" | "bottom_left" | "bottom_right";

export type MusicMood = "none" | "lofi" | "upbeat" | "ambient";
export type VoiceName =
  | "Zubenelgenubi"
  | "Kore"
  | "Aoede"
  | "Leda"
  | "Orus"
  | "Puck"
  | "Charon"
  | "Fenrir"
  | "Zephyr";
export type TtsEngineMode = "auto" | "chatterbox" | "edge" | "elevenlabs";
export type ChatterboxPresetId = "default" | "ekspresif" | "santai" | "tegas";
export type ExportResolution = "720p" | "1080p";
export type ProjectContentType = "motion" | "short_movie";
export type MotionQualityTier = "standard" | "high";

export type CharacterArchetype =
  | "cowok_biasa"
  | "cowok_modis"
  | "cowok_berjaket"
  | "cowok_muslim"
  | "cewek_biasa"
  | "cewek_modis"
  | "cewek_berhijab"
  | "cewek_bercadar"
  | "dino_kostum"
  | "stick_kurus"
  | "stick_berisi"
  | "stick_samping";

export interface CharacterPreset {
  id: string;
  name: string;
  description: string;
  archetype: CharacterArchetype;
  primaryColor: string;
  secondaryColor: string;
  skinColor: string;
  hairOrHeadwearColor?: string;
  renderStyle?: "2d" | "3d_blocky";
  isCustom?: boolean;
}

export interface MotionProject {
  id: string;
  contentType?: ProjectContentType;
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
  artDirectorStyle?: ArtDirectorSpec;
  brandName: string;
  brandAccentOverride: string;
  subtitleStyle: SubtitleStyle;
  subtitleScale?: number;
  subtitlePosition?: SubtitlePosition;
  watermarkText?: string;
  watermarkPosition?: WatermarkPosition;
  speakerLabel?: string;
  playbackSpeed?: number;
  seriesTitle?: string;
  episodeNumber?: number;
  characterId?: string;
  customCharacters?: CharacterPreset[];
  characterProfile?: string;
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
  sceneBatchSize?: number;
  motionQuality?: MotionQualityTier;
  photos: ProjectPhoto[];
  seo?: VideoSeoMetadata;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  updatedAt: number;
}
