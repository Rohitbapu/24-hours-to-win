"""
Extract lip-sync amplitude & viseme timing JSON from WAV audio files.
Outputs frame-accurate envelopes (30 Hz) for @pixiv/three-vrm expression blending
('aa', 'ih', 'ou', 'ee', 'oh') derived from RMS loudness + rough spectral centroid.
"""
import json
import sys
from pathlib import Path
import numpy as np
import soundfile as sf


def analyze_wav(wav_path: Path, fps: int = 30) -> dict:
    data, sr = sf.read(str(wav_path), dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    hop = max(1, int(sr / fps))
    win = hop * 2
    n_frames = max(1, int(np.ceil(len(data) / hop)))
    duration = float(len(data) / sr)

    rms_vals = np.zeros(n_frames, dtype=np.float32)
    centroids = np.zeros(n_frames, dtype=np.float32)
    freqs = np.fft.rfftfreq(win, d=1.0 / sr)

    for i in range(n_frames):
        start = i * hop
        chunk = data[start : start + win]
        if len(chunk) < win:
            chunk = np.pad(chunk, (0, win - len(chunk)))
        rms = float(np.sqrt(np.mean(chunk * chunk) + 1e-12))
        rms_vals[i] = rms
        if rms > 0.008:
            spec = np.abs(np.fft.rfft(chunk * np.hanning(win)))
            denom = float(spec.sum()) + 1e-9
            centroids[i] = float((freqs * spec).sum() / denom)

    peak = float(np.percentile(rms_vals, 98)) if n_frames > 0 else 1.0
    peak = max(peak, 1e-4)

    frames = []
    for i in range(n_frames):
        amp = float(np.clip((rms_vals[i] - 0.006) / (peak * 0.92), 0.0, 1.0))
        c = float(centroids[i])
        # Map spectral brightness into VRM vowel shapes cleanly
        if amp < 0.06:
            aa = ih = ou = ee = oh = 0.0
        elif c < 650:
            aa, ih, ou, ee, oh = 0.15 * amp, 0.0, 0.72 * amp, 0.0, 0.6 * amp
        elif c < 1150:
            aa, ih, ou, ee, oh = 0.68 * amp, 0.1 * amp, 0.15 * amp, 0.1 * amp, 0.45 * amp
        elif c < 1850:
            aa, ih, ou, ee, oh = 0.85 * amp, 0.35 * amp, 0.0, 0.25 * amp, 0.1 * amp
        else:
            aa, ih, ou, ee, oh = 0.18 * amp, 0.78 * amp, 0.0, 0.65 * amp, 0.0
        frames.append(
            [
                round(amp, 3),
                round(aa, 3),
                round(ih, 3),
                round(ou, 3),
                round(ee, 3),
                round(oh, 3),
            ]
        )

    return {
        "fps": fps,
        "duration": round(duration, 3),
        "keys": ["amp", "aa", "ih", "ou", "ee", "oh"],
        "frames": frames,
    }


def main():
    if len(sys.argv) < 2:
        print("Usage: python extract_lipsync.py <audio_dir_or_wav>")
        sys.exit(1)
    target = Path(sys.argv[1])
    wavs = [target] if target.is_file() else sorted(target.glob("*.wav"))
    for w in wavs:
        out = w.with_suffix(".lipsync.json")
        meta = analyze_wav(w)
        out.write_text(json.dumps(meta), encoding="utf-8")
        print(f"Wrote {out.name} ({meta['duration']}s, {len(meta['frames'])} frames)")


if __name__ == "__main__":
    main()
