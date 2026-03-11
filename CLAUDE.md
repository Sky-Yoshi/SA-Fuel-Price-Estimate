# SA Fuel Price Estimate — Claude Code Project Guide

## Dev Tooling

This project has the following tools pre-configured for Claude Code:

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

### UI/UX Work
- Use `/ui-ux-pro-max [request]` for design systems and components
- Browse [21st.dev/magic](https://21st.dev/magic) for ready-made components
- Run `uipro init --ai claude` if re-initialising the skill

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
GOOGLE_CLOUD_PROJECT=
NANOBANANA_API_KEY=
```

## Stack

- **Framework:** Next.js 15 + React 18
- **Styling:** Tailwind CSS + shadcn/ui
- **Components:** 21st.dev registry
- **AI Images:** Nano Banana 2 (`@google/genai`)
- **Design Sync:** Google Stitch MCP
- **UI/UX Skill:** UI UX Pro Max (nextlevelbuilder)
