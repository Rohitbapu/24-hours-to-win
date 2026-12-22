# 24 HOURS TO WIN

**Live Playable Link:** https://rohitbapu.github.io/24-hours-to-win/  
**Repository:** https://github.com/Rohitbapu/24-hours-to-win

**24 HOURS TO WIN** is a 3D third-person browser story game where you wake up at 9:05 AM with less than 30 minutes to draft a squad, register, and survive a chaotic 24-hour Chennai college hackathon. Blending a Blender-baked South Indian bedroom, a lip-synced VRM protagonist, Tanglish student banter, neon debugging crises, and live judge Q&A, every shortcut you take comes back to haunt you on stage.

> *Built for Larpathon — playable straight in the browser with no install required.*

## Story Overview

- **5 Lazy-Loaded Playable Acts** with custom lighting, HDRIs, post-processing color grading, and per-act checkpoints:
  1. **Act 1 — Wake Up Late & Squad Draft (09:05 AM)**: Waking up in a sunlit, Cycles OptiX-baked South Indian bedroom (with VRM Arjun, animated ceiling fan, dust motes, and lip-synced Indian English voice clips). A **live 30-minute registration countdown** ticks as you call friends (`free` / `busy` / `unsure` / `no_answer`), draft **3 teammates + 1 reserve** from **10 candidates**, and submit your team name & track — miss the clock and you trigger the **Missed Registration** ending.
  2. **Act 2 — Arrival & Campus Rally (XYZ College of Engineering, Chennai)**: Bus/auto arrival banter, college arch gate check-in, team rally dialog using your drafted squad, **Raju's Chai Tapri** (`+Energy` / `+Morale`), and strolling campus students.
  3. **Act 3 — 10:00 AM Problem Statements & Scope**: Inspect 3 holographic Problem Statement Echoes with sepia flashbacks, pick your problem statement, assign roles, choose your scope (`MVP` vs `Ambitious`), and lock your tech stack.
  4. **Act 4 — 24-Hour Build Sprint & Crises**: Navigate the neon **Frontend**, **API**, and **Database** districts against merge conflicts, Wi-Fi drops, API limits, tired teammates, and animated 3D bug creatures. Choose **Paste AI Fix** (fast, hurts stability, spawns 2 mini-bugs) or **Read the Code** (interactive puzzle that removes the bug permanently), plus an optional **Call in Reserve** recovery choice.
  5. **Act 5 — Live Demo & Awards Stage**: Present on a dynamic projector showing your team name, track, problem statement, and stats to **3 distinct judges** (Technical, Business, Strict). Shortcuts taken earlier trigger real live demo failures with recovery choices.
- **10 Draftable Candidates**: Karthik, Priya, Sam, Divya, Imran, Meena, Vignesh, Aisha, Ravi, and Nisha — each with `Code`, `Design`, `Pitch`, and `Reliability` ratings (out of 10), past event history, strengths, Tanglish phone greetings, and hidden traits revealed later.
- **30+ Meaningful Choices** tracking **7 stats** (`Time`, `Energy/Stamina`, `Morale`, `Code Stability`, `Innovation`, `Presentation`, and `Skill Coverage`), plus a full choice & shortcut log.
- **5 Distinct Endings**:
  - **Clean Win** (`win`) — Celebration stage ending with confetti
  - **Lucky Escape** (`lucky`) — Scraped through despite close calls
  - **It Works On My Machine** (`machine`) — Classic chaotic demo survival
  - **Crash & Post-Mortem** (`lose`) — Includes a breakdown report of costly choices and shortcuts taken
  - **Missed Registration** (`missed_reg`) — Act 1 countdown hit `00:00` before registering

## Controls

| Input | Action |
|-------|--------|
| `W A S D` / Arrow Keys | Move Arjun (camera-relative) |
| `Shift` | Sprint (drains Energy / Stamina) |
| Drag Mouse / Scroll | Orbit & Zoom third-person camera |
| `E` / `Enter` | Interact, trigger dialogue, inspect clues, debug bugs |
| `Tab` / `P` | Open / close Phone group-chat notifications |
| `I` | Open Inventory & Shortcuts Log |
| `Esc` | Pause Menu (Quality presets, Volume/Mute, Subtitles, Save/Load, Restart, Chapter Jump A1–A5) |

## Editable Story & Data Files (`src/data/`)

All narrative text, candidate attributes, phone chats, clues, puzzles, and endings are data-driven JSON files:

| File | Purpose |
|------|---------|
| `src/data/candidates.json` | 10 candidate cards: skill ratings (`code`, `design`, `pitch`, `reliability`), `pastEvents`, strength label, `hiddenTrait`, `phoneStatus`, Tanglish greeting, and portrait/color fields |
| `src/data/story.json` | Game title, 5 act definitions, loading tips, and all 5 ending definitions (`win`, `lucky`, `machine`, `lose`, `missed_reg`) |
| `src/data/dialogues.json` | Branching Tanglish/English dialogue nodes, 30+ choices, item/flag grants, shortcut tags, and stat deltas |
| `src/data/notifications.json` | Hackathon crises & group-chat notifications pushed to the in-game phone |
| `src/data/clues.json` | Act 3 Problem Statement Echoes and sepia flashback card text |
| `src/data/puzzles.json` | Act 4 debugging code puzzles and Act 5 judge demo checks (Technical, Business, Strict) |
| `src/data/stage0_dialogue.json` | Voice-acted Act 1 bedroom lines (`ttsText`, `voiceDesc`, `edgeVoice`, `.wav` and `.lipsync.json` paths) |

To tweak dialogue or rebalance choices, edit the JSON files above and reload the dev server — no engine changes required.

## Reproducible Asset Pipeline (`/tools`)

All Blender assets, lightmaps, decals, and voice/lip-sync files live under reproducible scripts in `tools/`:

### Blender 4.5 LTS Scripts (`tools/blender/`)
Requires **Blender 4.5 LTS**, **MPFB2** (`2.0.18` + `makehuman_system_assets_cc0.zip`), and **VRM Add-on for Blender** (`4.10.6`). Update the extension path constants at the top of `build_arjun.py` if your Blender user data folder differs.

```powershell
# 1. Generate bedroom PNG decals (phone notice, laptop screen, poster, wall clock)
python tools/blender/make_textures.py

# 2. Generate Arjun VRM models (arjun_home.vrm, arjun_event.vrm) + OptiX portrait (arjun.png)
& "E:\Tools\Blender45\blender.exe" --background --python tools/blender/build_arjun.py

# 3. Build South Indian bedroom + Cycles OptiX preview (bedroom.blend, bedroom.glb, bedroom_preview.png)
& "E:\Tools\Blender45\blender.exe" --background --python tools/blender/build_bedroom.py

# 4. Bake 1024x1024 Cycles OptiX diffuse lightmap onto UV2 and re-export bedroom.glb
& "E:\Tools\Blender45\blender.exe" --background --python tools/blender/bake_bedroom_lightmap.py
```

### Voice & Lip-Sync Scripts (`tools/tts/`)
Voice files in `public/assets/voice/` are paired with 30 Hz viseme envelopes (`.lipsync.json`) driving `@pixiv/three-vrm` vowel expressions (`aa`, `ih`, `ou`, `ee`, `oh`).

```powershell
# Temporary Indian English fallback using edge-tts + ffmpeg (currently bundled in public/assets/voice/)
python tools/tts/generate_edge_fallback.py src/data/stage0_dialogue.json public/assets/voice

# Local GPU pipeline using ai4bharat/indic-parler-tts (Apache-2.0; requires gated HF terms + HF_TOKEN)
E:\Tools\tts_env\Scripts\python.exe tools/tts/generate_indic_parler.py --dialogue-json src/data/stage0_dialogue.json --out-dir public/assets/voice

# Re-extract 30 Hz lip-sync JSON envelopes from any folder of WAV files
python tools/tts/extract_lipsync.py public/assets/voice
```

> `tools/audio/` is currently reserved for post-hackathon BGM normalization and music catalog scripts.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Type Check & Production Build

```bash
npm run typecheck
npm run build
npm run preview
```

## Deployment (Static Site)

`vite.config.ts` sets `base: './'` and builds cleanly into `dist/` for any static host:

### Vercel
```bash
npx vercel --prod
```
- Framework Preset: **Vite**
- Build Command: `npm run build`
- Output Directory: `dist`

### Netlify
Drag and drop the generated `dist/` folder into [Netlify Drop](https://app.netlify.com/drop), or connect the Git repository with:
- Build command: `npm run build`
- Publish directory: `dist`

### GitHub Pages
Live deployment is published on the `gh-pages` branch (built from `dist/` without Blender `.blend`/`.blend1` source files) and served at https://rohitbapu.github.io/24-hours-to-win/.

## Credits & Licensing

See [CREDITS.md](./CREDITS.md) for full attribution of CC0 Poly Haven HDRIs/PBR textures, MPFB2/MakeHuman CC0 assets, VRM Add-on for Blender, Three.js, `@pixiv/three-vrm`, `postprocessing`, Rapier3D, and temporary vs. local TTS tooling. See [PROGRESS.md](./PROGRESS.md) for submission status and post-hackathon roadmap.
