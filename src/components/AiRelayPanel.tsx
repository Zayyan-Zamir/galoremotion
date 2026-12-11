import { ChangeEvent, useMemo, useState } from "react";
import {
  Check,
  ClipboardCopy,
  ClipboardPaste,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Scissors,
  X,
} from "lucide-react";
import { downloadPromptTxt, splitPromptIntoTwoParts } from "../utils/promptRelayHelper";

interface AiRelayPanelProps {
  title: string;
  promptText: string;
  placeholder: string;
  onApplyResponse: (rawText: string) => void;
  onClose?: () => void;
}

const AI_AGENTS = ["Gemini", "ChatGPT", "Claude", "AI Lainnya"] as const;

export function AiRelayPanel({
  title,
  promptText,
  placeholder,
  onApplyResponse,
  onClose,
}: AiRelayPanelProps) {
  const [selectedAgent, setSelectedAgent] = useState<(typeof AI_AGENTS)[number]>("Gemini");
  const [copiedKey, setCopiedKey] = useState<"full" | "part1" | "part2" | null>(null);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);

  const splitParts = useMemo(() => splitPromptIntoTwoParts(promptText), [promptText]);

  const copyString = async (key: "full" | "part1" | "part2", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      setShowPromptPreview(true);
    }
  };

  const handleDownloadPrompt = () => {
    const slug = title.toLowerCase().includes("naskah") ? "prompt-naskah" : "prompt-ide";
    downloadPromptTxt(promptText, `galore-motion-${slug}`);
  };

  const tryApply = (text: string) => {
    setParseError(null);
    try {
      onApplyResponse(text);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Format jawaban belum sesuai.");
    }
  };

  const handlePasteFromClipboard = async () => {
    setParseError(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setParseError("Clipboard masih kosong. Salin dulu jawaban dari AI Agent.");
        return;
      }
      setPastedText(clip);
      tryApply(clip);
    } catch {
      setParseError("Browser membatasi akses clipboard otomatis. Tahan kotak di bawah lalu pilih Tempel (Ctrl+V).");
    }
  };

  const handleTxtUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPastedText(reader.result);
        tryApply(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="rounded-2xl border border-[#00f0ff]/35 bg-[#0b1120] p-5 shadow-[0_0_24px_rgba(0,240,255,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">{title}</h3>
          <p className="text-xs text-[#94a3b8]">
            Salin prompt ke Gemini, ChatGPT, atau Claude lalu tempel jawabannya di kotak bawah.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel tempel AI"
            className="rounded-lg border border-white/15 bg-[#141c31] p-1.5 text-[#94a3b8] hover:border-[#00f0ff] hover:text-[#f1f5f9]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Step A: Copy Prompt Bar */}
      <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-[#11182c] p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {AI_AGENTS.map((ag) => (
              <button
                key={ag}
                type="button"
                onClick={() => setSelectedAgent(ag)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                  selectedAgent === ag
                    ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913] shadow-[0_0_12px_rgba(0,240,255,0.35)]"
                    : "border-white/10 bg-[#0a0f1d] text-[#94a3b8] hover:border-white/25 hover:text-[#f1f5f9]"
                }`}
              >
                {ag}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPromptPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0a0f1d] px-3 py-1.5 text-xs font-bold text-[#f1f5f9] hover:border-[#00f0ff]/60"
            >
              {showPromptPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPromptPreview ? "Tutup Prompt" : "Lihat Prompt"}
            </button>

            <button
              type="button"
              onClick={handleDownloadPrompt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#facc15]/45 bg-[#0a0f1d] px-3 py-1.5 text-xs font-bold text-[#fde047] transition hover:border-[#facc15] hover:bg-[#facc15]/10 whitespace-nowrap"
              title="Simpan prompt jadi file .txt lalu upload ke chat Claude agar tidak terpotong"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh .txt
            </button>

            <button
              type="button"
              onClick={() => copyString("full", promptText)}
              className={`galore-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap shrink-0 ${
                copiedKey === "full"
                  ? "border-[#22ff88]/60 bg-[#22ff88] text-[#060913]"
                  : "border-[#00f0ff]/60 bg-[#00f0ff] text-[#060913]"
              }`}
            >
              {copiedKey === "full" ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              {copiedKey === "full" ? `Prompt Disalin untuk ${selectedAgent}` : `Salin Prompt (${selectedAgent})`}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-[#94a3b8]">
            <Scissors className="h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
            <span>
              Kena limit tempel di {selectedAgent}? Pakai <strong className="text-[#fde047]">Unduh .txt</strong> lalu upload ke chat, atau kirim bertahap:
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => copyString("part1", splitParts.part1)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition whitespace-nowrap ${
                copiedKey === "part1"
                  ? "border-[#22ff88]/60 bg-[#22ff88]/20 text-[#22ff88]"
                  : "border-white/15 bg-[#0a0f1d] text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
              }`}
            >
              {copiedKey === "part1" ? <Check className="h-3 w-3" /> : <ClipboardCopy className="h-3 w-3" />}
              {copiedKey === "part1" ? "Bagian 1 Tersalin!" : "Salin Bagian 1"}
            </button>
            <button
              type="button"
              onClick={() => copyString("part2", splitParts.part2)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition whitespace-nowrap ${
                copiedKey === "part2"
                  ? "border-[#22ff88]/60 bg-[#22ff88]/20 text-[#22ff88]"
                  : "border-white/15 bg-[#0a0f1d] text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
              }`}
            >
              {copiedKey === "part2" ? <Check className="h-3 w-3" /> : <ClipboardCopy className="h-3 w-3" />}
              {copiedKey === "part2" ? "Bagian 2 Tersalin!" : "Salin Bagian 2"}
            </button>
          </div>
        </div>
      </div>

      {showPromptPreview && (
        <div className="mt-3">
          <textarea
            readOnly
            rows={7}
            value={promptText}
            onFocus={(e) => e.target.select()}
            className="w-full rounded-xl border border-white/15 bg-[#070912] p-3 font-mono text-xs leading-relaxed text-[#cbd5e1] focus:border-[#00f0ff] focus:outline-none"
          />
        </div>
      )}

      {/* Step B: Paste AI Response Drop/Paste Box */}
      <div className="mt-4 rounded-2xl border border-dashed border-[#ff2e93]/60 bg-[#140e24]/80 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#f1f5f9]">
            Tempel jawaban dari {selectedAgent} di sini
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00f0ff]/35 bg-[#0a0f1d] px-3 py-1 text-xs font-extrabold text-[#00f0ff] hover:bg-[#00f0ff]/15"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Tempel Otomatis
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-[#0a0f1d] px-3 py-1 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]/50">
              <FileUp className="h-3.5 w-3.5 text-[#ff2e93]" />
              Unggah file .txt
              <input type="file" accept=".txt,.json,text/plain,application/json" onChange={handleTxtUpload} className="hidden" />
            </label>
          </div>
        </div>

        <textarea
          rows={5}
          value={pastedText}
          onChange={(e) => {
            setPastedText(e.target.value);
            if (parseError) setParseError(null);
          }}
          onPaste={(e) => {
            const clip = e.clipboardData.getData("text");
            if (clip && clip.trim().length > 20) {
              setTimeout(() => tryApply(clip), 60);
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-white/15 bg-[#070912] p-3 font-mono text-xs leading-relaxed text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
        />

        {parseError && (
          <p role="alert" className="mt-2 text-xs font-bold text-[#ff70b5]">
            {parseError}
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={!pastedText.trim()}
            onClick={() => tryApply(pastedText)}
            className="galore-btn rounded-xl border-[#22ff88]/50 bg-[#22ff88] px-4 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-45"
          >
            Pakai Jawaban AI Ini
          </button>
        </div>
      </div>
    </div>
  );
}
