# Nano Banana 2 — AI Image Generation

**Model:** `gemini-3.1-flash-image-preview` (Nano Banana 2 default)
**SDK:** `@google/genai` (included in package.json)
**Docs:** [Google AI — Build with Nano Banana 2](https://blog.google/innovation-and-ai/technology/developers-tools/build-with-nano-banana-2/)

## Setup

Set your API key in `.env.local`:
```
NANOBANANA_API_KEY=your-gemini-api-key
```

Get a free API key at [Google AI Studio](https://aistudio.google.com/apikey).

## Quick Start (TypeScript)

```typescript
import { GoogleGenAI, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.NANOBANANA_API_KEY });

const response = await ai.models.generateContent({
  model: "gemini-3.1-flash-image-preview",
  contents: "Generate a fuel price dashboard background, energy/petrol theme",
  config: {
    responseModalities: [Modality.TEXT, Modality.IMAGE],
  },
});

for (const part of response.candidates[0].content.parts) {
  if (part.inlineData) {
    // part.inlineData.data is base64 PNG
    // part.inlineData.mimeType is "image/png"
  }
}
```

## Model Options

| Variable | Model |
|---|---|
| *(default)* | `gemini-3.1-flash-image-preview` — Nano Banana 2 (fastest) |
| `NANOBANANA_MODEL=gemini-3-pro-image-preview` | Nano Banana Pro (highest quality) |
| `NANOBANANA_MODEL=gemini-2.5-flash-image` | Nano Banana 1 |

## Gemini CLI Extension (Optional)

For interactive image generation in the terminal:
```bash
gemini extensions install https://github.com/gemini-cli-extensions/nanobanana
```

Available commands after install: `/generate`, `/edit`, `/icon`, `/pattern`, `/diagram`

## Use Cases for This Project

- Generate hero/background images for fuel price landing page
- Create icons and visual assets for the dashboard
- Generate chart/infographic illustrations
- Produce thumbnail images for fuel station cards
