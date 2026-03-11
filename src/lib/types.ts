// ─── Fuel types ──────────────────────────────────────────────────────────────

export type FuelType =
  | "petrol_95_coastal"
  | "petrol_95_inland"
  | "petrol_93_coastal"
  | "diesel_coastal";

export const FUEL_LABELS: Record<FuelType, string> = {
  petrol_95_coastal: "95 Unleaded — Coastal",
  petrol_95_inland: "95 Unleaded — Inland",
  petrol_93_coastal: "93 Unleaded — Coastal",
  diesel_coastal: "Diesel 0.05%S — Coastal",
};

// ─── Agent types ──────────────────────────────────────────────────────────────

export type AgentId =
  | "oil_price"
  | "exchange_rate"
  | "bfp"
  | "taxes_levies"
  | "news";

export const AGENT_META: Record<
  AgentId,
  { label: string; icon: string; description: string }
> = {
  oil_price: {
    label: "Crude Oil Monitor",
    icon: "🛢️",
    description: "Brent crude price & OPEC signals",
  },
  exchange_rate: {
    label: "Forex Analyst",
    icon: "💱",
    description: "ZAR/USD trends & SARB policy",
  },
  bfp: {
    label: "BFP Tracker",
    icon: "📊",
    description: "Basic Fuel Price & DMRE data",
  },
  taxes_levies: {
    label: "Tax Monitor",
    icon: "🏛️",
    description: "Levies, RAF & budget changes",
  },
  news: {
    label: "Sentiment Analyst",
    icon: "📰",
    description: "AA, OUTA & analyst predictions",
  },
};

export type AgentStatus = "pending" | "running" | "done" | "error";

export interface AgentResult {
  agentId: AgentId;
  summary: string;
  impact: "increase" | "decrease" | "neutral" | "uncertain";
}

// ─── Estimate types ───────────────────────────────────────────────────────────

export interface FuelEstimate {
  fuelType: FuelType;
  currentPrice: number;
  estimatedPrice: number;
  rangeLow: number;
  rangeHigh: number;
  confidence: number; // 0–1
}

export interface EstimateResult {
  estimates: FuelEstimate[];
  agentResults: AgentResult[];
  analysis: string;
  thinking?: string;
  effectiveMonth: string;
  generatedAt: string;
}

// ─── Market data ──────────────────────────────────────────────────────────────

export interface MarketSnapshot {
  brentUsd: number;
  brentChange: number;
  zarUsd: number;
  zarChange: number;
  timestamp: string;
}

// ─── SSE stream events ────────────────────────────────────────────────────────

export type StreamEvent =
  | { type: "agent_start"; agentId: AgentId }
  | { type: "agent_text"; agentId: AgentId; text: string }
  | { type: "agent_done"; agentId: AgentId; result: AgentResult }
  | { type: "orchestrator_start" }
  | { type: "orchestrator_thinking"; text: string }
  | { type: "orchestrator_text"; text: string }
  | { type: "estimate_done"; result: EstimateResult }
  | { type: "error"; message: string };
