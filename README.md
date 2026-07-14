# Clean Tech Summer Wardrobe Agent

A privacy-conscious wardrobe shopping decision agent. It combines an Ark Agent Plan judgment with a deterministic local fallback, evaluates a product against scenario, comfort, wardrobe coverage and budget, ranks purchase priority, and keeps the original Clean Tech Summer guide as its rule base.

## Product Behavior

- Accepts a product description or a link containing recognizable product terms.
- Adjusts scores using the selected scenario, comfort preference and product price range.
- Keeps a removable local wardrobe memory and includes those item names as constraints in the next online judgment.
- Stores up to six recent decisions locally for one-click replay without a database or account.
- Maintains a removable, reorderable-by-scenario shopping queue with a configurable budget cap.
- Stores shopping-list, wardrobe, budget and history state in local browser storage. A judgment request sends the current product, selected preferences, shopping-list names and wardrobe names to Ark Agent Plan through a same-origin Cloudflare Pages Function.
- Keeps the Ark API key in an encrypted Cloudflare secret and falls back to local rules when the provider is unavailable.
- Exports a plain-text decision summary with evidence, alternatives and budget context.
- Includes an AnyCap-produced brand visual, lightweight six-second promo film, and editable Agent workflow diagram without adding third-party runtime dependencies.

The product thesis, success metrics, cost boundary and deliberate non-goals are documented in `docs/PRODUCT-VALUE.md`.

## Architecture

- `decision-core.js`: pure product recognition, score adjustment, budget, wardrobe and history logic.
- `script.js`: DOM rendering, local persistence, interactions and online/local provider orchestration.
- `functions/api/agent.js`: same-origin validated Ark Agent Plan proxy with no-store responses and burst protection.
- `scripts/`: build contract, pure-logic tests, Function tests and HTTP deployment smoke tests.

## AnyCap Media

The campaign source files live in `assets/2026-07-13-anycap-campaign/`. The editable workflow source is `design/agent-plan-flow.mmd`, with the saved Excalidraw document beside its snapshot. Runtime derivatives live in `assets/optimized/` and remain below the site's 1 MB per-asset budget.

Models selected for this production pass:

- Image: `nano-banana-2`, 16:9 at 2K.
- Video: `seedance-2-fast`, image-to-video at 720p, 24 fps, 6 seconds, no generated audio.
- Diagram: `anycap draw`, initialized from Mermaid and saved as editable Excalidraw.

The video is normalized for web delivery with H.264, `yuv420p`, no audio track, and MP4 fast start. Run `npm run optimize:images` after changing image sources; preserve the generated source media and commit only the optimized derivatives needed by the page.

## Local Commands

```powershell
npm run optimize:images
npm test
npm run check
npm run test:core
npm run test:agent
npm run test:agent:live
npm run deploy:test
npm run deploy:cloudflare
npm run dev
npm run serve
```

- `optimize:images` generates lightweight runtime JPG assets from the source PNGs.
- `check` validates local asset references, JavaScript syntax, deployment headers, and runtime asset size.
- `test:core` verifies product resolution, score adjustments, budget math, wardrobe constraints, history migration and export summaries.
- `test:agent` verifies the Pages Function contract, origin guard, Ark proxy request and model-output normalization without using the live key.
- `test:agent:live` performs one real Agent Plan inference using `ARK_AGENT_PLAN_API_KEY` or the existing `OPENCLAW_AGENT_PLAN_API_KEY` environment variable.
- `deploy:test` starts the static server on a random local port and smoke-tests the deployed HTTP surface.
- `deploy:cloudflare` builds `dist/` and uploads it to the `clean-tech-summer-agent` Cloudflare Pages project.
- `dev` runs the built site and `/api/agent` through Wrangler Pages development mode. Put a local-only `ARK_AGENT_PLAN_API_KEY` in `.dev.vars` when live local inference is needed.
- `serve` runs the local static site at `http://127.0.0.1:4173/`.

## Deployment

Deploy `dist/` as the static output. `wrangler.jsonc` pins the Pages project name, output directory, Agent Plan endpoint, the low-latency `doubao-seed-2.0-lite` model, and compatibility date. Before the first production deployment, set the encrypted secret:

```powershell
$env:OPENCLAW_AGENT_PLAN_API_KEY | npx --yes wrangler@4.110.0 pages secret put ARK_AGENT_PLAN_API_KEY --project-name clean-tech-summer-agent
```

If Wrangler cannot auto-discover the account from the API token, set `CLOUDFLARE_ACCOUNT_ID` before running `npm run deploy:cloudflare`.

The production domain is `https://style.rxcloud.group/`. `_routes.json` limits Function invocation to `/api/*`, so normal page and asset traffic remains on free static Pages delivery. Agent calls count against the Workers Free request allowance; the function also applies same-origin checks, strict input/output validation, an 8-request/5-minute edge burst guard, and no-store responses.
