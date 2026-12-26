import json
import sys
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel

MODEL_DIR = "models/faster-whisper-large-v3"
AUDIO_PATH = "work/raw_16k.wav"
OUT_JSON = "work/transcript.json"

prompt = (
    "英伟达和SpaceX要把AI机房送上太空。两家一起设计了一台能上天的AI服务器，"
    "里面装着72颗GPU，体积只有地面版的三分之一。为什么要上天？因为AI太费电。"
    "太阳几乎全天都照得到，太阳能板，散热板，辐射出去，宇宙射线，高能粒子，"
    "把0变成1，马斯克，2027年，之江实验室，三体计算星座，2025年5月，12颗计算卫星，10个AI模型和应用。"
)

def main():
    audio, sr = sf.read(AUDIO_PATH, dtype="float32")
    assert sr == 16000, f"Expected 16000Hz, got {sr}"
    if audio.ndim > 1:
        audio = audio.mean(axis=1)

    # Save 10ms RMS dB profile for ultra-precise cut boundary refinement
    hop = 160  # 10ms
    n_frames = len(audio) // hop
    rms_db = []
    for i in range(n_frames):
        chunk = audio[i*hop:(i+1)*hop]
        r = float(np.sqrt(np.mean(chunk**2) + 1e-12))
        db = round(20.0 * np.log10(r), 2)
        rms_db.append(db)
    with open("work/audio_rms_10ms.json", "w", encoding="utf-8") as f:
        json.dump({"hop_sec": 0.01, "rms_db": rms_db}, f)

    model = WhisperModel(MODEL_DIR, device="cpu", compute_type="int8", cpu_threads=8)
    print("Loaded model on CPU int8")

    segments, info = model.transcribe(
        audio,
        language="zh",
        beam_size=5,
        word_timestamps=True,
        vad_filter=False,
        condition_on_previous_text=False,
        initial_prompt=prompt,
    )

    out = {
        "language": info.language,
        "duration": info.duration,
        "segments": [],
    }
    for seg in segments:
        words = []
        if seg.words:
            for w in seg.words:
                words.append({
                    "word": w.word,
                    "start": round(w.start, 3),
                    "end": round(w.end, 3),
                    "prob": round(w.probability, 3),
                })
        seg_dict = {
            "id": seg.id,
            "start": round(seg.start, 3),
            "end": round(seg.end, 3),
            "text": seg.text.strip(),
            "words": words,
        }
        out["segments"].append(seg_dict)
        print(f"[{seg_dict['start']:6.2f} -> {seg_dict['end']:6.2f}] {seg_dict['text']}")

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(f"Saved {len(out['segments'])} segments to {OUT_JSON}")

if __name__ == "__main__":
    main()
