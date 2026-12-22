# WORKS ON MY MACHINE — Plan & Folder Structure

## Concept
An original 3D third-person cinematic story game (~10–12 minutes) about **Arjun**, a 2nd-year Indian CSE student whose team of four (**Arjun, Priya, Karthik, Sam**) has a 9:00 AM hackathon demo. It worked perfectly at 11:45 PM. At 7:30 AM, everything is on fire.

## Core Pillars
- **Real Student Problem → Playable Mechanics**: Time countdown to 9:00 AM, Stamina for sprinting/hustling across campus, Code Stability shaped by every team decision and debugging shortcut.
- **Editable Story JSON**: All dialogue, branching choices, notifications, clues, code puzzles, and auditorium judge checks live under `src/data/*.json`.
- **Cinematics & Visuals**: Real CC0 Poly Haven HDRIs & PBR textures (albedo/roughness/normal), soft PCF shadows, ambient occlusion, selective bloom, depth-of-field cutscenes, letterbox framing, and per-act color grading via `postprocessing`.
- **Lazy-Loaded Acts & Quality Scaling**: Each act is a dynamically imported Vite chunk with a dedicated loading screen. Low / Medium / High graphics presets ensure smooth performance across GPUs and judges' laptops.
- **Originality**: 100% original characters, dialogue, props, procedural music/SFX, and stylized articulated 3D character rigs.

## Folder Structure
```text
├── public/assets/
│   ├── hdri/                 # Poly Haven CC0 1k HDRIs (per act)
│   └── textures/             # Poly Haven CC0 1k PBR texture sets (diffuse, rough, nor_gl)
└── src/
    ├── core/                 # types.ts, eventBus.ts, state.ts
    ├── data/                 # story.json, dialogues.json, notifications.json, clues.json, puzzles.json
    ├── engine/               # renderer.ts, assets.ts, physics.ts, camera.ts, input.ts
    ├── systems/              # audio.ts, interaction.ts, particles.ts
    ├── characters/           # characterRig.ts (articulated PBR characters & 3D bug creatures)
    ├── ui/                   # hud.ts, dialogueUI.ts, phoneUI.ts, minimap.ts, puzzleUI.ts
    ├── acts/                 # baseAct.ts + lazy-loaded act1..act5 modules
    ├── utils/                # math.ts
    ├── main.ts               # App bootstrap & act orchestration
    └── styles.css            # Cinematic HUD, phone, letterbox, puzzles
```

## Act Progression & Choice Consequences
1. **Act 1 — The Night Before (Hostel Room 204, 11:45 PM)**: Vertical slice. Tutorial movement/interaction, boot the project on Arjun's laptop, celebrate with teammates, plant 3 foreshadowed details (`10h API key TTL`, `"^"` caret auto-updater, unsaved `Dashboard.tsx •`).
2. **Act 2 — 7:30 AM (Hostel & Campus)**: Demo crashes with 3 errors. Track down **Priya** (asleep), **Karthik** ("network issue" at chai tapri), and **Sam** (gaming). Wake/convince cleanly or take shortcuts yourself — every choice sets flags affecting dialogue, teammate attitude, Code Stability, and Act 5 live failures.
3. **Act 3 — It Worked Last Night (Campus + Time Replay)**: Inspect 3 Echo Clues to trigger sepia/gold letterbox flashbacks of last night explaining why each failure occurred, then launch the laptop compile portal.
4. **Act 4 — Inside the Machine (Neon Laptop City)**: Explore **Frontend**, **API**, and **Database** districts. Fight animated bug creatures with **Paste AI Fix** (instant, lower stability, may spawn 2 mini-bugs) or **Read the Code** (interactive puzzle, permanent kill, boosts stability).
5. **Act 5 — The Demo (Auditorium, 9:00 AM)**: Present 3 live demo segments to Judge Verma. Earlier shortcuts trigger live glitches with emergency recovery choices. Three endings: **Clean Demo**, **Lucky Escape**, **"It works on my machine"**.

## Build Order (Vertical Slice → Full Game)
1. Scaffold + download CC0 Poly Haven assets + write JSON story data.
2. Build core engine (renderer/postprocessing, Rapier physics, camera, assets, audio, HUD).
3. Build **Act 1** vertical slice at final-quality lighting and verify in browser.
4. Build **Act 2** and **Act 3**, testing transitions, choices, and flashbacks.
5. Build **Act 4** and **Act 5**, testing bugs/puzzles, live failures, and all 3 endings.
6. Final polish, performance check, `README.md`, deployment guide, and clean production build.
