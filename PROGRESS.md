# 24 HOURS TO WIN — Progress Tracker

Status tracker for the **Larpathon fast-track submission build** of **24 HOURS TO WIN**, plus a transparent list of full-production features planned post-hackathon.

## Hardware & Authoring Environment
- **GPU**: NVIDIA GeForce RTX 5060 Ti (16 GB VRAM) — used for Blender 4.5 LTS Cycles OptiX baking & portrait renders
- **CPU / RAM**: Intel Core Ultra 7 265K · 31.4 GB RAM
- **Runtime Stack**: Vite `8.4.5`, TypeScript `7.1.2`, Three.js `0.186.0`, `@pixiv/three-vrm` `3.7.0`, `postprocessing` `6.39.6`, Rapier3D (`@dimforge/rapier3d-compat` `0.21.0`)
- **Offline Asset Tools** (`E:\Tools`): Blender `4.5 LTS`, MPFB2 `2.0.18` + `makehuman_system_assets_cc0.zip`, VRM Add-on for Blender `4.10.6`, Python `3.12` (`numpy`, `soundfile`, `scipy`, `Pillow`, `edge_tts`), `ffmpeg`

---

## Fast-Track Larpathon Submission Build

### Completed Asset Pipeline & Generated Artifacts
- [x] **Arjun VRM Models** (`public/assets/models/arjun_home.vrm`, `arjun_event.vrm`) generated via `tools/blender/build_arjun.py` using MPFB2 CC0 1.0 assets, 53-bone humanoid rig, and 12 FACS-derived VRM 1.0 shape keys (`blink`, `aa`, `ih`, `ou`, `ee`, `oh`, `happy`, `shocked`, `tense`, `sad`, `angry`, `smug`)
- [x] **Arjun OptiX Portrait** (`public/assets/portraits/arjun.png`) rendered in Cycles OptiX
- [x] **South Indian Bedroom + OptiX Lightmap** (`public/assets/models/bedroom.glb`, `bedroom_lightmap.png`, `public/assets/portraits/bedroom_preview.png`) built with procedural decals (`_generated_tex/`), spinning `CeilingFan`, and baked UV2 indirect/direct diffuse lighting
- [x] **Act 1 Voice Clips & Lip-Sync Envelopes** (`public/assets/voice/s0_arjun_01..04.wav` + `.lipsync.json`) generated via `tools/tts/generate_edge_fallback.py` (`edge-tts` `en-IN-PrabhatNeural`, flagged temporary) + 30 Hz spectral-centroid extractor
- [x] **Local GPU TTS Script Ready** (`tools/tts/generate_indic_parler.py`) targeting `ai4bharat/indic-parler-tts` (Apache-2.0) for post-hackathon voice swap once Hugging Face gated token is enabled
- [x] **CC0 Environment Assets**: 4 Poly Haven 1k HDRIs + 8 Poly Haven 1k PBR texture sets (diffuse, roughness, normal GL)
- [x] **Docs & Build Config**: `README.md` (Devpost pitch, story overview, controls, JSON guide, `/tools` commands, deployment), `CREDITS.md` (complete CC0/MIT/Zlib/Apache-2.0 attribution), `vite.config.ts` (`base: './'`, clean ES2022 Vite 8 build into `dist/`)

### Submission Feature Scope (Swarm Build)
- [~] **5 Lazy-Loaded Playable Acts** — Act 1 (OptiX bedroom + VRM Arjun + live countdown + voice/lip-sync), Act 2 (campus arrival, XYZ College gate, Chai Tapri, team rally), Act 3 (3 Problem Statement Echoes, flashbacks, scope/stack choices), Act 4 (neon build sprint city, bug puzzles, AI-fix vs Read-the-Code, optional reserve call-in), Act 5 (auditorium live demo, dynamic projector, 3 judges, live failures) — *being finalized by `@acts-builder`*
- [~] **10-Candidate Squad Draft & Phone Calls** — Call 3 friends (`free` / `busy` / `unsure` / `no_answer`) and draft 3 teammates + 1 reserve from Karthik, Priya, Sam, Divya, Imran, Meena, Vignesh, Aisha, Ravi, and Nisha with skill bars, past events, and hidden traits — *being finalized by `@story-data` & `@engine-ui`*
- [~] **Live 30-Minute Registration Countdown** — Team name + track selection modal with live red countdown and `missed_reg` ending on timeout — *being finalized by `@engine-ui` & `@acts-builder`*
- [~] **30+ Meaningful Choices & 7 Tracked Stats** — Time, Energy/Stamina, Morale, Code Stability, Innovation, Presentation, Skill Coverage, plus `localStorage` save/load checkpoints and choice/shortcut log — *being finalized by `@story-data`*
- [~] **5 Distinct Endings** — `win` (with confetti), `lucky`, `machine`, `lose` (with costly-choice report), and `missed_reg` — *being finalized by `@story-data` & `@engine-ui`*
- [~] **Engine, HUD & Settings** — Separate loading/modal hosts, Low/Medium/High quality presets, Volume/Mute, Subtitles toggle, Pause (`Esc`), Restart, Chapter Jump (`A1`–`A5`) — *being finalized by `@engine-ui`*

### QA Verification Status
- [ ] **`npm run typecheck` & `npm run build`** — Pending `@qa-verifier` run once `@story-data`, `@engine-ui`, and `@acts-builder` finish
- [ ] **Live Browser QA (Acts 1–5)** — Pending `@qa-verifier` verification at `http://127.0.0.1:5173/` (title screen rendering, Arjun eyes/framing, countdown, phone/draft/registration modals, Act 2–5 transitions, all ending flows, zero console errors, zero 404/HTML-fallback asset failures)

---

## Remaining Post-Hackathon (Full Production Roadmap)

These upgrades were intentionally deferred to hit the Larpathon deadline with a clean, playable build:

- [ ] **Indic Parler-TTS Voice Swap**: Accept gated terms for `ai4bharat/indic-parler-tts` (Apache-2.0), configure `HF_TOKEN`, replace the 4 temporary `edge-tts` clips, and voice all remaining Tanglish/Tamil/Indian-English dialogue across Acts 1–5 for every character
- [ ] **Remaining 10 Blender Candidate VRMs & OptiX Portraits**: Generate bespoke MPFB2/VRM 3D models and Cycles OptiX head-and-shoulders portraits for Karthik, Priya, Sam, Divya, Imran, Meena, Vignesh, Aisha, Ravi, and Nisha (currently Arjun uses full Blender VRM + portrait; teammates use stylized rigs and SVG/color portrait cards)
- [ ] **Custom Vehicle Interiors & Chennai Traffic**: Overnight sleeper bus interior (berths, curtains, moving highway), yellow/black auto-rickshaw interior (driver, meter, grab rail), and animated traffic (buses, two-wheelers, cars, tea cart)
- [ ] **Expanded Bespoke Locations & Crowds**: Dedicated bus stand, Chennai sunrise street, full registration/corridor/assembly interiors, 3 computer labs, canteen interior, and 40+ instanced crowd NPCs
- [ ] **Licensed Music Tracks (9 Moods)**: Replace the procedural Web Audio synthesizer with 9 licensed crossfading BGM tracks, voice ducking, and expanded recorded SFX catalog (`tools/audio/`)
- [ ] **Asset Optimization Pass**: KTX2 texture compression, mesh LODs, tighter VRM bundle sizes (current `arjun_*.vrm` files are ~24–25 MB each), and sustained 60 FPS @ 1080p High profiling
