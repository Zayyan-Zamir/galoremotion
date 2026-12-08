import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { ASPECT_RATIO_DIMENSIONS } from "../data/presets";
import { AmbientMusicSynth } from "../engine/audioEngine";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { MotionProject, VisualStyle } from "../types/motion";

interface MotionPreviewPlayerProps {
  project: MotionProject;
  style: VisualStyle;
  compact?: boolean;
  tilted?: boolean;
  initialSceneIndex?: number;
  onActiveSceneChange?: (idx: number) => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function MotionPreviewPlayer({
  project,
  style,
  compact = false,
  tilted = false,
  initialSceneIndex = 0,
  onActiveSceneChange,
}: MotionPreviewPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(() => new Map());

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenSceneRef = useRef<number>(-1);
  const musicSynthRef = useRef<AmbientMusicSynth | null>(null);

  const dims = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];
  const scenes = project.scenes;

  const sceneRanges = useMemo(() => {
    let acc = 0;
    return scenes.map((sc) => {
      const dur = Math.max(1, sc.durationSec || 4);
      const start = acc;
      acc += dur;
      return { start, end: acc, duration: dur };
    });
  }, [scenes]);

  const totalDuration = sceneRanges.length > 0 ? sceneRanges[sceneRanges.length - 1].end : 0;

  useEffect(() => {
    const map = new Map<string, HTMLImageElement>();
    let cancelled = false;
    project.photos.forEach((p) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (!cancelled) {
          setLoadedImages((prev) => {
            const next = new Map(prev);
            next.set(p.dataUrl, img);
            return next;
          });
        }
      };
      img.src = p.dataUrl;
      map.set(p.dataUrl, img);
    });
    setLoadedImages(map);
    return () => {
      cancelled = true;
    };
  }, [project.photos]);

  useEffect(() => {
    if (initialSceneIndex >= 0 && initialSceneIndex < sceneRanges.length && !isPlaying) {
      setCurrentTime(sceneRanges[initialSceneIndex].start + 0.45 * sceneRanges[initialSceneIndex].duration);
    }
  }, [initialSceneIndex, sceneRanges, isPlaying]);

  const activeSceneInfo = useMemo(() => {
    if (scenes.length === 0) return { index: 0, progress: 0 };
    for (let i = 0; i < sceneRanges.length; i++) {
      const r = sceneRanges[i];
      if (currentTime < r.end || i === sceneRanges.length - 1) {
        const local = Math.max(0, Math.min(r.duration, currentTime - r.start));
        return { index: i, progress: local / r.duration };
      }
    }
    return { index: 0, progress: 0 };
  }, [currentTime, sceneRanges, scenes.length]);

  useEffect(() => {
    onActiveSceneChange?.(activeSceneInfo.index);
  }, [activeSceneInfo.index, onActiveSceneChange]);

  const stopAudioPlayback = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    lastSpokenSceneRef.current = -1;
    musicSynthRef.current?.stop();
  };

  useEffect(() => {
    return () => {
      stopAudioPlayback();
    };
  }, []);

  useEffect(() => {
    if (!isPlaying || totalDuration <= 0) {
      stopAudioPlayback();
      return;
    }

    if (!muted && project.musicMood !== "none") {
      if (!musicSynthRef.current) musicSynthRef.current = new AmbientMusicSynth();
      musicSynthRef.current.start(project.musicMood);
    }

    let lastTs = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - lastTs) / 1000));
      lastTs = now;

      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      stopAudioPlayback();
    };
  }, [isPlaying, totalDuration, muted, project.musicMood]);

  useEffect(() => {
    if (!isPlaying || muted || scenes.length === 0) return;
    const idx = activeSceneInfo.index;
    if (lastSpokenSceneRef.current === idx) return;

    lastSpokenSceneRef.current = idx;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }

    const sc = scenes[idx];
    if (sc?.audioDataUrl) {
      const audio = new Audio(sc.audioDataUrl);
      const offsetWithinScene = Math.max(0, currentTime - (sceneRanges[idx]?.start ?? 0));
      if (offsetWithinScene > 0.15) {
        audio.currentTime = offsetWithinScene;
      }
      audio.play().catch(() => {});
      activeAudioRef.current = audio;
    }
  }, [isPlaying, muted, activeSceneInfo.index, scenes, currentTime, sceneRanges]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scene = scenes[activeSceneInfo.index];
    if (!scene) {
      ctx.fillStyle = style.bgColor;
      ctx.fillRect(0, 0, dims.width, dims.height);
      return;
    }

    renderMotionFrame(ctx, dims.width, dims.height, {
      scene,
      sceneIndex: activeSceneInfo.index,
      totalScenes: scenes.length,
      progress: activeSceneInfo.progress,
      globalTime: currentTime,
      style,
      accentColor: project.brandAccentOverride || style.accentColor,
      brandName: project.brandName,
      subtitleStyle: project.subtitleStyle,
      loadedImages,
      photoUrls: project.photos.map((p) => p.dataUrl),
    });
  }, [
    scenes,
    activeSceneInfo,
    currentTime,
    style,
    dims.width,
    dims.height,
    project.brandAccentOverride,
    project.brandName,
    project.subtitleStyle,
    project.photos,
    loadedImages,
  ]);

  const frameClass =
    project.aspectRatio === "16:9"
      ? "aspect-video max-w-[580px] rounded-2xl"
      : project.aspectRatio === "1:1"
        ? "aspect-square max-w-[380px] rounded-2xl"
        : project.aspectRatio === "3:4"
          ? "aspect-[3/4] max-w-[340px] rounded-2xl"
          : compact
            ? "aspect-[9/16] max-w-[252px] rounded-[26px]"
            : "aspect-[9/16] max-w-[300px] rounded-[28px]";

  const togglePlay = () => {
    if (scenes.length === 0) return;
    setIsPlaying((p) => !p);
  };

  const resetPlay = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  return (
    <div className="flex w-full min-w-0 flex-col items-center">
      {/* Crisp Neon Screen Bezel */}
      <div
        className={`relative w-full overflow-hidden border-2 border-[#00f0ff]/45 bg-[#04060d] shadow-[0_0_32px_rgba(0,240,255,0.2),0_14px_30px_rgba(0,0,0,0.65)] transition-transform ${
          tilted ? "sm:rotate-[1.5deg] sm:hover:rotate-0" : ""
        } ${frameClass}`}
      >
        {project.aspectRatio === "9:16" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-1/2 z-10 h-1.5 w-1/3 -translate-x-1/2 rounded-full bg-white/25"
          />
        )}
        <canvas
          ref={canvasRef}
          width={dims.width}
          height={dims.height}
          className="block h-full w-full"
          aria-label={`Preview animasi ${project.title}`}
        />
      </div>

      {/* Tactile Neon Player Controls */}
      <div className="mt-4 w-full min-w-0 max-w-[420px]">
        <div className="flex w-full min-w-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={togglePlay}
            disabled={scenes.length === 0}
            className="galore-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[#00f0ff]/70 bg-[#00f0ff] text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.45)] disabled:opacity-45 sm:h-10 sm:w-10"
            aria-label={isPlaying ? "Jeda video" : "Putar video"}
          >
            {isPlaying ? <Pause className="h-4 w-4 sm:h-5 sm:w-5" /> : <Play className="h-4 w-4 translate-x-0.5 sm:h-5 sm:w-5" />}
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(0.1, totalDuration)}
            step={0.05}
            value={currentTime}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(Number(e.target.value));
            }}
            aria-label="Timeline video"
            className="h-2 min-w-0 w-full flex-1 cursor-pointer accent-[#00f0ff]"
          />

          <span className="shrink-0 font-mono text-[11px] font-semibold text-[#94a3b8] tabular-nums">
            {formatTime(currentTime)}/{formatTime(totalDuration)}
          </span>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#141c31] text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff] sm:h-9 sm:w-9"
            aria-label={muted ? "Nyalakan suara" : "Bisukan suara"}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>

          <button
            type="button"
            onClick={resetPlay}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#141c31] text-[#f1f5f9] transition hover:border-[#ff2e93] hover:text-[#ff2e93] sm:h-9 sm:w-9"
            aria-label="Ulangi dari awal"
          >
            <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>

        {/* Scene Timeline Segments */}
        {scenes.length > 0 && (
          <div className="mt-3 flex h-2.5 gap-1">
            {sceneRanges.map((r, idx) => {
              const active = idx === activeSceneInfo.index;
              const widthPct = totalDuration > 0 ? (r.duration / totalDuration) * 100 : 100 / scenes.length;
              return (
                <button
                  key={scenes[idx].id}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTime(r.start + 0.05);
                  }}
                  style={{ width: `${widthPct}%` }}
                  title={`Scene ${idx + 1}: ${scenes[idx].headline}`}
                  className={`h-full rounded-full border transition-colors ${
                    active
                      ? "border-[#00f0ff] bg-[#00f0ff] shadow-[0_0_8px_rgba(0,240,255,0.6)]"
                      : "border-white/15 bg-[#141c31] hover:bg-[#00f0ff]/40"
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
