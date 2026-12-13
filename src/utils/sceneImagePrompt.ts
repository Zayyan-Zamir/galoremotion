import { resolveCharacterSpec } from "../data/presets";
import type { MotionProject, SceneItem, VisualStyle } from "../types/motion";

const ASPECT_RATIO_LABELS: Record<string, string> = {
  "9:16": "9:16 vertical portrait (Reels / TikTok / Shorts)",
  "16:9": "16:9 horizontal widescreen (YouTube)",
  "1:1": "1:1 square (Instagram Feed)",
};

const MOOD_LABELS: Record<string, string> = {
  paper: "bright clean warm paper daylight lighting",
  dusk: "warm golden hour sunset cinematic lighting",
  night: "high-contrast moody dark night studio lighting",
  auto: "balanced cinematic lighting matching the scene mood",
};

export function buildSceneImagePrompt(
  scene: SceneItem,
  sceneIndex: number,
  project: Pick<
    MotionProject,
    | "aspectRatio"
    | "contentType"
    | "styleId"
    | "artDirectorStyle"
    | "brandAccentOverride"
    | "seriesTitle"
    | "episodeNumber"
    | "characterId"
    | "customCharacters"
    | "characterProfile"
  >,
  activeStyle?: VisualStyle
): string {
  const ratioDesc = ASPECT_RATIO_LABELS[project.aspectRatio] || `${project.aspectRatio} aspect ratio`;
  const moodDesc = MOOD_LABELS[scene.sceneMood || "auto"] || MOOD_LABELS.auto;
  const isShortMovie = project.contentType === "short_movie";
  const isClayStyle = project.styleId === "claymation" || /clay/i.test(activeStyle?.name || "");
  const charSpec = resolveCharacterSpec(project);

  const styleName = project.artDirectorStyle?.name || activeStyle?.name || "Modern Editorial Motion";
  const styleDesc =
    project.artDirectorStyle?.description ||
    activeStyle?.tagline ||
    "High-craft stylized illustration with layered depth and crisp shadows";
  const accent = project.brandAccentOverride || activeStyle?.accentColor || "#00f0ff";
  const palette =
    project.artDirectorStyle?.palette?.length
      ? project.artDirectorStyle.palette.join(", ")
      : [activeStyle?.bgColor || "#0f172a", accent, activeStyle?.secondaryColor || "#38bdf8"].join(", ");

  const visualSubject =
    (scene.visualAction || "").trim() ||
    (scene.visualCue || "").trim() ||
    (scene.headline || "").trim() ||
    (scene.narasi || "").trim();

  const lines: string[] = [
    `Create a high-craft single scene illustration for Scene ${sceneIndex + 1}${scene.headline ? ` ("${scene.headline.trim()}")` : ""}.`,
    ``,
    `Visual Subject & Action: ${visualSubject}`,
  ];

  if (scene.narasi?.trim()) {
    lines.push(`Story Context (Voiceover): "${scene.narasi.trim()}"`);
  }
  if (scene.emphasis?.trim()) {
    lines.push(`Key Focal Element: ${scene.emphasis.trim()}`);
  }

  lines.push(
    ``,
    `Art Style: ${styleName} — ${styleDesc}.`,
    `Color Palette: ${palette}.`,
    `Lighting & Mood: ${moodDesc}.`,
    `Aspect Ratio: ${ratioDesc}.`
  );

  if (charSpec.mode === "preset" && charSpec.preset) {
    lines.push(``);
    lines.push(
      `Consistent Character Design: "${charSpec.preset.name}" — ${charSpec.preset.description}.`
    );
    lines.push(
      `Character Faceless Rule: MUST be strictly faceless (smooth rounded head with NO eyes, NO eyebrows, NO nose, NO mouth; express emotion purely through body posture, head tilt, and hand gestures).`
    );
  } else if (charSpec.mode === "auto") {
    lines.push(``);
    lines.push(
      `Character Direction: Include a stylized faceless character fitting this scene role and story context (smooth rounded head with NO eyes, eyebrows, nose, or mouth).`
    );
  }

  if (isShortMovie || isClayStyle) {
    lines.push(``);
    if (project.seriesTitle?.trim()) {
      lines.push(
        `Series Continuity: ${project.seriesTitle.trim()} (Episode ${project.episodeNumber || 1}).`
      );
    }
    if (project.characterProfile?.trim()) {
      lines.push(`Series Character / Setting Note: ${project.characterProfile.trim()}.`);
    }
    if (isClayStyle) {
      lines.push(
        `Material & Character Rule: Tactile handcrafted stop-motion claymation miniature diorama. Characters MUST be faceless (smooth rounded clay head with NO eyes, eyebrows, nose, or mouth).`
      );
    }
  } else if (charSpec.mode === "none") {
    lines.push(
      `Character Rule: No human characters — keep visuals clean and symbolic using expressive objects, icons, hands, or clean diorama props.`
    );
  }

  lines.push(
    ``,
    `Composition Rules: Leave clean negative space near the bottom 20% for video subtitles. Do NOT include any text overlays, speech bubbles, logos, or watermarks inside the image.`
  );

  return lines.join("\n");
}

export async function compressSceneImageFile(file: File, maxDimension = 1280): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca file gambar."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 1024;
      const h = img.naturalHeight || 1024;
      const scale = Math.min(1, maxDimension / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
