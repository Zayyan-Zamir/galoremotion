import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { ASPECT_RATIO_DIMENSIONS, resolveCharacterSpec } from "../data/presets";
import { AmbientMusicSynth } from "../engine/audioEngine";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { playSfxLive, resolveSceneSfxCues } from "../engine/sfxEngine";
import { MotionProject, VisualStyle } from "../types/motion";

interface MotionPreviewPlayerProps {
  project: MotionProject;
  style: VisualStyle;
  compact?: boolean;
  tilted?: boolean;
  blankScreen?: boolean;
  initialSceneIndex?: number;
  seekSceneSignal?: { index: number; nonce: number } | null;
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
  blankScreen = false,
  initialSceneIndex = 0,
  seekSceneSignal = null,
  onActiveSceneChange,
}: MotionPreviewPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(() => new Map());
  const [loadedVideos, setLoadedVideos] = useState<Map<string, HTMLVideoElement>>(() => new Map());
  const [videoDrawTick, setVideoDrawTick] = useState(0);

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const preloadedNextRef = useRef<{ url: string; audio: HTMLAudioElement } | null>(null);
  const lastSpokenSceneRef = useRef<number>(-1);
  const currentTimeRef = useRef<number>(0);
  const firedSfxRef = useRef<Set<string>>(new Set());
  const musicSynthRef = useRef<AmbientMusicSynth | null>(null);
  currentTimeRef.current = currentTime;

  const dims = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];
  const scenes = project.scenes;

  const playbackSpeed = Math.max(0.5, Math.min(2.0, project.playbackSpeed || 1.0));
  const sceneRanges = useMemo(() => {
    let acc = 0;
    return scenes.map((sc) => {
      const dur = Math.max(0.5, Number(sc.durationSec) || 4) / playbackSpeed;
      const start = acc;
      acc += dur;
      return { start, end: acc, duration: dur };
    });
  }, [scenes, playbackSpeed]);

  const sceneSfxCues = useMemo(
    () => scenes.map((sc, idx) => resolveSceneSfxCues(sc, idx, scenes.length)),
    [scenes]
  );

  const totalDuration = sceneRanges.length > 0 ? sceneRanges[sceneRanges.length - 1].end : 0;

  useEffect(() => {
    const map = new Map<string, HTMLImageElement>();
    let cancelled = false;
    const urls = new Set<string>();
    project.photos.forEach((p) => {
      if (p.dataUrl) urls.add(p.dataUrl);
    });
    scenes.forEach((sc) => {
      if (sc.customImageDataUrl) urls.add(sc.customImageDataUrl);
    });

    urls.forEach((url) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (!cancelled) {
          setLoadedImages((prev) => {
            const next = new Map(prev);
            next.set(url, img);
            return next;
          });
        }
      };
      img.src = url;
      map.set(url, img);
    });
    setLoadedImages(map);
    return () => {
      cancelled = true;
    };
  }, [project.photos, scenes]);

  useEffect(() => {
    const map = new Map<string, HTMLVideoElement>();
    let cancelled = false;
    const urls = new Set<string>();
    scenes.forEach((sc) => {
      if (sc.customVideoDataUrl) urls.add(sc.customVideoDataUrl);
    });

    urls.forEach((url) => {
      const video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "auto";
      video.crossOrigin = "anonymous";
      const bump = () => {
        if (!cancelled) setVideoDrawTick((v) => v + 1);
      };
      video.onloadeddata = bump;
      video.onseeked = bump;
      video.src = url;
      video.load();
      map.set(url, video);
    });

    setLoadedVideos(map);
    return () => {
      cancelled = true;
      map.forEach((v) => {
        try {
          v.pause();
          v.removeAttribute("src");
          v.load();
        } catch {
          // ignore cleanup errors
        }
      });
    };
  }, [scenes]);

  useEffect(() => {
    if (seekSceneSignal && seekSceneSignal.index >= 0 && seekSceneSignal.index < sceneRanges.length) {
      const r = sceneRanges[seekSceneSignal.index];
      setCurrentTime(r.start + 0.15 * r.duration);
    }
  }, [seekSceneSignal, sceneRanges]);

  useEffect(() => {
    if (initialSceneIndex > 0 && initialSceneIndex < sceneRanges.length) {
      setCurrentTime(sceneRanges[initialSceneIndex].start + 0.45 * sceneRanges[initialSceneIndex].duration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSceneIndex]);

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
      activeAudioRef.current.onended = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    lastSpokenSceneRef.current = -1;
    firedSfxRef.current.clear();
    musicSynthRef.current?.stop();
  };

  useEffect(() => {
    return () => {
      stopAudioPlayback();
      preloadedNextRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (blankScreen && isPlaying) {
      setIsPlaying(false);
    }
  }, [blankScreen, isPlaying]);

  useEffect(() => {
    if (blankScreen || !isPlaying || totalDuration <= 0) {
      stopAudioPlayback();
      return;
    }

    if (!muted && project.musicMood !== "none") {
      if (!musicSynthRef.current) musicSynthRef.current = new AmbientMusicSynth();
      musicSynthRef.current.start(project.musicMood);
    }

    const playbackSpeed = Math.max(0.5, Math.min(2.0, project.playbackSpeed || 1.0));
    let lastTs = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - lastTs) / 1000));
      lastTs = now;

      setCurrentTime((prev) => {
        const audio = activeAudioRef.current;
        const idx = lastSpokenSceneRef.current;
        const range = idx >= 0 && idx < sceneRanges.length ? sceneRanges[idx] : null;

        // Authoritative audio clock lock: eliminates drift across long (>1 min) multi-scene playback
        let next = prev + dt;
        if (!muted && audio && range && !audio.paused && !audio.ended && !audio.seeking && audio.readyState >= 2) {
          const audioDrivenTime = range.start + Math.min(range.duration, Math.max(0, audio.currentTime / playbackSpeed));
          // Follow audio clock strictly so subtitles & voice stay glued even after stalls or mid-video pauses
          if (Math.abs(audioDrivenTime - prev) < Math.max(1.5, range.duration)) {
            next = audioDrivenTime;
          }
        }

        if (next >= totalDuration) {
          setIsPlaying(false);
          firedSfxRef.current.clear();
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
  }, [blankScreen, isPlaying, totalDuration, muted, project.musicMood, project.playbackSpeed, sceneRanges]);

  // Narrator voice playback + next-scene preload for zero-gap transitions
  useEffect(() => {
    if (!isPlaying || muted || scenes.length === 0) return;
    const idx = activeSceneInfo.index;
    if (lastSpokenSceneRef.current === idx) return;

    lastSpokenSceneRef.current = idx;
    if (activeAudioRef.current) {
      activeAudioRef.current.onended = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }

    const playbackSpeed = Math.max(0.5, Math.min(2.0, project.playbackSpeed || 1.0));
    const sc = scenes[idx];
    const range = sceneRanges[idx];
    if (sc?.audioDataUrl) {
      let audio: HTMLAudioElement;
      if (preloadedNextRef.current && preloadedNextRef.current.url === sc.audioDataUrl) {
        audio = preloadedNextRef.current.audio;
        preloadedNextRef.current = null;
      } else {
        audio = new Audio(sc.audioDataUrl);
      }
      audio.preload = "auto";
      audio.playbackRate = playbackSpeed;

      const offsetWithinScene = Math.max(0, currentTimeRef.current - (range?.start ?? 0)) * playbackSpeed;
      const seekAndPlay = () => {
        if (offsetWithinScene > 0.12) {
          try {
            const safeMax = Number.isFinite(audio.duration) && audio.duration > 0.2 ? audio.duration - 0.05 : offsetWithinScene;
            audio.currentTime = Math.min(offsetWithinScene, Math.max(0, safeMax));
          } catch {
            // ignore seek error before metadata
          }
        }
        audio.play().catch(() => {});
      };

      if (audio.readyState >= 1 || offsetWithinScene <= 0.12) {
        seekAndPlay();
      } else {
        audio.addEventListener("loadedmetadata", seekAndPlay, { once: true });
      }

      // Snap cleanly to next scene when audio ends early/late (prevents cumulative inter-scene drift)
      audio.onended = () => {
        if (activeAudioRef.current !== audio) return;
        const nextIdx = idx + 1;
        if (nextIdx < sceneRanges.length) {
          setCurrentTime(sceneRanges[nextIdx].start + 0.005);
        } else {
          setIsPlaying(false);
          firedSfxRef.current.clear();
          setCurrentTime(0);
        }
      };

      activeAudioRef.current = audio;
    }

    // Preload next scene audio in the background so transitions fire instantaneously
    const nextSc = scenes[idx + 1];
    if (nextSc?.audioDataUrl && (!preloadedNextRef.current || preloadedNextRef.current.url !== nextSc.audioDataUrl)) {
      const nextAudio = new Audio(nextSc.audioDataUrl);
      nextAudio.preload = "auto";
      nextAudio.load();
      preloadedNextRef.current = { url: nextSc.audioDataUrl, audio: nextAudio };
    }
  }, [isPlaying, muted, activeSceneInfo.index, scenes, sceneRanges, project.playbackSpeed]);

  // Synchronized live SFX trigger
  useEffect(() => {
    if (!isPlaying || muted || project.sfxEnabled === false || scenes.length === 0) return;
    const idx = activeSceneInfo.index;
    const range = sceneRanges[idx];
    if (!range) return;
    const localTime = Math.max(0, currentTime - range.start);
    const cues = sceneSfxCues[idx] || [];
    const masterVol = Math.max(0.1, Math.min(1, project.sfxVolume ?? 0.65));

    cues.forEach((cue, cIdx) => {
      const key = `${idx}:${cIdx}:${cue.name}:${cue.atSec}`;
      if (!firedSfxRef.current.has(key) && localTime >= cue.atSec && localTime <= cue.atSec + 0.4) {
        firedSfxRef.current.add(key);
        playSfxLive(cue.name, (cue.volume ?? 0.55) * masterVol, cue.pitch ?? 1);
      }
    });
  }, [isPlaying, muted, project.sfxEnabled, project.sfxVolume, activeSceneInfo.index, currentTime, sceneRanges, sceneSfxCues, scenes.length]);

  // Keep uploaded Flow scene video synced to playback/scrubbing timeline
  useEffect(() => {
    if (loadedVideos.size === 0) return;
    const activeScene = scenes[activeSceneInfo.index];
    const activeVideoUrl = !blankScreen ? activeScene?.customVideoDataUrl : undefined;
    const range = sceneRanges[activeSceneInfo.index];
    const localSec = range ? Math.max(0, currentTime - range.start) : 0;

    loadedVideos.forEach((videoEl, url) => {
      if (!activeVideoUrl || url !== activeVideoUrl) {
        if (!videoEl.paused) {
          try {
            videoEl.pause();
          } catch {
            // ignore
          }
        }
        return;
      }

      const vDur = Number.isFinite(videoEl.duration) && videoEl.duration > 0.1 ? videoEl.duration : 0;
      const targetTime = vDur > 0 ? localSec % vDur : localSec;
      const rawDiff = Math.abs(videoEl.currentTime - targetTime);
      const loopDiff = vDur > 0 ? Math.min(rawDiff, Math.abs(vDur - rawDiff)) : rawDiff;

      if (isPlaying) {
        if (vDur > 0 && loopDiff > 0.45 && !videoEl.seeking) {
          try {
            videoEl.currentTime = targetTime;
          } catch {
            // ignore
          }
        }
        if (videoEl.paused) {
          videoEl.play().catch(() => {});
        }
      } else {
        if (!videoEl.paused) {
          try {
            videoEl.pause();
          } catch {
            // ignore
          }
        }
        if (videoEl.readyState >= 1 && vDur > 0 && Math.abs(videoEl.currentTime - targetTime) > 0.05 && !videoEl.seeking) {
          try {
            videoEl.currentTime = targetTime;
          } catch {
            // ignore
          }
        }
      }
    });
  }, [blankScreen, isPlaying, activeSceneInfo.index, currentTime, sceneRanges, scenes, loadedVideos]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (blankScreen) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, dims.width, dims.height);
      return;
    }

    const scene = scenes[activeSceneInfo.index];
    if (!scene) {
      ctx.fillStyle = style.bgColor;
      ctx.fillRect(0, 0, dims.width, dims.height);
      return;
    }

    const charSpec = resolveCharacterSpec(project);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    if ("filter" in ctx) ctx.filter = "none";

    renderMotionFrame(ctx, dims.width, dims.height, {
      scene,
      allScenes: scenes,
      sceneIndex: activeSceneInfo.index,
      totalScenes: scenes.length,
      progress: activeSceneInfo.progress,
      globalTime: currentTime,
      style,
      accentColor: project.brandAccentOverride || style.accentColor,
      brandName: project.brandName,
      subtitleStyle: project.subtitleStyle,
      subtitlePosition: project.subtitlePosition,
      subtitleScale: project.subtitleScale,
      illustration2dEnabled: project.illustration2dEnabled,
      character: charSpec.preset,
      watermarkText: project.watermarkText,
      watermarkPosition: project.watermarkPosition,
      speakerLabel: project.speakerLabel,
      loadedImages,
      loadedVideos,
      photoUrls: project.photos.map((p) => p.dataUrl),
    });
  }, [
    blankScreen,
    scenes,
    activeSceneInfo,
    currentTime,
    style,
    dims.width,
    dims.height,
    project.brandAccentOverride,
    project.brandName,
    project.subtitleStyle,
    project.subtitlePosition,
    project.subtitleScale,
    project.illustration2dEnabled,
    project.characterId,
    project.customCharacters,
    project.watermarkText,
    project.watermarkPosition,
    project.speakerLabel,
    project.photos,
    loadedImages,
    loadedVideos,
    videoDrawTick,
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
    if (blankScreen || scenes.length === 0) return;
    if (!isPlaying) {
      firedSfxRef.current.clear();
    }
    setIsPlaying((p) => !p);
  };

  const resetPlay = () => {
    setIsPlaying(false);
    firedSfxRef.current.clear();
    setCurrentTime(0);
  };

  return (
    <div className="flex w-full min-w-0 flex-col items-center">
      {/* Crisp Neon Screen Bezel */}
      <div
        className={`relative w-full overflow-hidden border-2 border-[#00f0ff]/45 ${
          blankScreen ? "bg-black" : "bg-[#04060d]"
        } shadow-[0_0_32px_rgba(0,240,255,0.2),0_14px_30px_rgba(0,0,0,0.65)] transition-transform ${
          tilted ? "sm:rotate-[1.5deg] sm:hover:rotate-0" : ""
        } ${frameClass}`}
      >
        {!blankScreen && project.aspectRatio === "9:16" && (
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
            disabled={blankScreen || scenes.length === 0}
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
            disabled={blankScreen}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(Number(e.target.value));
            }}
            aria-label="Timeline video"
            className="h-2 min-w-0 w-full flex-1 cursor-pointer accent-[#00f0ff] disabled:opacity-45"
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
