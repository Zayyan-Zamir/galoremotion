import base64
import io
import os
import tempfile
from typing import Optional

import torch
import torchaudio as ta
from chatterbox.tts import ChatterboxTTS
from fastapi import FastAPI, Header, HTTPException, Response
from pydantic import BaseModel

app = FastAPI(title="Galore Motion Chatterbox Indonesia Worker")

API_KEY = os.environ.get("CHATTERBOX_API_KEY", "").strip()
MODEL_ID = os.environ.get("CHATTERBOX_MODEL_ID", "grandhigh/Chatterbox-TTS-Indonesian").strip()
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

print(f"[Chatterbox Worker] Loading {MODEL_ID} on {DEVICE}...")
model = ChatterboxTTS.from_pretrained(MODEL_ID, device=DEVICE)
print("[Chatterbox Worker] Ready.")


class SynthesizeRequest(BaseModel):
    text: str
    preset: Optional[str] = "default"
    exaggeration: Optional[float] = 0.5
    temperature: Optional[float] = 0.8
    cfgWeight: Optional[float] = 0.5
    referenceAudioBase64: Optional[str] = None
    referenceMimeType: Optional[str] = "audio/wav"


@app.get("/health")
def health():
    return {"ok": True, "device": DEVICE, "model": MODEL_ID}


@app.post("/synthesize")
def synthesize(req: SynthesizeRequest, authorization: Optional[str] = Header(default=None)):
    if API_KEY:
        token = (authorization or "").replace("Bearer ", "").strip()
        if token != API_KEY:
            raise HTTPException(status_code=401, detail="Unauthorized")

    text = (req.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required")

    prompt_path = None
    try:
        if req.referenceAudioBase64:
            raw = base64.b64decode(req.referenceAudioBase64)
            tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")
            tmp.write(raw)
            tmp.close()
            prompt_path = tmp.name

        wav = model.generate(
            text,
            audio_prompt_path=prompt_path,
            exaggeration=float(req.exaggeration or 0.5),
            temperature=float(req.temperature or 0.8),
            cfg_weight=float(req.cfgWeight or 0.5),
        )

        buf = io.BytesIO()
        ta.save(buf, wav.cpu(), model.sr, format="wav")
        buf.seek(0)
        return Response(content=buf.read(), media_type="audio/wav")
    finally:
        if prompt_path and os.path.exists(prompt_path):
            os.remove(prompt_path)
