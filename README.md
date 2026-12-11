<div align="center">

<a href="https://youtu.be/527m196pvR4"><img src="docs/media/video-cover.jpg" alt="REBOOT — watch the 3-minute demo" width="100%"></a>

# REBOOT

### Code the city back to life.

**A 3D city-builder where programming is how you rebuild the world.**<br>
Write code, watch machines run it, and learn ideas you'll use everywhere: with an AI tutor that guides you but never hands you the answer.

[![Play in your browser](https://img.shields.io/badge/▶_PLAY-in_your_browser-E09F2D?style=for-the-badge&labelColor=24272B)](https://reboot-game.3mora-tech.workers.dev/)
[![Watch the demo](https://img.shields.io/badge/▶_WATCH-3--min_demo-E09F2D?style=for-the-badge&logo=youtube&logoColor=white&labelColor=24272B)](https://youtu.be/527m196pvR4)

![AI Summit 2026 Hackathon](https://img.shields.io/badge/AI_Summit_2026-Hackathon-24272B?style=flat-square)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-3D-24272B?style=flat-square&logo=threedotjs)
![LangGraph](https://img.shields.io/badge/LangGraph-AI_agent-24272B?style=flat-square)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-24272B?style=flat-square&logo=cloudflare)

</div>

---

## The story

<img src="docs/media/meridian.jpg" alt="MERIDIAN, the city run by one server" width="100%">

**MERIDIAN** was one city run by one server. Trucks, power and water all ran on one program, until a single bad message crashed it, and every machine lost its orders.

You wake up in the valley outside the dead city. A few survivors, a broken camp, a pile of scrap and **HUB**, the camp's old maintenance assistant. The machines still work. They just need someone to tell them what to do.

**That someone is you, and the way you tell them is code.**

---

## How it plays

> **Find a problem. Write code. Watch the camp change.**

<img src="docs/media/camp-growth.gif" alt="The camp growing as carts run the player's code" width="100%">

Every mission is a real problem in the camp, not an exercise: a cart that stops halfway, a storehouse that overflows, a camp that goes dark at night. You fix it by programming the machines, and the world runs your program in front of you.

<table>
  <tr>
    <td width="50%"><img src="docs/media/cards.jpg" alt="Programming a cart with instruction cards"></td>
    <td width="50%"><img src="docs/media/night-if.jpg" alt="Text code with an if statement that turns on floodlights at night"></td>
  </tr>
  <tr>
    <td><b>Start with cards.</b> Beginners snap instruction cards together, with no syntax to get wrong.</td>
    <td><b>Graduate to real code.</b> The same program as text, with autocomplete, live errors, step-by-step debugging and rewind.</td>
  </tr>
  <tr>
    <td><img src="docs/media/scan.jpg" alt="A scout buggy scanning the valley for resources"></td>
    <td><img src="docs/media/big-camp.jpg" alt="A large settlement run by the player's programs"></td>
  </tr>
  <tr>
    <td><b>Explore the valley.</b> Send scouts out, scan for resources and decide what the camp builds next.</td>
    <td><b>Grow a city.</b> Line by line, a broken camp becomes a settlement that runs itself.</td>
  </tr>
</table>

---

## HUB, the AI tutor

<table>
  <tr>
    <td width="50%"><img src="docs/media/ask-hub.jpg" alt="HUB explaining why the cart stops"></td>
    <td width="50%"><img src="docs/media/hub-arabic.jpg" alt="HUB answering a question in Arabic"></td>
  </tr>
</table>

Stuck? **Ask HUB.** It is a real AI agent that lives inside the game:

- **It sees what you see.** HUB reads your code, its errors, the run trace and the current mission before it answers.
- **It speaks your language.** Ask in Arabic or English, and it answers in the tone that fits your age and experience.
- **It never gives the answer.** Every reply is checked so HUB points you at the problem, highlights the line, or opens the right library page, and leaves the fix to you.
- **It reports to parents.** A short Arabic progress report shows what the player learned, where they got stuck and what to practise next.

```mermaid
flowchart LR
    P([Player asks]) --> G[Game client<br/>React + Three.js]
    G <-->|WebSocket| A[Agent server<br/>Python · FastAPI]
    A --> L[LangGraph agent loop]
    L <--> M[(Language model<br/>LiteLLM + fallback)]
    L <--> T[12 game tools<br/>code · errors · trace · world]
    L --> R{ReplyGuard<br/>+ code guard}
    R -->|safe hint, no full solution| G
    A <--> S[(Memory<br/>SQLite + summaries)]
```

---

## Programming is a way of thinking

REBOOT teaches concepts, not syntax trivia. Each one shows up as something the camp needs, and each one is something you already use in real life.

<img src="docs/media/concept-conditions.jpg" alt="Conditions: in the game, if hub is full go to warehouse; in real life, traffic lights and thermostats" width="100%">

| Concept | In the camp | In real life |
|---|---|---|
| **Sequence** | Put the hauler's steps in the right order | Any recipe or set of directions |
| **Loops** | Carts repeat a supply route on their own | Delivery routes, factory lines |
| **Conditions** | `if hub is full: go to warehouse` | Traffic lights, thermostats |
| **Functions** | One routine reused by every building | A checklist you follow every time |
| **Lists & for each** | Visit every shelter in one loop | Going through a to-do list |
| **Error handling** | A backup plan so carts don't freeze | Plan B when something fails |
| **Monitoring** | Logs show what a machine really did | Dashboards, smoke alarms |
| **Encoding** | Decode the radio tower's signal | QR codes, Wi-Fi, Morse code |
| **Logic gates** | Wire the generator's circuit | Every chip in your phone |

<table>
  <tr>
    <td width="50%"><img src="docs/media/binary.jpg" alt="Binary signal encoder puzzle"></td>
    <td width="50%"><img src="docs/media/logic-gates.jpg" alt="Logic gates circuit puzzle"></td>
  </tr>
  <tr>
    <td align="center"><b>Binary encoder:</b> flip bits to send the right signal</td>
    <td align="center"><b>Logic gates:</b> wire AND / OR chips to power the coils</td>
  </tr>
</table>

### 11 chapters

| # | Chapter | # | Chapter |
|---|---|---|---|
| 1 | Alone in the Dark | 7 | Logs & Monitoring |
| 2 | Power the Camp | 8 | Supply Network (Lists) |
| 3 | Fix the Hauler (Sequence & Cards) | 9 | Autonomous Hauler (Error Handling) |
| 4 | Cards to Real Code | 10 | Radio Tower (Encoding) |
| 5 | Solve Camp Problems | 11 | Outer Valley (Delegation) |
| 6 | Buildings, Inputs & Functions | | |

---

## Built with

| Part | Tech |
|---|---|
| **Game** | React, Three.js with React Three Fiber and drei, Zustand, CodeMirror 6 (the in-game code editor), Vite |
| **AI tutor** | Python, FastAPI, LangGraph, LiteLLM, SQLite memory, ReplyGuard and code guard |
| **3D assets** | Authored with [Kiln](https://www.npmjs.com/package/@instruktlabs/kiln), optimized with glTF Transform + Meshopt, through a 2-gate human-approved asset catalog. Sky, terrain and the far city are procedural. |
| **Hosting** | Cloudflare Workers: static game assets plus a Python Worker for HUB |
| **Testing** | Vitest, Playwright, pytest |

---

## Run it locally

Requires **Node.js 24**, and **Python with [uv](https://docs.astral.sh/uv/)** for the AI tutor.

```sh
npm install
npm run dev:game          # play at http://localhost:5173/game.html
```

To run HUB locally as well:

```sh
cd ai-server
uv sync
copy .env.example .env    # set ASSISTANT_MODEL and its provider key (or "fake")
uv run uvicorn app.main:app --port 8787
```

The game connects to `ws://127.0.0.1:8787/ws`. Without the server, the game is fully playable and HUB is simply offline.

| Command | What it does |
|---|---|
| `npm run dev:game` | Play the game in the dev server |
| `npm run build:game` | Build the game into `dist-game/` with only the assets it uses |
| `npm test` / `npm run test:e2e` | Unit tests (Vitest) / browser tests (Playwright) |
| `npm run deploy:game` | Publish the game to Cloudflare Workers (`npx wrangler login` once) |
| `npm run deploy:ai` | Deploy the HUB assistant Worker |

<details>
<summary><b>Asset pipeline commands</b></summary>

<br>

| Command | Purpose |
| --- | --- |
| `npm run preview:app` | Standalone isometric 3D asset previewer |
| `npm run kiln -- <args>` | Run the workspace-pinned Kiln CLI |
| `npm run kiln:status` / `kiln:view` | Kiln capabilities and GPU render service / Live Review dashboard |
| `npm run kiln:check` / `kiln:repair` | Check or repair Kiln workspace paths after moving machines |
| `npm run style:crops` / `style:sync` | Regenerate style crops / sync `src/style/tokens.json` into Kiln |
| `npm run catalog:list` | List cataloged assets, statuses and Gate 1/2 approvals |
| `npm run catalog:add -- ...` | Register a new planned asset |
| `npm run catalog:status -- ...` | Update an asset's status and attach a reference or revision |
| `npm run catalog:approve-ref -- ...` / `catalog:reject-ref -- ...` | Record a Gate 1 decision against an exact reference SHA-256 |
| `npm run catalog:approve-model -- ...` | Record Gate 2 approval against an exact model revision |
| `npm run asset:export -- ...` | Export a raw GLB from Kiln into `assets/exports/` |
| `npm run asset:optimize -- <in> <out>` | Optimize a GLB with glTF Transform + Meshopt |
| `npm run asset:ingest -- <id>` | Publish an approved revision to the runtime manifest |
| `npm run asset:import-pack -- ...` | Stage a local asset pack GLB/glTF for Gate 2 review |
| `npm run asset:list` / `asset:remove` / `asset:inspect -- <glb>` | Manage and inspect runtime manifest entries |
| `npm run pipeline:validate` | Validate tokens, style sync, catalog, approvals, GLBs and portability |

</details>

---

## Project map

```text
src/game/        the game: scene, simulation, code runtime, UI, HUB client, chapters and library
ai-server/       HUB, the AI tutor (FastAPI + LangGraph), deployed as a Python Worker
shared/          protocol and tool definitions shared by the game and HUB
src/previewer/   standalone 3D asset previewer
assets/          asset catalog, briefs, references, Kiln sources and renders
public/models/   optimized GLBs used by the game
trailer/         Remotion trailer and the build scripts for the demo video
docs/            design, production, style and tech documentation
```

## Documentation

- **Game design:** [`docs/design/GAME_DESIGN_PLAN.md`](docs/design/GAME_DESIGN_PLAN.md)
- **Architecture:** [`docs/tech/ARCHITECTURE.md`](docs/tech/ARCHITECTURE.md), with the stack in [`docs/tech/TECH_STACK.md`](docs/tech/TECH_STACK.md)
- **AI tutor plan:** [`docs/tech/ai-assistant`](docs/tech/ai-assistant/README.md)
- **Visual style:** [`docs/style/VISUAL_STYLE_LOCK.md`](docs/style/VISUAL_STYLE_LOCK.md) and [`docs/style/STYLE_GUIDE.md`](docs/style/STYLE_GUIDE.md)
- **Asset pipeline & approvals:** [`docs/pipeline/ASSET_PIPELINE.md`](docs/pipeline/ASSET_PIPELINE.md)
- **Kiln setup:** [`docs/tech/kiln.md`](docs/tech/kiln.md)

---

<div align="center">

**REBOOT**, built for the AI Summit 2026 Hackathon.

[Play it](https://reboot-game.3mora-tech.workers.dev/) · [Watch the demo](https://youtu.be/527m196pvR4)

</div>
