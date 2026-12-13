# TINY RUMOR

**A non-violent 3D slapstick comedy game where one clever mastermind pigeon turns tiny whispers into city-wide chaos.**

- **Play in Browser (itch.io):** https://sim-gameera.itch.io/tiny-rumor
- **Event:** Game Jam Hyderabad 2026 (Outlook Respawn at IndiaJoy 2026)
- **Theme:** Small Beginnings
- **Developer:** Syed Moatasim (`@0xMoatasim`, Solo Participant)
- **AI Disclosure:** See [`AI_LOG.md`](./AI_LOG.md)

---

## About the Game

Flipping the classic messenger-pigeon trope on its head, **TINY RUMOR** puts you in control of a smart pigeon that drops wax-sealed rumor letters and plants absurd gossip across a 3-level day-cycle campaign:

1. **Level 1 — Sunlit Town Square (Midday):** Master whispers, curious crowds, and chaotic prop herding.
2. **Level 2 — The Capitol Rally & Wedding (Sunset):** Hijack the Mayor's mic, sabotage the wedding cake, and trigger the Mayor's Limousine Escape.
3. **Level 3 — Skyline Airport Concourse (Dawn):** Knock headphones off Headphone Travelers, broadcast across Gate PA systems, and watch Captain Wingman's Baggage-Tug runway getaway.

### Highlights
- **100% Procedural Build:** All 3D geometry, anime *manpu* reaction effects, dynamic Canvas textures, and decoupled Web Audio adaptive music are generated entirely in code with Vanilla JavaScript + Three.js.
- **Custom A\* Pathfinding (`navgrid.js`):** Smooth 60 FPS navigation for 50+ active NPCs and patrolling rivals per level.
- **Transparent Non-Violent Scoring:** Flat itemized scoring receipt — **Self-Defense (`0 pts`)** against chasing rivals is always fair, while unprovoked bullying costs **`-100 pts`**.

---

## Controls

| Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** | Move on ground / steer in flight |
| **`Space`** | Tap to hop · Hold to fly · Release mid-air to glide |
| **`C`** / **`F`** | Swoop-dive / Flap-Dash |
| **`Left Click`** | Peck props, pop headphones (L3), or defend against chasing rivals |
| **`Right Click`** | Hold to aim, release to Whisper / Drop aerial wax-sealed letter / Coo |
| **`Mouse` / `Q` `E` / `Scroll`** | Look around / Rotate camera / Zoom |
| **`ESC` / `R`** | Pause to Main Menu / Instant Restart |

---

## Run Locally

```bash
npm install
npm run dev
```
