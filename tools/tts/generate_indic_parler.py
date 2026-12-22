"""
Generate Tamil / Tanglish / Indian-English dialogue WAVs + lip-sync JSON
for 24 HOURS TO WIN using ai4bharat/indic-parler-tts (Apache 2.0) locally on GPU.

Requires:
  1. Accepted terms on https://huggingface.co/ai4bharat/indic-parler-tts
  2. Valid HF_TOKEN (via `huggingface-cli login` or env var)
  3. E:\\Tools\\tts_env\\Scripts\\python.exe with CUDA PyTorch + parler-tts
"""
import argparse
import json
import os
from pathlib import Path
import numpy as np
import soundfile as sf
import torch

from extract_lipsync import analyze_wav

os.environ.setdefault("HF_HOME", r"E:\Tools\hf_cache")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dialogue-json", default="src/data/stage0_dialogue.json")
    parser.add_argument("--out-dir", default="public/assets/voice")
    parser.add_argument("--only-id", default=None)
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    lines = json.loads(Path(args.dialogue_json).read_text(encoding="utf-8"))["lines"]
    if args.only_id:
        lines = [l for l in lines if l["id"] == args.only_id]

    from parler_tts import ParlerTTSForConditionalGeneration
    from transformers import AutoTokenizer

    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    model_id = "ai4bharat/indic-parler-tts"
    print(f"Loading {model_id} on {device}...")
    model = ParlerTTSForConditionalGeneration.from_pretrained(model_id).to(device)
    tokenizer = AutoTokenizer.from_pretrained(model_id)
    desc_tokenizer = AutoTokenizer.from_pretrained(model.config.text_encoder._name_or_path)
    sr = model.config.sampling_rate

    for line in lines:
        wav_path = out_dir / f"{line['id']}.wav"
        desc = line.get(
            "voiceDesc",
            "Arjun speaks in a young Indian male voice with clear, slightly sleepy expressive tone, natural pacing, close clean studio recording with no background noise.",
        )
        prompt = line["ttsText"]
        print(f"Synthesizing {line['id']}: {prompt[:60]}...")
        desc_inputs = desc_tokenizer(desc, return_tensors="pt").to(device)
        prompt_inputs = tokenizer(prompt, return_tensors="pt").to(device)
        with torch.no_grad():
            generation = model.generate(
                input_ids=desc_inputs.input_ids,
                attention_mask=desc_inputs.attention_mask,
                prompt_input_ids=prompt_inputs.input_ids,
                prompt_attention_mask=prompt_inputs.attention_mask,
            )
        audio_arr = generation.cpu().numpy().squeeze().astype(np.float32)
        # Peak normalize softly to -1.5 dBFS
        peak = float(np.max(np.abs(audio_arr))) or 1.0
        audio_arr = audio_arr * (0.84 / peak)
        sf.write(str(wav_path), audio_arr, sr)
        lipsync = analyze_wav(wav_path)
        wav_path.with_suffix(".lipsync.json").write_text(json.dumps(lipsync), encoding="utf-8")
        print(f"  -> {wav_path.name} ({lipsync['duration']}s)")


if __name__ == "__main__":
    main()
