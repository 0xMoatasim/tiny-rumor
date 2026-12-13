# AI Disclosure Log — TINY RUMOR

- **Event:** Game Jam Hyderabad 2026 (Outlook Respawn at IndiaJoy 2026)
- **Theme:** Small Beginnings
- **Developer:** Syed Moatasim (`@0xMoatasim`, Solo Participant)
- **Repository:** https://github.com/0xMoatasim/tiny-rumor

---

## 1. AI Tools Used

| Tool | Role in Development |
| :--- | :--- |
| **Google Gemini** | Concept brainstorming, 3-level game design planning, scoring/balance critique, bug diagnosis from playtest screenshots, prompt engineering, and documentation drafting. |
| **Antigravity (AI Coding Agent)** | Iterative code generation and refactoring for Three.js scenes, pigeon flight physics, A* navigation grid (`navgrid.js`), NPC rumor-spread AI, procedural Web Audio synthesis (`audio.js`), anime *manpu* visual effects (`manpu.js`), minimalist Main Menu studio (`menuScene.js`), UI/HUD, and Vite build configuration. |

---

## 2. Code & Systems Breakdown

- **AI-Assisted Code Modules:** Core JavaScript/Three.js modules under `src/` (`main.js`, `scene.js`, `menuScene.js`, `pigeon.js`, `camera.js`, `npcs.js`, `rivals.js`, `props.js`, `navgrid.js`, `manpu.js`, `levels.js`, `state.js`, `audio.js`, `ui.js`) were generated iteratively via natural-language design specifications in Antigravity, tested locally by the developer in browser, and refined across multiple passes.
- **Human-Directed Debugging & Tuning:** Camera judder fixes (frame update ordering and soft follow deadzone), medium-pace flight tuning, tactile micro-vibrations, flat transparent scoring rebalance (removing multiplier inflation), strategic per-NPC spread limits, Browser Back / `ESC` routing, and victory stat synchronization were directed and verified through repeated manual playtesting.

---

## 3. Assets, Visuals & Audio Disclosure

- **3D Models & Environments:** 100% procedurally generated in code using standard Three.js geometric primitives (`BoxGeometry`, `SphereGeometry`, `CylinderGeometry`, `TorusGeometry`, etc.). **No** external 3D asset packs or AI-generated 3D model files were imported.
- **2D Graphics & Effects:** Procedurally generated at runtime via HTML5 Canvas (`CanvasTexture`) for speech bubbles, anime *manpu* reaction tropes, studio symbols, and the dynamic Airport Departure Board.
- **Audio & Music:** 100% procedurally synthesized in real time via the browser's Web Audio API using a decoupled hardware-clock lookahead scheduler. **No** external audio samples, loops, or AI-generated audio files were used.

---

## 4. Human Creative Direction & Originality

All core creative decisions were authored and directed by the solo developer, including:
- The central **"Small Beginnings"** concept: a non-violent mastermind pigeon escalating tiny whispers into city-wide slapstick hysteria.
- The **messenger-pigeon letter-drop twist** (dropping wax-sealed letters instead of carrying leg-tied mail) featured in both the minimalist Main Menu and aerial gameplay.
- The 3-level day-cycle arc (**Midday Sunlit Square → Sunset Capitol Rally & Wedding → Crisp Dawn Skyline Airport Concourse**).
- Custom slapstick set-pieces (Wedding Cake sabotage, Headphone Travelers counterplay, Mayor Limousine escape with anime sweatdrop realization, and Pilot Baggage-Tug runway getaway).
- Original non-violent scoring ethics separating **Self-Defense (`0 pts`)** from **Unprovoked Offenses (`-100 pts`)**.
