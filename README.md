## Cooking Assistant ("Chef") – Hands‑Free Voice Recipe Guide

Chef is a Next.js + TypeScript voice-driven cooking assistant. Wake it with **"Hi Chef"**, ask for a dish, and progress step‑by‑step through a structured recipe using only your voice. Timers, ingredient replay, and automatic microphone control keep the flow frictionless.

---
### Key Features
- Continuous voice input (Web Speech API) with text fallback input.
- Robust text‑to‑speech queue (flush / sequential speaking) using `speechSynthesis`.
- Automatic mic gating: mic OFF while Chef speaks; ON when speech queue empties.
- Local name & session memory (`localStorage`) for personalized greetings.
- Gemini recipe generation via `POST /api/gemini` with strict JSON contract.
- Invalid dish detection: model must return `INVALID_DISH_NAME` for nonsense → Chef prompts again.
- Structured recipe state: ingredients, ordered steps, timers per step.
- Voice navigation commands: `next`, `repeat`, `pause`, `resume`, `back`, `ingredients`, `restart`, `help`, `quit`.
- Adaptive responsive UI (mobile → desktop) using Tailwind.
- Framer Motion animations for bubbles, ingredients, steps.

---
### Tech Stack
| Layer | Implementation |
|-------|----------------|
| UI / SSR | Next.js 16 (App Router) |
| Styling | Tailwind CSS + custom responsive classes |
| Animations | Framer Motion (progressive enhancement) |
| Voice Input | Web Speech API (`SpeechRecognition`) |
| Voice Output | Web Speech Synthesis (`speechSynthesis`) queue |
| AI / Data | Gemini model via Google Generative Language API |
| State Persistence | `localStorage` (name, recipe, current step) |
| Type Safety | TypeScript interfaces in `components/types.ts` |

### Tech Stack Purpose (Why Each Piece Exists)
| Tool / Package | Version | Purpose / Rationale |
|----------------|---------|---------------------|
| `next` | 16.0.1 | React framework with hybrid SSR/CSR, App Router for simple API route (`/api/gemini`). |
| `react` / `react-dom` | 19.2.0 | Core UI library + DOM bindings. |
| `typescript` | ^5 | Type safety, clear contracts for recipe & conversation phases. |
| `tailwindcss` | ^4.1.17 | Utility‑first responsive styling without manual CSS bloat. |
| `@tailwindcss/postcss` / `postcss` / `autoprefixer` | ^4 / ^8 / ^10 | Modern CSS processing, vendor prefixing. |
| `framer-motion` | ^12.23.24 | Smooth, accessible animations (fade & layout transitions) with minimal code. |
| `eslint` / `eslint-config-next` | ^9 / 16.0.1 | Consistent code quality, Next.js specific lint rules. |
| `@types/*` packages | ^19 / ^20 | Proper TypeScript declaration support for Node & React 19 APIs. |
| Web Speech API | (browser built‑in) | Real‑time speech recognition (wake, commands) & synthesis (Chef speaking). |
| Gemini API | External | Structured recipe generation with strict JSON contract & invalid dish enforcement. |

---
### Environment & System Setup
This guide assumes Windows (PowerShell) but is similar for macOS/Linux.

1. Install Node.js (recommend LTS ≥ 20.x). Verify:
	```powershell
	node -v
	npm -v
	```
2. Clone repository:
	```powershell
	git clone <REPO_URL>
	cd cookin-assistant
	```
3. Install dependencies:
	```powershell
	npm install
	```
4. Create environment file:
	```powershell
	New-Item -Path .env.local -ItemType File -Force
	"$([Environment]::NewLine)GEMINI_API_KEY=YOUR_KEY_HERE" | Out-File .env.local -Encoding UTF8
	```
5. Start development server:
	```powershell
	npm run dev
	```
6. Open `http://localhost:3000` in a supported browser (Chrome recommended for Speech APIs).
7. Speak **"Hi Chef"** to activate.

Optional global installs (not required):
```powershell
npm install -g npm-check-updates
npm install -g typescript
```

Node / npm upgrade check:
```powershell
npm outdated
```

---
### Environment Variables
| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `GEMINI_API_KEY` | Yes (for real model) | Google Generative Language API key enabling recipe generation. | `GEMINI_API_KEY=AIza...` |

If absent → API route returns error; UI falls back to prompting user again after failure.

Never commit real keys: `.gitignore` already excludes `.env*` (except potential future `.env.example`).

---
### NPM Script Command Reference
| Command | Script | Purpose |
|---------|--------|---------|
| `npm run dev` | `next dev` | Starts local dev server with fast HMR & Turbopack. |
| `npm run build` | `next build` | Optimizes & compiles production bundle (tree‑shaking, route manifests). |
| `npm run start` | `next start` | Runs previously built production output. |
| `npm run lint` | `eslint` | Executes ESLint across project (respecting Next config). |

Manual lint with file targeting:
```powershell
npx eslint app/page.tsx
```

Type-check only (no emit):
```powershell
npx tsc --noEmit
```

Add a custom script (example watch type checking) by editing `package.json`:
```json
"scripts": {
  "typecheck": "tsc --noEmit",
  "dev": "next dev"
}
```

---
### Folder Purpose Summary
| Path | Purpose |
|------|---------|
| `app/page.tsx` | Orchestrates conversation state, voice handling, command parsing. |
| `app/api/gemini/route.ts` | Receives dish request, calls Gemini, enforces JSON / invalid dish logic. |
| `app/components/VoiceInput.tsx` | Manages speech recognition lifecycle + fallback text input. |
| `app/components/VoiceOutput.tsx` | Queued speech synthesis; reopens mic when queue ends. |
| `app/components/RecipeDisplay.tsx` | Shows ingredients & steps, triggers timer component. |
| `app/components/Timer.tsx` | Countdown logic with pause/resume signals. |
| `app/components/types.ts` | Central TypeScript interfaces for recipe & phases. |
| `lib/gemini.ts` | `fetchRecipe` client helper; wraps fetch & error surface. |
| `public/` | Static assets placeholder (images, audio output etc.). |
| `tailwind.config.js` | Tailwind engine configuration and theme tokens. |
| `.env.local` | Non-committed environment variables. |
| `.gitignore` | Excludes build artifacts, caches, secrets. |

---
### Architectural Responsibilities (High-Level)
| Concern | Location | Notes |
|---------|----------|-------|
| Wake / Activation | `page.tsx` | Detects wake phrase, transitions to dish/name phases. |
| Command Parsing | `handleResult` in `page.tsx` | Normalizes transcript, matches keywords. |
| Speech Queue | `useVoiceOutput` | Guarantees sequential TTS; triggers mic reopen. |
| Mic Gating | `assistantSay` + `isMutedRef` + `useEffect(isSpeaking)` | Prevents self‑echo loops. |
| Timer Control | `Timer.tsx` + step metadata | Pause/resume/back/next integration. |
| Persistence | `localStorage` usage in `page.tsx` | Name, recipe, current step indexes. |
| Error Recovery | `catch` blocks + user prompts | Invalid dish vs generic failure responses. |
| Styling | Tailwind utilities | Responsive sizing, scroll regions, theming tokens. |
| Animation | Framer Motion wrappers | Non‑blocking layout transitions for steps/ingredients. |

---
### Endpoints
| Endpoint | Method | Body | Response | Notes |
|----------|--------|------|----------|-------|
| `/api/gemini` | POST | `{ dish: string }` | `200` recipe JSON or `400 { error: "INVALID_DISH_NAME" }` | Validates & parses Gemini output. |

Health check (simple):
```powershell
curl -X POST http://localhost:3000/api/gemini -H "Content-Type: application/json" -d '{"dish":"Pizza"}'
```

---
### Updating Dependencies
List outdated:
```powershell
npm outdated
```
Upgrade minor versions:
```powershell
npm update
```
Target a specific package:
```powershell
npm install framer-motion@latest
```

---
### Testing Ideas (Future)
| Type | Example |
|------|---------|
| Unit | Assert command parser routes `"next"` to step increment. |
| Integration | Mock Gemini response & verify ingredient speech order. |
| E2E | Simulated user flow: wake → dish → steps navigation. |

---
### Performance Considerations
- Speech recognition kept continuous only when active; auto-off during TTS prevents CPU waste.
- Minimal re-renders: state segmented (recipe, phase, mic flags) using refs for stable checks.
- Animations lightweight; avoid large image assets for now.

---
### Deployment Notes
| Concern | Recommendation |
|---------|---------------|
| Env keys | Use Vercel / platform secret manager instead of `.env.local`. |
| Caching | Add server-side caching for frequent dishes (Redis). |
| Monitoring | Add logging & APM (e.g., OpenTelemetry) around Gemini latency. |
| Rate Limits | Protect `/api/gemini` (per-IP throttling). |

---
### Maintenance Checklist
| Interval | Task |
|----------|------|
| Weekly | Run `npm outdated`; upgrade non-breaking dependencies. |
| Monthly | Review Gemini prompt quality & invalid dish accuracy. |
| Quarterly | Audit accessibility (contrast, focus states). |
| Pre-Release | Test mic gating across Chrome / Edge / Firefox. |

---
### Uninstall / Cleanup
```powershell
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm install
```

---
### Further Enhancement Suggestions
- Add Mermaid sequence diagrams in README (wake → dish → steps).
- Integrate offline recipe cache using IndexedDB.
- Add server streaming responses (progressive step reveal).


---
### Current Project Structure
```
app/
	layout.tsx            # Root layout / font setup
	page.tsx              # Conversation controller & state machine
	api/
		gemini/route.ts     # Server route calling Gemini & validating JSON
	components/
		VoiceInput.tsx      # SpeechRecognition controller + text input
		VoiceOutput.tsx     # speak() hook with queued synthesis
		RecipeDisplay.tsx   # Ingredients, steps, timers, buttons
		Timer.tsx           # Countdown timer per step
		types.ts            # Core recipe & phase types
		speech.d.ts         # Ambient Web Speech API TS types
lib/
	gemini.ts             # Client fetch helper (fetchRecipe)
public/                 # Static assets
tailwind.config.js       # Tailwind configuration
postcss.config.mjs       # PostCSS pipeline
.env.local               # GEMINI_API_KEY (not committed)
```

---
### Installation & Development
```bash
git clone <repo-url>
cd cookin-assistant
npm install
npm run dev
```
Visit: `http://localhost:3000`

Production build:
```bash
npm run build
npm run start
```

Lint:
```bash
npm run lint
```

---
### Environment Configuration
Create `.env.local`:
```ini
GEMINI_API_KEY=YOUR_KEY_HERE
```
If unset, the API route returns a server error. When a dish is invalid the route returns `400 { error: "INVALID_DISH_NAME" }` and the UI prompts for a valid dish.

---
### Conversation / State Flow
Phases (`ConversationPhase`): `wake` → `askName?` → `askDish` → `fetching` → `ingredients` → `steps`.

1. App mounts, waits for wake phrase.
2. User says **"Hi Chef"** → activation.
3. If name missing → ask name → store & proceed to `askDish`.
4. User dish → `fetching` → Gemini JSON response → validate.
5. Ingredients spoken sequentially; mic opens only after queue completes.
6. Steps loop with timers, commands drive navigation.
7. Abort (`quit` / `finished` / `stop`) resets to `askDish` with a fresh prompt.

Mic behavior: `assistantSay()` sets `isMutedRef` & closes mic. `useVoiceOutput` on queue empty reopens mic. Any transcripts while muted are ignored early in `handleResult`.

---
### Voice Command Reference
| Command | Effect |
|---------|--------|
| `hi chef` | Wake / activate assistant. |
| Dish name (e.g. "Pasta") | Triggers recipe fetch. |
| `ingredients` | Re‑speaks all ingredients. |
| `next` | Advance to next step. |
| `repeat` | Re-speak current step. |
| `back` | Go to previous step. |
| `pause` | Pause active step timer (if any). |
| `resume` | Resume paused timer. |
| `restart` | Restart recipe from step 1. |
| `help` | Speak supported commands. |
| `quit` / `finished` / `stop` | Abort recipe, reset context. |

Extend by adding branches to `handleResult` in `page.tsx`.

---
### `/api/gemini` Contract
Request:
```http
POST /api/gemini
Content-Type: application/json
{ "dish": "Butter Chicken" }
```
Prompt instructs Gemini: return ONLY JSON or `INVALID_DISH_NAME`.

Successful Response (200):
```json
{
	"dish": "Butter Chicken",
	"ingredients": [
		{ "name": "Chicken", "quantity": "500g" }
	],
	"steps": [
		{ "task": "Marinate chicken", "time": "30 minutes" }
	]
}
```
Invalid Dish (400):
```json
{ "error": "INVALID_DISH_NAME" }
```
Validation errors or malformed JSON yield `422` with `{ error, raw }`.

---
### Error Handling Strategy
- Network / API failure: user sees a spoken apology + UI error, phase resets to `askDish`.
- Invalid dish: targeted message asking for a real dish.
- Speech API unavailable: text fallback input and indicator.
- Timer edge cases (pause/resume without timer) yield explanatory hints.

---
### Accessibility & UX
- Live region styling via bubbles for voice vs user messages.
- ARIA labels on mic button; color state (red = active listening, indigo = idle).
- Scrollable panels prevent viewport jump on mobile.
- Responsive font scaling & button widths (full width on small screens).

---
### Responsiveness
Breakpoints adjust:
- Container width (`max-w-xl` → `md:max-w-4xl`).
- Ingredient grid columns (1 → 2 → 3 → 4).
- Step list vertical scroll limits.
- Mic button size & position across small / large screens.

---
### Extensibility Ideas
- Multi‑dish planning / shopping list aggregation.
- Nutritional analysis per ingredient.
- Voice confidence UI overlay.
- Step images / short video clips.
- Internationalization (i18n) for commands & prompts.
- Server‑side caching of popular recipes.

---
### Security & Privacy Considerations
- No personal data leaves the browser except dish text to Gemini.
- `localStorage` only for non‑sensitive state (name, recipe, step).
- Add rate limiting / API key rotation for production.
- Consider sanitizing dish input before embedding into prompt.

---
### Development Scripts
```bash
npm run dev      # Start development server
npm run build    # Compile production bundle
npm run start    # Run production output
npm run lint     # Lint codebase
```

---
### Known Limitations
- Web Speech APIs vary across browsers; best in Chromium.
- Long TTS sequences may still overlap with recognition on some OSes.
- No offline caching of recipe results yet.

---
### Roadmap (Suggested)
1. Real Gemini model integration with error categorization.
2. Persistent user profile (favorites, history) stored server-side.
3. Ingredient scaling (2x / servings input).
4. Multi-language support.
5. Rich media (images per step).
6. Background service worker prefetch of recipe assets.

---
### License / Usage
Internal example application; adapt freely within your organization.

---
### Quick Troubleshooting
| Symptom | Action |
|---------|--------|
| Mic never starts | Check browser supports `SpeechRecognition`; try Chrome. |
| Always "INVALID_DISH_NAME" | Verify dish is culinary; inspect network & API key validity. |
| Speech overlaps input | Confirm `isMutedRef` logic present; restart page. |
| Styling broken | Ensure Tailwind + `globals.css` imported in `layout.tsx`. |

---
### Disclaimer
Recipe data depends on model quality; verify critical cooking steps independently.

Enjoy cooking hands‑free with Chef! 🍳

