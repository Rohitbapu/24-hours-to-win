"""
Fallback helper using edge-tts (Indian English / Tamil neural voices) + ffmpeg
ONLY when Hugging Face gated Indic Parler-TTS token isn't logged in yet.
Clearly prints backend used so there is never any silent substitution.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path
import edge_tts

from extract_lipsync import analyze_wav

VOICES = {
    "arjun": "en-IN-PrabhatNeural",
    "karthik": "en-IN-PrabhatNeural",
    "priya": "en-IN-NeerjaExpressiveNeural",
    "sam": "en-IN-PrabhatNeural",
    "tamil_m": "ta-IN-ValluvarNeural",
    "tamil_f": "ta-IN-PallaviNeural",
}


async def synth_one(line: dict, out_dir: Path):
    voice = line.get("edgeVoice") or VOICES.get(line["speaker"].lower(), "en-IN-PrabhatNeural")
    rate = line.get("edgeRate", "+0%")
    pitch = line.get("edgePitch", "+0Hz")
    mp3_path = out_dir / f"{line['id']}.mp3"
    wav_path = out_dir / f"{line['id']}.wav"

    comm = edge_tts.Communicate(line["ttsText"], voice=voice, rate=rate, pitch=pitch)
    await comm.save(str(mp3_path))
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(mp3_path), "-ar", "24000", "-ac", "1", str(wav_path)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    mp3_path.unlink(missing_ok=True)
    meta = analyze_wav(wav_path)
    wav_path.with_suffix(".lipsync.json").write_text(json.dumps(meta), encoding="utf-8")
    print(f"[edge-tts:{voice}] {wav_path.name} ({meta['duration']}s)")


async def main():
    json_path = Path(sys.argv[1] if len(sys.argv) > 1 else "src/data/stage0_dialogue.json")
    out_dir = Path(sys.argv[2] if len(sys.argv) > 2 else "public/assets/voice")
    out_dir.mkdir(parents=True, exist_ok=True)
    lines = json.loads(json_path.read_text(encoding="utf-8"))["lines"]
    for line in lines:
        await synth_one(line, out_dir)


if __name__ == "__main__":
    asyncio.run(main())
