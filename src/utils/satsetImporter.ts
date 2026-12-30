import { createBlankProject } from "../data/presets";
import { base64ToBlob, decodeMediaBlobToAudioBuffer, sliceAudioBufferToWavDataUrl } from "../engine/audioEngine";
import { inferIllustration2d, isCustomCodeSafe } from "../engine/illustration2d";
import { extractSfxCuesFromCode } from "../engine/sfxEngine";
import {
  AspectRatio,
  CameraMotion,
  MoodBgSpec,
  MotionProject,
  PatternType,
  SceneItem,
  SceneMood,
  StrokeStyle,
  SubtitleStyle,
  VisualStyle,
} from "../types/motion";

const VALID_PATTERNS: Set<PatternType> = new Set([
  "paper_grain",
  "dot_grid",
  "blueprint_grid",
  "retro_horizon",
  "hud_scan",
  "clean_minimal",
  "brutalist_grid",
  "glass_aurora",
  "chalkboard_dust",
  "comic_halftone",
  "editorial_lines",
  "washi_sobekan",
  "watercolor_wash",
  "pixel_arcade",
  "cel_speedlines",
  "ukiyoe_scroll",
  "wayang_siluet",
  "vintage_film",
  "crayon_pastel",
  "paper_lightbox",
  "notebook_sketch",
  "docu_noir",
  "modern_3d_soft",
  "popart_sunburst",
  "neon_tubes",
  "pixel_dither_lab",
  "mixed_media_collage",
  "isometric_edu_3d",
  "blocky_story_3d",
  "whiteboard_marker",
  "terminal_crt",
  "red_string_board",
  "chat_bubble_pov",
  "risograph_indie",
  "classified_archive",
  "lowpoly_origami",
]);

const VALID_STROKES: Set<StrokeStyle> = new Set([
  "hand_drawn",
  "cutout_shadow",
  "technical_line",
  "ui_card",
  "neon_glow",
  "continuous_line",
  "brutalist_hard",
  "glass_frost",
  "chalk_sketch",
  "ripped_paper",
  "pixel_box",
  "woodblock_frame",
]);

function normalizeHex(val: unknown, fallback: string): string {
  const s = typeof val === "string" ? val.trim() : "";
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function normalizePattern(val: unknown, artHint = ""): PatternType {
  const raw = String(val || "").trim().toLowerCase();
  if (VALID_PATTERNS.has(raw as PatternType)) return raw as PatternType;
  if (raw === "washi" || raw.includes("sobekan") || artHint.includes("sobekan")) {
    return "washi_sobekan";
  }
  if (raw.includes("paper")) return "paper_grain";
  if (raw.includes("grid") || raw.includes("blueprint")) return "blueprint_grid";
  if (raw.includes("dot")) return "dot_grid";
  if (raw.includes("retro")) return "retro_horizon";
  if (raw.includes("tube") || raw.includes("neon line") || artHint.includes("neon line")) return "neon_tubes";
  if (raw.includes("dither") || raw.includes("180x320") || raw.includes("science")) return "pixel_dither_lab";
  if (raw.includes("collage") || raw.includes("kolase") || raw.includes("mixed")) return "mixed_media_collage";
  if (raw.includes("isometric") || raw.includes("isometrik")) return "isometric_edu_3d";
  if (raw.includes("blocky") || raw.includes("voxel") || artHint.includes("blocky")) return "blocky_story_3d";
  if (raw.includes("whiteboard") || raw.includes("spidol") || artHint.includes("whiteboard")) return "whiteboard_marker";
  if (raw.includes("terminal") || raw.includes("crt") || raw.includes("hacker")) return "terminal_crt";
  if (raw.includes("red_string") || raw.includes("investigasi") || raw.includes("detektif")) return "red_string_board";
  if (raw.includes("chat") || raw.includes("pov") || raw.includes("bubble")) return "chat_bubble_pov";
  if (raw.includes("risograph") || raw.includes("riso")) return "risograph_indie";
  if (raw.includes("arsip") || raw.includes("classified") || raw.includes("rahasia")) return "classified_archive";
  if (raw.includes("origami") || raw.includes("lowpoly") || raw.includes("low-poly")) return "lowpoly_origami";
  if (raw.includes("pixel") || raw.includes("16-bit")) return "pixel_arcade";
  if (raw.includes("hud") || raw.includes("neon")) return "hud_scan";
  if (raw.includes("chalk")) return "chalkboard_dust";
  if (raw.includes("comic") || raw.includes("manga")) return "comic_halftone";
  if (raw.includes("editorial") || raw.includes("magazine")) return "editorial_lines";
  if (raw.includes("glass") || raw.includes("aurora")) return "glass_aurora";
  if (raw.includes("brutal")) return "brutalist_grid";
  if (raw.includes("modern") || raw.includes("3d")) return "modern_3d_soft";
  if (raw.includes("popart") || raw.includes("sunburst")) return "popart_sunburst";
  return "washi_sobekan";
}

function normalizeStroke(val: unknown, artHint = ""): StrokeStyle {
  const raw = String(val || "").trim().toLowerCase();
  if (VALID_STROKES.has(raw as StrokeStyle)) return raw as StrokeStyle;
  if (raw.includes("rip") || raw.includes("sobek") || artHint.includes("sobekan")) {
    return "ripped_paper";
  }
  if (raw.includes("hand")) return "hand_drawn";
  if (raw.includes("cutout") || raw.includes("paper")) return "cutout_shadow";
  if (raw.includes("neon")) return "neon_glow";
  if (raw.includes("brutal")) return "brutalist_hard";
  if (raw.includes("glass")) return "glass_frost";
  if (raw.includes("chalk")) return "chalk_sketch";
  return "ripped_paper";
}

function normalizeBgSpec(rawBgSpec: unknown): MoodBgSpec | undefined {
  if (!rawBgSpec || typeof rawBgSpec !== "object") return undefined;
  const spec = rawBgSpec as Record<string, { top?: string; bottom?: string }>;
  const out: MoodBgSpec = {};
  if (spec.paper) {
    out.paper = {
      top: normalizeHex(spec.paper.top, "#f3ebd8"),
      bottom: normalizeHex(spec.paper.bottom, "#ebe0c8"),
    };
  }
  if (spec.dusk) {
    out.dusk = {
      top: normalizeHex(spec.dusk.top, "#f1dfc4"),
      bottom: normalizeHex(spec.dusk.bottom, "#e8cba6"),
    };
  }
  if (spec.night) {
    out.night = {
      top: normalizeHex(spec.night.top, "#26365a"),
      bottom: normalizeHex(spec.night.bottom, "#1a2640"),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeImportedStyle(raw: Record<string, unknown>, fallbackName?: string): VisualStyle {
  const artHint = String(raw.art || raw.look || raw.id || raw.name || "").toLowerCase();
  const bgSpec = normalizeBgSpec(raw.bgSpec);
  const pattern = normalizePattern(
    raw.pattern || (raw.bgSpec as { paper?: { pattern?: string } } | undefined)?.paper?.pattern,
    artHint
  );
  const strokeStyle = normalizeStroke(raw.strokeStyle, artHint);

  const isSobekan = artHint.includes("sobekan") || pattern === "washi_sobekan";
  const rawName = String(raw.name || raw.title || fallbackName || (isSobekan ? "Sobekan Kertas Impor" : "Gaya Kustom Impor")).trim();

  return {
    id: `custom-import-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: rawName.slice(0, 40),
    tagline: String(
      raw.tagline ||
        (isSobekan ? "Kolase kertas sobek & animasi 2D" : "Gaya visual kustom dari file JSON")
    ).slice(0, 80),
    bgColor: normalizeHex(raw.bgColor || bgSpec?.paper?.top, isSobekan ? "#F3EBD8" : "#0F172A"),
    surfaceColor: normalizeHex(raw.surfaceColor, isSobekan ? "#FBF6E9" : "#1E293B"),
    inkColor: normalizeHex(raw.inkColor, isSobekan ? "#2B2A2E" : "#F8FAFC"),
    mutedColor: normalizeHex(raw.mutedColor, isSobekan ? "#5F5950" : "#94A3B8"),
    accentColor: normalizeHex(raw.accentColor, isSobekan ? "#E07A3F" : "#00F0FF"),
    secondaryColor: normalizeHex(raw.secondaryColor, isSobekan ? "#4F9A98" : "#2D4468"),
    pattern,
    strokeStyle,
    isDark: Boolean(raw.isDark),
    isCustom: true,
    bgSpec,
  };
}

function buildHeadlineFromSatsetScene(sc: Record<string, unknown>, idx: number): string {
  const emphasis = typeof sc.emphasis === "string" ? sc.emphasis.trim() : "";
  const text = typeof sc.text === "string" ? sc.text.trim() : "";
  if (emphasis && emphasis.length >= 3) {
    const clean = emphasis.replace(/[.,!?]+$/, "");
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }
  const words = text.replace(/[.,!?]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    return words.slice(0, 4).join(" ");
  }
  return `Bagian ${idx + 1}`;
}

function normalizeSceneMood(val: unknown): SceneMood {
  const m = String(val || "").toLowerCase();
  if (m === "paper" || m === "dusk" || m === "night") return m;
  return "auto";
}

const VALID_CAMERAS = new Set<CameraMotion>([
  "auto",
  "push",
  "pull",
  "pan-left",
  "pan-right",
  "tilt-up",
  "tilt-down",
  "roll",
  "orbit",
  "crash",
  "handheld",
  "shake",
]);

function normalizeCameraMotion(val: unknown): CameraMotion {
  const c = String(val || "auto").toLowerCase().trim() as CameraMotion;
  return VALID_CAMERAS.has(c) ? c : "auto";
}

function parseAspectRatioFromScenes(scenes: Record<string, unknown>[], projectObj: Record<string, unknown>): AspectRatio {
  const rawRatio = String(projectObj.aspectRatio || projectObj.ratio || "");
  if (rawRatio === "16:9" || rawRatio === "1:1" || rawRatio === "3:4" || rawRatio === "9:16") {
    return rawRatio;
  }
  const codeFor = String(scenes[0]?.codeFor || "");
  if (codeFor.includes("16:9")) return "16:9";
  if (codeFor.includes("1:1")) return "1:1";
  if (codeFor.includes("3:4")) return "3:4";
  return "9:16";
}

export interface ImportedJsonResult {
  kind: "style" | "project";
  styles: VisualStyle[];
  project?: MotionProject;
  warning?: string;
}

export async function parseImportedMotionJson(
  rawJsonText: string,
  fileName = ""
): Promise<ImportedJsonResult> {
  let data: unknown;
  try {
    data = JSON.parse(rawJsonText);
  } catch {
    throw new Error("File bukan format JSON yang valid.");
  }

  // Case 1: Array of VisualStyles
  if (Array.isArray(data)) {
    const styles = data
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item, i) => normalizeImportedStyle(item, `Gaya Impor ${i + 1}`));
    if (styles.length === 0) {
      throw new Error("Tidak ditemukan daftar gaya visual di dalam file JSON.");
    }
    return { kind: "style", styles };
  }

  if (!data || typeof data !== "object") {
    throw new Error("Isi file JSON tidak dikenali.");
  }

  const root = data as Record<string, unknown>;

  // Case 2: Dedicated Style Pack ({ style: ... } or { styles: [...] } or direct VisualStyle fields)
  if (Array.isArray(root.styles)) {
    const styles = root.styles
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item, i) => normalizeImportedStyle(item, `Gaya Impor ${i + 1}`));
    if (styles.length > 0) return { kind: "style", styles };
  }
  if (root.style && typeof root.style === "object") {
    const style = normalizeImportedStyle(root.style as Record<string, unknown>);
    return { kind: "style", styles: [style] };
  }
  if (
    !root.project &&
    !Array.isArray(root.scenes) &&
    (typeof root.bgColor === "string" || typeof root.pattern === "string" || typeof root.bgSpec === "object")
  ) {
    const fallback = fileName.replace(/\.(satset\.)?json$/i, "").replace(/[-_]+/g, " ");
    const style = normalizeImportedStyle(root, fallback || undefined);
    return { kind: "style", styles: [style] };
  }

  // Case 2b: Rich Animation Spec JSON ({ visual_style: { palette / aesthetic / perspective }, ... })
  if (root.visual_style && typeof root.visual_style === "object") {
    const vs = root.visual_style as Record<string, unknown>;
    const projMeta = (root.project && typeof root.project === "object" ? root.project : {}) as Record<string, unknown>;
    const titleRaw = String(
      root.project_title ||
        projMeta.title ||
        (typeof root.project === "string" ? root.project : "") ||
        fileName.replace(/\.json$/i, "") ||
        "Gaya Animasi Impor"
    ).trim();

    const perspectiveRaw = String(vs.perspective || "").toLowerCase();
    const aestheticRaw = String(vs.aesthetic || "").toLowerCase();
    const isIso = perspectiveRaw.includes("isometric") || aestheticRaw.includes("isometric");
    const isCollage = aestheticRaw.includes("collage") || aestheticRaw.includes("mixed media");

    if (isIso) {
      const style = normalizeImportedStyle(
        {
          name: titleRaw.slice(0, 34),
          tagline: String(vs.aesthetics || "Infografis 3D isometrik bersih dengan badge & callout").slice(0, 80),
          bgColor: "#C9AD82",
          surfaceColor: "#1E224B",
          inkColor: "#FFFFFF",
          mutedColor: "#BAE6FD",
          accentColor: "#FACC15",
          secondaryColor: "#E05A6D",
          pattern: "isometric_edu_3d",
          strokeStyle: "ui_card",
          isDark: false,
          bgSpec: {
            paper: { top: "#C9AD82", bottom: "#DFC6A1" },
            dusk: { top: "#746D99", bottom: "#948CB8" },
            night: { top: "#262247", bottom: "#17152B" },
          },
        },
        titleRaw
      );
      return { kind: "style", styles: [style] };
    }

    const palObj = !Array.isArray(vs.palette) && vs.palette && typeof vs.palette === "object"
      ? (vs.palette as Record<string, string>)
      : null;

    if (isCollage || palObj) {
      const bg = normalizeHex(palObj?.sky_top, "#88BDD4");
      const surf = normalizeHex(palObj?.paper_white_edge, "#FAF6EC");
      const acc = normalizeHex(palObj?.marker_red, "#E62229");
      const sec = normalizeHex(palObj?.watering_can_yellow || palObj?.lawn_green, "#F4B942");
      const style = normalizeImportedStyle(
        {
          name: titleRaw.slice(0, 34),
          tagline: String(vs.aesthetic || "Potongan kertas sobek, koran & stiker stop-motion 8fps").slice(0, 80),
          bgColor: bg,
          surfaceColor: surf,
          inkColor: "#24201B",
          mutedColor: normalizeHex(palObj?.lawn_green, "#4D8055"),
          accentColor: acc,
          secondaryColor: sec,
          pattern: "mixed_media_collage",
          strokeStyle: "cutout_shadow",
          isDark: false,
          bgSpec: {
            paper: { top: bg, bottom: normalizeHex(palObj?.sky_warm, "#F2E6CC") },
            dusk: { top: normalizeHex(palObj?.sky_warm, "#F2E6CC"), bottom: "#B8A995" },
            night: { top: "#243630", bottom: "#141A16" },
          },
        },
        titleRaw
      );
      return { kind: "style", styles: [style] };
    }

    const pal = Array.isArray(vs.palette) ? (vs.palette as { name?: string; hex?: string }[]) : [];
    const pickHex = (idx: number, fallback: string) => normalizeHex(pal[idx]?.hex, fallback);
    const techs = Array.isArray(vs.rendering_techniques)
      ? (vs.rendering_techniques as string[]).slice(0, 2).join(" · ")
      : "";
    const style = normalizeImportedStyle(
      {
        name: titleRaw.slice(0, 34),
        tagline: techs || "Gaya animasi 16-bit & palet kustom dari spesifikasi JSON",
        bgColor: pickHex(1, pickHex(0, "#1E1B33")),
        surfaceColor: pickHex(2, "#2F2C4D"),
        inkColor: pickHex(6, "#F5F7FF"),
        mutedColor: pickHex(5, "#ADB4D4"),
        accentColor: pickHex(7, "#FFB84D"),
        secondaryColor: pickHex(12, "#4DD2FF"),
        pattern: "pixel_dither_lab",
        strokeStyle: "pixel_box",
        isDark: true,
        bgSpec: {
          paper: { top: pickHex(1, "#1E1B33"), bottom: pickHex(0, "#141020") },
          dusk: { top: pickHex(2, "#2F2C4D"), bottom: pickHex(1, "#1E1B33") },
          night: { top: pickHex(0, "#141020"), bottom: "#0B0814" },
        },
      },
      titleRaw
    );
    return { kind: "style", styles: [style] };
  }

  // Case 3: Satset Project (.satset.json) or Galore Project JSON
  const projectObj = (
    root.project && typeof root.project === "object" ? root.project : root
  ) as Record<string, unknown>;

  const rawScenes = Array.isArray(projectObj.scenes)
    ? (projectObj.scenes.filter((s) => Boolean(s && typeof s === "object")) as Record<string, unknown>[])
    : [];

  if (rawScenes.length === 0) {
    throw new Error("File JSON tidak berisi daftar scene atau definisi gaya visual.");
  }

  const artName = String(projectObj.art || "").trim();
  const baseTitle = String(projectObj.title || fileName.replace(/\.(satset\.)?json$/i, "") || "Proyek Impor 2D").trim();
  const styleName = artName
    ? `${artName.charAt(0).toUpperCase() + artName.slice(1)} (${baseTitle.slice(0, 18)})`
    : `${baseTitle.slice(0, 22)} Style`;

  const extractedStyle = normalizeImportedStyle(
    {
      name: artName.toLowerCase() === "sobekan" ? "Sobekan Kertas" : styleName,
      tagline: "Gaya kolase & animasi 2D dari paket JSON",
      art: projectObj.art,
      look: projectObj.look,
      bgSpec: projectObj.bgSpec,
      bgColor: projectObj.bgColor,
      surfaceColor: projectObj.surfaceColor,
      inkColor: projectObj.inkColor,
      accentColor: projectObj.accentColor,
      secondaryColor: projectObj.secondaryColor,
      pattern: projectObj.pattern,
      strokeStyle: projectObj.strokeStyle,
    },
    styleName
  );

  let warning: string | undefined;
  let unsafeCount = 0;

  const convertedScenes: SceneItem[] = rawScenes.map((sc, idx) => {
    const narasi = String(sc.narasi || sc.text || "").trim();
    const headline = String(sc.headline || buildHeadlineFromSatsetScene(sc, idx)).trim();
    const durationSec = Math.max(1.5, Math.min(20, Number(sc.durationSec || sc.duration) || 4));
    const rawCode = typeof sc.code === "string" ? sc.code : typeof sc.customCode === "string" ? sc.customCode : "";
    let safeCode: string | undefined;
    if (rawCode.trim()) {
      if (isCustomCodeSafe(rawCode)) {
        safeCode = rawCode;
      } else {
        unsafeCount++;
      }
    }

    const sfxCues = Array.isArray(sc.sfxCues)
      ? (sc.sfxCues as SceneItem["sfxCues"])
      : safeCode
        ? extractSfxCuesFromCode(safeCode)
        : undefined;

    const sceneDraft: SceneItem = {
      id: String(sc.id || `sc-imp-${Date.now()}-${idx}`),
      headline,
      narasi,
      visualCue: "",
      motionPreset: "kinetic_type",
      statValue: String(sc.statValue || ""),
      statLabel: String(sc.statLabel || ""),
      bullets: Array.isArray(sc.bullets) ? sc.bullets.map((b) => String(b)) : [],
      photoIndex: typeof sc.photoIndex === "number" ? sc.photoIndex : -1,
      durationSec,
      camera: normalizeCameraMotion(sc.camera),
      emphasis: typeof sc.emphasis === "string" ? sc.emphasis.trim() : undefined,
      sceneMood: normalizeSceneMood(sc.sceneMood || sc.theme),
      sfxCues,
      customCode: safeCode,
      customCodeRatio: parseAspectRatioFromScenes([sc], projectObj),
      audioDataUrl: typeof sc.audioDataUrl === "string" ? sc.audioDataUrl : undefined,
      audioSource: typeof sc.audioDataUrl === "string" ? "upload" : undefined,
    };

    sceneDraft.illustration2d = inferIllustration2d(sceneDraft);
    return sceneDraft;
  });

  if (unsafeCount > 0) {
    warning = `${unsafeCount} scene memiliki skrip gambar tidak aman sehingga dialihkan ke ilustrasi 2D bawaan.`;
  }

  // Decode embedded voice track (e.g. audio/mp4 base64 in .satset.json) and slice across scenes
  const voiceObj = root.voice as { data?: string; type?: string } | undefined;
  if (voiceObj?.data && typeof voiceObj.data === "string") {
    try {
      const mime = voiceObj.type || "audio/mp4";
      const blob = base64ToBlob(voiceObj.data, mime);
      const audioBuffer = await decodeMediaBlobToAudioBuffer(blob);
      const rawSplits = Array.isArray(projectObj.voiceSplits)
        ? (projectObj.voiceSplits as unknown[]).map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
        : [];

      const totalAudioDur = audioBuffer.duration;
      const boundaries: number[] = [0];
      if (rawSplits.length >= convertedScenes.length - 1) {
        for (let i = 0; i < convertedScenes.length - 1; i++) {
          const prev = boundaries[boundaries.length - 1];
          const next = Math.max(prev + 0.3, Math.min(totalAudioDur - 0.1, rawSplits[i]));
          boundaries.push(next);
        }
      } else {
        let acc = 0;
        const sumDur = convertedScenes.reduce((s, c) => s + c.durationSec, 0) || totalAudioDur;
        for (let i = 0; i < convertedScenes.length - 1; i++) {
          acc += (convertedScenes[i].durationSec / sumDur) * totalAudioDur;
          boundaries.push(Math.min(totalAudioDur - 0.1, acc));
        }
      }
      boundaries.push(totalAudioDur);

      for (let i = 0; i < convertedScenes.length; i++) {
        const startSec = boundaries[i] ?? 0;
        const endSec = boundaries[i + 1] ?? totalAudioDur;
        if (endSec > startSec + 0.15) {
          const sliced = await sliceAudioBufferToWavDataUrl(audioBuffer, startSec, endSec);
          convertedScenes[i].audioDataUrl = sliced.dataUrl;
          convertedScenes[i].audioSource = "upload";
        }
      }
    } catch {
      warning = warning
        ? `${warning} Audio bawaan file gagal didekode browser.`
        : "Animasi & SFX berhasil dimuat, namun track suara dari file tidak dapat didekode browser ini.";
    }
  }

  const blank = createBlankProject();
  const isSobekanStyle = extractedStyle.pattern === "washi_sobekan";
  const subtitleStyle: SubtitleStyle = isSobekanStyle ? "stiker_kertas" : "karaoke_pop";

  const newProject: MotionProject = {
    ...blank,
    id: `proj-imp-${Date.now()}`,
    title: baseTitle,
    topic: String(projectObj.topic || baseTitle),
    sceneCount: convertedScenes.length,
    aspectRatio: parseAspectRatioFromScenes(rawScenes, projectObj),
    scenes: convertedScenes,
    styleId: isSobekanStyle ? "sobekan" : extractedStyle.id,
    customStyles: isSobekanStyle ? [] : [extractedStyle],
    brandName: String(projectObj.watermark || "@galoremotion"),
    subtitleStyle,
    sfxEnabled: projectObj.sfxOn !== false,
    sfxVolume:
      typeof projectObj.sfxVolume === "number"
        ? Math.max(0.1, Math.min(1, projectObj.sfxVolume))
        : 0.65,
    illustration2dEnabled: true,
    updatedAt: Date.now(),
  };

  return {
    kind: "project",
    styles: [extractedStyle],
    project: newProject,
    warning,
  };
}
