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
  const isNeonLineStyle =
    project.styleId === "neon_line" ||
    activeStyle?.pattern === "neon_tubes" ||
    /neon\s*line/i.test(activeStyle?.name || "");
  const isSciencePixelStyle =
    project.styleId === "science_pixel" ||
    activeStyle?.pattern === "pixel_dither_lab" ||
    /sains\s*pixel|science.*pixel|16-bit\s*pixel/i.test(activeStyle?.name || "");
  const isMixedCollageStyle =
    project.styleId === "mixed_collage" ||
    activeStyle?.pattern === "mixed_media_collage" ||
    /mixed\s*media|kolase\s*mixed/i.test(activeStyle?.name || "");
  const isIsometricEduStyle =
    project.styleId === "isometric_edu" ||
    activeStyle?.pattern === "isometric_edu_3d" ||
    /isometrik|isometric/i.test(activeStyle?.name || "");
  const isBlocky3dStyle =
    project.styleId === "blocky_story" ||
    activeStyle?.pattern === "blocky_story_3d" ||
    /blocky/i.test(activeStyle?.name || "");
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
    if (isBlocky3dStyle) {
      lines.push(
        `3D Blocky Character Rule: Stylize as a chunky cute 3D voxel/blocky toy character (Roblox/Minecraft-inspired beveled cube limbs & torso) with bold expressive cartoon eyes and mouth matching the scene emotion.`
      );
    } else {
      lines.push(
        `Character Faceless Rule: MUST be strictly faceless (smooth rounded head with NO eyes, NO eyebrows, NO nose, NO mouth; express emotion purely through body posture, head tilt, and hand gestures).`
      );
    }
  } else if (charSpec.mode === "auto") {
    lines.push(``);
    lines.push(
      isBlocky3dStyle
        ? `Character Direction: Include stylized 3D blocky characters (beveled voxel proportions with expressive cartoon eyes and mouth) fitting this scene role and story context.`
        : `Character Direction: Include a stylized faceless character fitting this scene role and story context (smooth rounded head with NO eyes, eyebrows, nose, or mouth).`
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

  if (isNeonLineStyle) {
    lines.push(
      `Neon Line Style Rule: Neon line art on a near-black wall background. Draw the entire scene as glowing glass neon tubes with bright white cores and vibrant colored bloom in hot pink (#FF2E93), cyan (#00F0FF), amber (#F59E0B), and violet (#8B5CF6), including any characters in the same neon-tube style (faceless).`
    );
  }
  if (isSciencePixelStyle) {
    lines.push(
      `16-Bit Science Pixel Art Rule: Authentic crisp low-res 16-bit pixel art (180x320 grid upscaled cleanly with nearest-neighbor sharp pixel edges, zero smooth anti-aliased vectors). Use strict 1px dark outlines (#141020), 4x4 Bayer ordered dithering for night sky and warm amber (#FFB84D) / cyan (#4DD2FF) / emerald lab (#4CE680) lighting, and a cohesive 16-color indexed lab palette (#141020, #1E1B33, #2F2C4D, #4A4870, #F5F7FF, #FFB84D, #FFE875, #D96B43, #4DD2FF, #4CE680).`
    );
  }
  if (isMixedCollageStyle) {
    lines.push(
      `Mixed Media Collage Rule: Handcrafted tactile cut-up paper collage blending torn fibrous construction paper with white paper edges (#FAF6EC), aged newspaper print structures, halftone magazine photo cutouts, patterned wrapping-paper accents, semi-translucent masking tape corners, and crisp white die-cut sticker outlines on subjects (strictly faceless character).`
    );
  }
  if (isIsometricEduStyle) {
    lines.push(
      `Isometric 3D Educational Style Rule: Clean 30-degree true isometric 3D vector illustration on an extruded diamond ground stage, crisp architectural shading, clear educational cutaway/diagram aesthetics with soft shadows and readable focal geometry (no clutter).`
    );
  }
  if (isBlocky3dStyle) {
    lines.push(
      `3D Blocky Story Rule: Vibrant 3D CGI blocky-toy animated movie aesthetic (smooth beveled cube heads/torsos/limbs, crisp soft shadows, colorful stylized 3D room/street props, expressive blocky faces like viral Indonesian 3D storytelling shorts).`
    );
  }
  const pat = activeStyle?.pattern;
  if (pat === "whiteboard_marker" || project.styleId === "whiteboard") {
    lines.push(
      `Whiteboard Marker Style Rule: Clean porcelain white dry-erase board background with hand-drawn black, crimson red (#E11D48), and royal blue (#2563EB) marker sketches, subtle yellow highlighter swishes, clean diagrams and arrows (no dark backgrounds).`
    );
  } else if (pat === "terminal_crt" || project.styleId === "terminal_crt") {
    lines.push(
      `Terminal CRT Hacker Rule: Deep black curved CRT monitor screen (#040A06) glowing with phosphor green (#22FF88) and amber (#FACC15) retro tech wireframe graphics, subtle scanlines and phosphor bloom.`
    );
  } else if (pat === "red_string_board" || project.styleId === "red_string") {
    lines.push(
      `Red String Investigation Rule: Moody dark corkboard illuminated by a warm overhead desk lamp, pinned cream polaroid photos, pushpins, tape strips, and taut crimson yarn strings connecting clues.`
    );
  } else if (pat === "chat_bubble_pov" || project.styleId === "chat_pov") {
    lines.push(
      `Chat POV Style Rule: Sleek dark modern smartphone aesthetic (#0B141A) with subtle emerald green (#25D366) ambient lighting and clean minimal illustrated subject framing suitable for an overlaid chat narrative.`
    );
  } else if (pat === "risograph_indie" || project.styleId === "risograph") {
    lines.push(
      `Risograph Indie Print Rule: Tactile cream cotton paper (#F5EFE0) screenprint illustration using only 3 spot inks — royal blue (#1D3FD9), fluorescent coral (#FF4F5E), and sun yellow (#F9C74F) — with subtle halftone grain and intentional 3px misregistration ink overlap.`
    );
  } else if (pat === "classified_archive" || project.styleId === "arsip_rahasia") {
    lines.push(
      `Classified Archive Rule: Aged 1960s sepia manila folder aesthetic (#DFD1B4) with vintage film grain, halftone archival photography mood, paperclip details, subtle crease folds, and dark vignette.`
    );
  } else if (pat === "lowpoly_origami" || project.styleId === "lowpoly_origami") {
    lines.push(
      `Origami Low-Poly 3D Rule: Crisp faceted geometric triangle mesh 3D illustration, dramatic directional lighting between bright pastel and deep indigo facets, floating origami shapes and clean low-poly mountain silhouettes.`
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

const CAMERA_VIDEO_DIRECTIONS: Record<string, string> = {
  push: "Slow, smooth cinematic dolly push-in toward the focal subject",
  pull: "Gentle cinematic dolly pull-back revealing the surrounding scene",
  "pan-right": "Smooth horizontal camera pan gliding gently to the right",
  "pan-left": "Smooth horizontal camera pan gliding gently to the left",
  "tilt-up": "Slow vertical tilt upward introducing height and scale",
  "tilt-down": "Slow vertical tilt downward settling cleanly onto the subject",
  orbit: "Subtle 2.5D parallax orbit around the subject for depth",
  crash: "Dynamic punch-in zoom settling cleanly on the key action",
  roll: "Gentle atmospheric floating camera tilt with dreamy stability",
  handheld: "Subtle organic handheld micro-movement for lifelike presence",
  shake: "Crisp energetic kinetic impulse on the opening beat, then steady",
  auto: "Smooth subtle cinematic push-in with gentle atmospheric parallax",
};

export function buildSceneVideoPrompt(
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
  const charSpec = resolveCharacterSpec(project);
  const styleName = project.artDirectorStyle?.name || activeStyle?.name || "Modern Stylized Motion";
  const isClayStyle = project.styleId === "claymation" || /clay/i.test(styleName);
  const cameraDir = CAMERA_VIDEO_DIRECTIONS[scene.camera || "auto"] || CAMERA_VIDEO_DIRECTIONS.auto;
  const durSec = Math.max(2, Math.round(scene.durationSec || 4));

  const visualSubject =
    (scene.visualAction || "").trim() ||
    (scene.visualCue || "").trim() ||
    (scene.headline || "").trim() ||
    (scene.narasi || "").trim();

  const poseNote =
    scene.characterPose && scene.characterPose !== "auto"
      ? scene.characterPose.replace(/_/g, " ")
      : "";

  const lines: string[] = [
    `[Google Flow / Veo Frames-to-Video Prompt — Scene ${sceneIndex + 1}]`,
    `Animate the attached Scene ${sceneIndex + 1} reference image into a fluid ${durSec}-second ${ratioDesc} motion clip while strictly preserving the exact art style (${styleName}), colors, and character design from the reference frame.`,
    ``,
    `Subject & Action Motion: ${visualSubject}.`,
  ];

  if (poseNote) {
    lines.push(
      `Character Acting & Pose: Bring the "${poseNote}" posture naturally to life with expressive body language, breathing, subtle torso sway, and smooth hand/arm gestures.`
    );
  } else if (charSpec.mode !== "none") {
    lines.push(
      `Character Acting: Smooth lifelike breathing, gentle head tilt, natural arm/hand gesture, and subtle weight shift matching the scene emotion.`
    );
  }

  if (scene.narasi?.trim()) {
    lines.push(`Story Beat / Mood Context: "${scene.narasi.trim()}"`);
  }

  lines.push(
    ``,
    `Camera Movement: ${cameraDir}.`,
    `Secondary Motion & Atmosphere: Gentle ambient motion in background elements (soft light shimmer, floating dust motes, subtle fabric/foliage/prop sway) with ${isClayStyle ? "tactile 2D/stop-motion clay charm" : "silky smooth 60fps animation pacing"}.`
  );

  if (charSpec.mode !== "none") {
    lines.push(
      `Strict Character Continuity: Keep the character strictly FACELESS just like the reference image (smooth rounded head with NO eyes, NO eyebrows, NO nose, NO mouth — do not morph or generate facial features).`
    );
  }

  if (scene.imagePrompt?.trim()) {
    const compactRef = scene.imagePrompt.replace(/\s+/g, " ").trim().slice(0, 220);
    lines.push(`Visual Reference Alignment: ${compactRef}${scene.imagePrompt.trim().length > 220 ? "..." : ""}`);
  }

  lines.push(
    ``,
    `Clean Output Rules: No text overlays, no subtitles, no speech bubbles, no logos, and no sudden morphing or extra limbs. Keep the bottom 20% clean for studio captions.`
  );

  return lines.join("\n");
}

export async function readSceneVideoFileAsDataUrl(file: File, maxSizeMB = 35): Promise<string> {
  const isVideo =
    file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name || "");
  if (!isVideo) {
    throw new Error("Format file belum didukung. Gunakan video MP4, WebM, atau MOV dari Google Flow.");
  }
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Ukuran video terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal ${maxSizeMB} MB per scene agar preview & export lancar.`);
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca file video."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca file video."));
    reader.readAsDataURL(file);
  });
}

