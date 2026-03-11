# SA Fuel Price Estimate — Claude Code Project Guide

## What This App Does

A Next.js 15 web application that uses multi-agent Claude AI to estimate next month's South African fuel prices.

**How it works:**
1. Five specialist research agents (Claude Haiku 4.5) run live web searches using the `web_search_20260209` server-side tool
2. Each agent focuses on a specific factor: oil price, ZAR/USD rate, BFP/DMRE data, taxes & levies, news & sentiment
3. A lead orchestrator agent (Claude Opus 4.6 with adaptive thinking) synthesises all research into price estimates
4. Everything streams to the browser in real-time via Server-Sent Events (SSE)

**Key files:**
| File | Purpose |
|---|---|
| `src/app/api/estimate/route.ts` | SSE streaming endpoint — runs all agents |
| `src/app/api/market-data/route.ts` | Live Brent crude + ZAR/USD data |
| `src/components/Dashboard.tsx` | Main client component with SSE consumer |
| `src/lib/types.ts` | All TypeScript types |

## Dev Tooling

### Skills (Auto-loaded)
| Skill | File | Purpose |
|---|---|---|
| UI UX Pro Max | `.claude/skills/ui-ux-pro-max.md` | Design systems, components, layouts |
| Nano Banana 2 | `.claude/skills/nano-banana-2.md` | AI image generation via Gemini |
| 21st.dev | `.claude/skills/21st-dev.md` | React UI component asset library |

### MCP Servers
| Server | Config | Purpose |
|---|---|---|
| Google Stitch MCP | `.mcp/config.json` | Connect AI to Stitch UI designs |

## Quick Reference

### Running the App
```bash
cp .env.example .env.local   # then fill in ANTHROPIC_API_KEY
npm install
npm run dev
```

### UI/UX Work
- Use `/ui-ux-pro-max [request]` for design systems and components
- Browse [21st.dev/magic](https://21st.dev/magic) for ready-made components

### Image Generation (Nano Banana 2)
- SDK already in `package.json`: `@google/genai`
- Set `NANOBANANA_API_KEY` in `.env.local`
- Default model: `gemini-3.1-flash-image-preview`

### Google Stitch MCP
- Config: `.mcp/config.json`
- Requires one-time `gcloud auth` setup — see `.mcp/README.md`
- Set `GOOGLE_CLOUD_PROJECT` in `.env.local`

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:
```
ANTHROPIC_API_KEY=       # required — Anthropic console
GOOGLE_CLOUD_PROJECT=    # optional — Google Stitch MCP
NANOBANANA_API_KEY=      # optional — Nano Banana 2 image generation
```

## Stack

- **Framework:** Next.js 15 + React 18
- **Styling:** Tailwind CSS
- **AI Agents:** Anthropic SDK (`@anthropic-ai/sdk`) · Claude Opus 4.6 + Haiku 4.5
- **Web Search:** `web_search_20260209` server-side tool
- **AI Images:** Nano Banana 2 (`@google/genai`)
- **Design Sync:** Google Stitch MCP
- **UI/UX Skill:** UI UX Pro Max (nextlevelbuilder)

## Fuel Price Factors Modelled

1. **International crude oil price** — Brent crude (USD/barrel)
2. **ZAR/USD exchange rate** — Primary monthly movement driver with oil price
3. **Basic Fuel Price (BFP)** — DMRE benchmark import cost
4. **Government taxes & levies** — General Fuel Levy, RAF, Customs & Excise
5. **Wholesale & retail margins** — Regulated cost components
6. **News & sentiment** — AA, OUTA, analyst predictions, supply disruptions
