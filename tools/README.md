# Asset Generation Pipeline (`/tools`)

All 3D models, portraits, lightmaps, and voice lines for **24 HOURS TO WIN** are generated reproducibly by scripts in this directory:

- `tools/blender/` — Headless Blender Python scripts (MPFB2 character generation, VRM face shapes/expressions, OptiX portrait renders, environment builds, lightmap baking, glTF/VRM export)
- `tools/tts/` — Dialogue voice generation scripts (Indic Parler-TTS on RTX 5060 Ti or configured TTS backend) and viseme/lip-sync timing JSON extractor
- `tools/audio/` — Audio normalization, ducking metadata, and licensed music track catalog helpers
