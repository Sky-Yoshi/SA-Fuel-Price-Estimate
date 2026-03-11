import Anthropic from "@anthropic-ai/sdk";
import {
  AgentId,
  AgentResult,
  EstimateResult,
  FuelEstimate,
  FuelType,
  StreamEvent,
} from "@/lib/types";

// ─── Client ───────────────────────────────────────────────────────────────────

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Static data ──────────────────────────────────────────────────────────────

// Approximate current pump prices — agents will verify/update these
const APPROX_CURRENT: Record<FuelType, number> = {
  petrol_95_coastal: 21.49,
  petrol_95_inland: 22.13,
  petrol_93_coastal: 21.24,
  diesel_coastal: 18.92,
};

// ─── Agent prompts ────────────────────────────────────────────────────────────

const AGENT_PROMPTS: Record<AgentId, string> = {
  oil_price: `Search for the following and report with specific numbers:
1. Current Brent crude oil price (USD per barrel) as of today
2. Brent crude price 30 days ago
3. Month-on-month percentage change
4. Latest OPEC+ production decisions or upcoming meetings
5. US EIA crude inventory levels and trend
6. Key geopolitical risks (Middle East, Russia) affecting supply
7. Global demand outlook (IEA, OPEC monthly reports)

Conclude with: what direction will Brent likely move over the next 30 days and by roughly what percentage? How does this translate to impact on South African fuel prices?`,

  exchange_rate: `Search for the following and report with specific numbers:
1. Current USD/ZAR exchange rate today (rand per dollar)
2. USD/ZAR rate 30 days ago
3. Month-on-month change in percentage
4. SARB's most recent interest rate decision and current repo rate
5. South Africa's latest CPI inflation data
6. Any significant SA political or economic events affecting investor confidence
7. US Federal Reserve interest rate stance and dollar index (DXY) trend

Conclude with: will the rand strengthen or weaken vs the dollar over the next 30 days? By roughly how much? Impact: rand weakness = higher SA fuel prices, rand strength = lower.`,

  bfp: `Search for the following:
1. The most recent DMRE (Department of Mineral Resources and Energy) fuel price announcement for South Africa — what month was it for, and what were the changes?
2. Current official pump prices for 95 ULP petrol (coastal and inland) in South Africa
3. Current official pump price for diesel (0.05% sulphur) in South Africa
4. Any DMRE Basic Fuel Price (BFP) over-recovery or under-recovery — is the current market tracking above or below last month's BFP?
5. The current OPIS/Platts international benchmark price for 95-octane petrol

Report exact rand-per-litre values where found. The BFP component is the primary driver of monthly adjustments.`,

  taxes_levies: `Search for and list with exact values:
1. South Africa General Fuel Levy — current amount in cents per litre (petrol and diesel separately)
2. Road Accident Fund (RAF) levy — current cents per litre
3. Customs & Excise duty on petrol and diesel
4. IP Marker Levy and Petroleum Products Levy amounts
5. Any changes announced in the 2025 or 2026 National Budget affecting fuel levies
6. Wholesale margin and retail margin components (regulated amounts)
7. Total fixed cost component per litre (sum of all non-BFP components)

Note: these are largely fixed month-to-month but any budget changes are important.`,

  news: `Search for recent South African fuel price news and predictions:
1. AA (Automobile Association) South Africa — their latest fuel price prediction for this month or next
2. OUTA (Organisation Undoing Tax Abuse) commentary on fuel prices
3. Major South African news outlets' fuel price predictions (News24, TimesLive, BusinessTech, Daily Maverick)
4. Any refinery outages, port delays, or supply disruptions in South Africa
5. Sasol or Astron Energy operational news
6. Any unusual demand patterns or seasonal factors

Summarise: what is the consensus prediction? Up or down, and by roughly how many cents per litre? Note any analysts who give specific price targets.`,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getNextMonth(): string {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return next.toLocaleDateString("en-ZA", { month: "long", year: "numeric" });
}

function detectImpact(
  text: string
): "increase" | "decrease" | "neutral" | "uncertain" {
  const t = text.toLowerCase();
  const upWords = [
    "increase",
    "higher",
    "rise",
    "rising",
    "up ",
    "upward",
    "more expensive",
    "pressure up",
    "hawkish",
    "weaken",
    "weakening rand",
  ];
  const downWords = [
    "decrease",
    "lower",
    "fall",
    "falling",
    "down ",
    "downward",
    "cheaper",
    "decline",
    "declining",
    "strengthen",
    "strengthening rand",
    "relief",
  ];

  const up = upWords.filter((w) => t.includes(w)).length;
  const dn = downWords.filter((w) => t.includes(w)).length;

  if (up > dn + 1) return "increase";
  if (dn > up + 1) return "decrease";
  if (up === 0 && dn === 0) return "uncertain";
  return "neutral";
}

function parseEstimates(text: string): FuelEstimate[] | null {
  // Match ```json ... ``` block
  const match = text.match(/```json\s*([\s\S]*?)\s*```/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]);
    if (!Array.isArray(parsed.estimates)) return null;
    // Validate each estimate has required fields
    return parsed.estimates.filter(
      (e: Partial<FuelEstimate>) =>
        e.fuelType && e.estimatedPrice && e.estimatedPrice > 0
    ) as FuelEstimate[];
  } catch {
    return null;
  }
}

// ─── Research agent runner ────────────────────────────────────────────────────

async function runResearchAgent(
  agentId: AgentId,
  send: (event: StreamEvent) => void
): Promise<AgentResult> {
  send({ type: "agent_start", agentId });

  let fullText = "";
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: AGENT_PROMPTS[agentId] },
  ];

  // Loop to handle pause_turn from server-side tool limits
  let continueLoop = true;
  while (continueLoop) {
    const stream = client.messages.stream({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tools: [{ type: "web_search_20260209", name: "web_search" } as any],
      messages,
      system:
        "You are a specialist research analyst. Use web search to find current, real-time data. Be concise and always include specific numbers. Never make up data — if you cannot find something, say so.",
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        fullText += event.delta.text;
        send({ type: "agent_text", agentId, text: event.delta.text });
      }
    }

    const final = await stream.finalMessage();

    if (final.stop_reason === "pause_turn") {
      // Server-side tool hit iteration limit — re-send to continue
      messages.push({ role: "assistant", content: final.content });
    } else {
      continueLoop = false;
    }
  }

  const result: AgentResult = {
    agentId,
    summary: fullText,
    impact: detectImpact(fullText),
  };

  send({ type: "agent_done", agentId, result });
  return result;
}

// ─── Orchestrator ─────────────────────────────────────────────────────────────

async function runOrchestrator(
  agentResults: AgentResult[],
  send: (event: StreamEvent) => void
): Promise<EstimateResult> {
  send({ type: "orchestrator_start" });

  const agentSummaries = agentResults
    .map(
      (r) =>
        `## ${r.agentId.replace("_", " ").toUpperCase()} AGENT\nPredicted impact: ${r.impact.toUpperCase()}\n\n${r.summary}`
    )
    .join("\n\n---\n\n");

  const nextMonth = getNextMonth();

  const prompt = `You are South Africa's lead fuel price analyst.

Five specialist research agents have gathered current market intelligence. Synthesise their findings to produce accurate fuel price estimates for ${nextMonth}.

## Current Approximate Pump Prices (verify against BFP agent data)
- 95 ULP Coastal: R${APPROX_CURRENT.petrol_95_coastal}/L
- 95 ULP Inland: R${APPROX_CURRENT.petrol_95_inland}/L
- 93 ULP Coastal: R${APPROX_CURRENT.petrol_93_coastal}/L
- Diesel 0.05%S Coastal: R${APPROX_CURRENT.diesel_coastal}/L

Note: The inland 95 ULP price is typically ~R0.64/L higher than coastal due to transport costs.

## South Africa DMRE Pricing Methodology
The pump price = Basic Fuel Price (BFP) + fixed levies + margins.
- BFP is the main variable — it changes monthly based on international oil prices and ZAR/USD rate
- Fixed components (taxes, levies, margins) total approximately R10–12/L and change rarely
- To estimate next month: calculate the expected BFP change (oil price × ZAR/USD) and apply it to the current price

## Agent Research Reports

${agentSummaries}

## Your Task

Provide a complete analysis with the following sections:

### 1. Executive Summary
2–3 sentences covering the overall fuel price outlook for ${nextMonth}.

### 2. Key Drivers
Ranked list of the 3–4 most important factors influencing next month's price.

### 3. BFP Movement Estimate
Based on oil price and exchange rate data: estimate the Basic Fuel Price change in cents/litre (positive = increase, negative = decrease).

### 4. Price Estimates

Output EXACTLY this JSON block with your completed estimates. Replace ALL zero values with your calculated estimates:

\`\`\`json
{
  "estimates": [
    {
      "fuelType": "petrol_95_coastal",
      "currentPrice": ${APPROX_CURRENT.petrol_95_coastal},
      "estimatedPrice": 0.00,
      "rangeLow": 0.00,
      "rangeHigh": 0.00,
      "confidence": 0.0
    },
    {
      "fuelType": "petrol_95_inland",
      "currentPrice": ${APPROX_CURRENT.petrol_95_inland},
      "estimatedPrice": 0.00,
      "rangeLow": 0.00,
      "rangeHigh": 0.00,
      "confidence": 0.0
    },
    {
      "fuelType": "petrol_93_coastal",
      "currentPrice": ${APPROX_CURRENT.petrol_93_coastal},
      "estimatedPrice": 0.00,
      "rangeLow": 0.00,
      "rangeHigh": 0.00,
      "confidence": 0.0
    },
    {
      "fuelType": "diesel_coastal",
      "currentPrice": ${APPROX_CURRENT.diesel_coastal},
      "estimatedPrice": 0.00,
      "rangeLow": 0.00,
      "rangeHigh": 0.00,
      "confidence": 0.0
    }
  ]
}
\`\`\`

- estimatedPrice: your best single estimate in R/L (e.g., 21.85)
- rangeLow / rangeHigh: plausible range in R/L
- confidence: 0.0 (low) to 1.0 (high certainty)

### 5. Risk Factors
What could cause the actual price to differ significantly from this estimate?`;

  let analysisText = "";
  let thinkingText = "";

  const stream = client.messages.stream({
    model: "claude-opus-4-6",
    max_tokens: 4096,
    thinking: { type: "adaptive" },
    messages: [{ role: "user", content: prompt }],
    system:
      "You are South Africa's most precise fuel price analyst. You apply the DMRE pricing methodology rigorously. You always output the complete JSON block with all four fuel types filled in with well-reasoned estimates based on the research provided. Never leave placeholder zeros — always calculate real estimates.",
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta") {
      if (event.delta.type === "thinking_delta") {
        thinkingText += event.delta.thinking;
        send({ type: "orchestrator_thinking", text: event.delta.thinking });
      } else if (event.delta.type === "text_delta") {
        analysisText += event.delta.text;
        send({ type: "orchestrator_text", text: event.delta.text });
      }
    }
  }

  const parsedEstimates = parseEstimates(analysisText);

  // Fallback: use approx current prices if parsing fails
  const fallback: FuelEstimate[] = (
    Object.keys(APPROX_CURRENT) as FuelType[]
  ).map((ft) => ({
    fuelType: ft,
    currentPrice: APPROX_CURRENT[ft],
    estimatedPrice: APPROX_CURRENT[ft],
    rangeLow: parseFloat((APPROX_CURRENT[ft] * 0.97).toFixed(2)),
    rangeHigh: parseFloat((APPROX_CURRENT[ft] * 1.03).toFixed(2)),
    confidence: 0.4,
  }));

  const result: EstimateResult = {
    estimates: parsedEstimates ?? fallback,
    agentResults,
    analysis: analysisText,
    thinking: thinkingText || undefined,
    effectiveMonth: nextMonth,
    generatedAt: new Date().toISOString(),
  };

  send({ type: "estimate_done", result });
  return result;
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function GET() {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to .env.local." },
      { status: 500 }
    );
  }

  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      const send = (event: StreamEvent) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      };

      try {
        const agentResults: AgentResult[] = [];
        const agentOrder: AgentId[] = [
          "oil_price",
          "exchange_rate",
          "bfp",
          "taxes_levies",
          "news",
        ];

        // Run research agents sequentially so web searches don't conflict
        for (const agentId of agentOrder) {
          const result = await runResearchAgent(agentId, send);
          agentResults.push(result);
        }

        // Orchestrator synthesises all agent outputs
        await runOrchestrator(agentResults, send);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "An unexpected error occurred";
        const send = (event: StreamEvent) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        };
        send({ type: "error", message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
