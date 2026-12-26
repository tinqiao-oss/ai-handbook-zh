# -*- coding: utf-8 -*-
import os
from pathlib import Path

# Make pip-installed CUDA DLLs visible on Windows.
_site = Path(__file__).resolve().parents[1] / ".venv" / "Lib" / "site-packages" / "nvidia"
for _sub in ("cublas", "cudnn", "cuda_nvrtc", "cuda_runtime"):
    _bin = _site / _sub / "bin"
    if _bin.is_dir():
        os.add_dll_directory(str(_bin))
        os.environ["PATH"] = str(_bin) + os.pathsep + os.environ.get("PATH", "")

from faster_whisper import WhisperModel
import json
import numpy as np
import soundfile as sf

audio, sr = sf.read("work/audio/raw_16k.wav")
if audio.ndim > 1:
    audio = audio.mean(axis=1)
audio = audio.astype(np.float32)

model = WhisperModel(
    "models/faster-whisper-large-v3",
    device="cuda",
    compute_type="float16",
)

segments, info = model.transcribe(
    audio,
    language="zh",
    word_timestamps=True,
    vad_filter=False,
    beam_size=5,
    condition_on_previous_text=False,
)

out = []
print(f"language={info.language} p={info.language_probability:.3f} duration={info.duration:.2f}")
for seg in segments:
    words = []
    if seg.words:
        for w in seg.words:
            words.append({"start": w.start, "end": w.end, "word": w.word, "prob": w.probability})
    item = {
        "id": seg.id,
        "start": seg.start,
        "end": seg.end,
        "text": seg.text,
        "avg_logprob": seg.avg_logprob,
        "no_speech_prob": seg.no_speech_prob,
        "words": words,
    }
    out.append(item)
    print(f"[{seg.start:7.2f} -> {seg.end:7.2f}] {seg.text}")

Path("work/transcript.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
print("saved", len(out), "segments")
