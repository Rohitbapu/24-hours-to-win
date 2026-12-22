# Credits & Asset Licenses

All external assets bundled in **24 HOURS TO WIN** use free **CC0 (Public Domain)** or permissive open-source licenses. All custom 3D environments, character variants, portraits, generated decals, shaders, story data, UI components, procedural music, and sound effects are original creations built specifically for this project.

## HDRIs — Poly Haven (CC0 1.0 Universal)
Source: https://polyhaven.com/hdris

| File | Asset Name | Usage | License |
|------|------------|-------|---------|
| `public/assets/hdri/dikhololo_night.hdr` | Dikhololo Night (1k) | Night ambient reflections & moonlight environment | CC0 1.0 |
| `public/assets/hdri/kloofendal_48d_partly_cloudy_puresky.hdr` | Kloofendal 48d Partly Cloudy Pure Sky (1k) | Act 1 sunrise bedroom window sky, Acts 2 & 3 campus courtyard lighting & sky dome | CC0 1.0 |
| `public/assets/hdri/neon_photostudio.hdr` | Neon Photostudio (1k) | Act 4 — 24-Hour Build Sprint / Cyber Machine metallic & neon reflections | CC0 1.0 |
| `public/assets/hdri/music_hall_01.hdr` | Music Hall 01 (1k) | Act 5 — Live Demo & Awards Auditorium lighting & stage reflections | CC0 1.0 |

## PBR Textures — Poly Haven (CC0 1.0 Universal)
Source: https://polyhaven.com/textures (1k Diffuse, Roughness, Normal GL maps)

| Directory | Asset Name | Usage | License |
|-----------|------------|-------|---------|
| `public/assets/textures/terrazzo_tiles/` | Terrazzo Tiles | South Indian bedroom mosaic floor | CC0 1.0 |
| `public/assets/textures/painted_plaster_wall/` | Painted Plaster Wall | Bedroom, hostel & campus plastered walls | CC0 1.0 |
| `public/assets/textures/wood_table_001/` | Wood Table 001 | Study desks, bed frame, furniture, benches & doors | CC0 1.0 |
| `public/assets/textures/red_brick/` | Red Brick | Campus facade, arches & boundary walls | CC0 1.0 |
| `public/assets/textures/leafy_grass/` | Leafy Grass | Campus courtyard lawn | CC0 1.0 |
| `public/assets/textures/floor_tiles_06/` | Floor Tiles 06 | Corridor, courtyard paving & canteen deck | CC0 1.0 |
| `public/assets/textures/dark_wood/` | Dark Wood | Auditorium stage & judge desk | CC0 1.0 |
| `public/assets/textures/fabric_pattern_07/` | Fabric Pattern 07 | Bedsheets, cushions, curtains & auditorium seating | CC0 1.0 |

## 3D Character Base & System Assets
- **MPFB2 (`mpfb` 2.0.18)** — MakeHuman Plugin For Blender 2 used offline via headless Python (`tools/blender/build_arjun.py`). Extension source code is **GPL-3.0-or-later**; core generated human base meshes, targets, and MakeHuman system asset pack (`makehuman_system_assets_cc0.zip`: eyes, eyebrows, eyelashes, teeth, hair, clothing, shoes) are **CC0 1.0 Universal** (http://static.makehumancommunity.org/mpfb.html).
- **VRM Add-on for Blender (`4.10.6`)** — Used offline to configure VRM 1.0 humanoid bone mapping, FACS expression presets, and `.vrm` export (https://vrm-addon-for-blender.info). Licensed under **MIT** (manifest lists `SPDX:MIT`, `SPDX:GPL-3.0-or-later`).
- **Blender 4.5 LTS (Cycles OptiX)** — Used offline to procedurally model, lightmap-bake (`bedroom_lightmap.png`), render portraits (`arjun.png`, `bedroom_preview.png`), and export `.glb`/`.vrm` assets in `tools/blender/` (https://www.blender.org/, GPL-3.0-or-later authoring tool).

## Voice Synthesis & Lip-Sync Pipeline
- **Temporary Voice Clips — `edge-tts` (`en-IN-PrabhatNeural`)**: Act 1 voice clips (`public/assets/voice/s0_arjun_01.wav` through `s0_arjun_04.wav`) were temporarily synthesized via [`edge-tts`](https://github.com/rany2/edge-tts) (online Microsoft Edge neural TTS endpoint, Indian English voice) converted to 24 kHz mono WAV with `ffmpeg` (`tools/tts/generate_edge_fallback.py`). These are flagged as hackathon placeholder clips pending Hugging Face gated access for local generation.
- **Local GPU Voice Pipeline — `ai4bharat/indic-parler-tts` (Apache-2.0)**: Full offline Tamil / Tanglish / Indian-English voice generation script is included at `tools/tts/generate_indic_parler.py` (https://huggingface.co/ai4bharat/indic-parler-tts). Requires accepting the gated model terms on Hugging Face and providing `HF_TOKEN`.
- **Lip-Sync Extractor (`tools/tts/extract_lipsync.py`)**: Original 30 Hz RMS loudness + spectral-centroid viseme extractor (`aa`, `ih`, `ou`, `ee`, `oh`) generating `.lipsync.json` envelopes for `@pixiv/three-vrm`.

## Runtime Open-Source Libraries & Fonts
- **Three.js (`0.186.0`)** — **MIT License** (https://threejs.org/)
- **`@pixiv/three-vrm` (`3.7.0`)** — **MIT License** (https://github.com/pixiv/three-vrm)
- **`postprocessing` (`6.39.6`, pmndrs)** — **Zlib License** (https://github.com/pmndrs/postprocessing)
- **Rapier3D (`@dimforge/rapier3d-compat` `0.21.0`)** — **Apache-2.0 License** (https://rapier.rs/)
- **Vite (`8.4.5`)** — **MIT License** (https://vite.dev/)
- **TypeScript (`7.1.2`)** — **Apache-2.0 License** (https://www.typescriptlang.org/)
- **Google Fonts (`Outfit`, `JetBrains Mono`)** — **SIL Open Font License 1.1** (https://fonts.google.com/)

## Authoring & Build Tools
- **Python 3.12** with `numpy`, `soundfile`, `scipy`, `Pillow` (PNG decal generation in `tools/blender/make_textures.py` and lip-sync analysis in `tools/tts/extract_lipsync.py`)
- **FFmpeg** (audio resampling/conversion in `tools/tts/generate_edge_fallback.py`)

## Original Assets Built for This Project
- **Arjun VRM Models & Portrait** (`public/assets/models/arjun_home.vrm`, `arjun_event.vrm`, `public/assets/portraits/arjun.png`) — generated from `tools/blender/build_arjun.py` using CC0 MPFB2 assets with 12 FACS-derived VRM 1.0 shape keys and 53-bone humanoid rig
- **South Indian Bedroom Environment** (`public/assets/models/bedroom.glb`, `bedroom_lightmap.png`, `public/assets/portraits/bedroom_preview.png`) — built & Cycles OptiX baked via `tools/blender/build_bedroom.py` and `tools/blender/bake_bedroom_lightmap.py`
- **Generated Bedroom Decals** (`public/assets/models/_generated_tex/`: phone lockscreen notice, laptop screen, wall poster, wall clock) — via `tools/blender/make_textures.py`
- **Stylized Procedural 3D Architecture, Characters & Bugs** — XYZ College campus courtyard, Raju's Chai Tapri, Echo Investigation plaza, neon Build Sprint laptop city, auditorium awards stage, articulated teammate/judge rigs, and animated 3D bug creatures
- **Story Data & UI Artwork** — Original branching Tanglish/English script, 10-candidate roster, SVG candidate cards & portraits, HUD, registration countdown, phone chat, inventory, and 5 endings
- **Web Audio API Engine** — Real-time procedural music moods and sound effects synthesizer
