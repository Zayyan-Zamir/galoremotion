# Worker Chatterbox TTS Indonesia (`grandhigh/Chatterbox-TTS-Indonesian`)

Secara default Galore Motion sudah terhubung langsung ke endpoint Chatterbox Indonesia tanpa perlu setup tambahan.

Jika suatu saat ingin memakai server GPU sendiri (RunPod, Modal, Vast.ai, atau PC lokal) agar benar-benar privat dan tanpa antrean publik:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```

Lalu isi URL worker tersebut di file `.env` / Secrets server utama:

```env
CHATTERBOX_TTS_URL="https://worker-chatterbox-kamu.example.com"
CHATTERBOX_API_KEY="opsional-token-rahasia"
```
