"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AGENT_META,
  AgentId,
  AgentResult,
  AgentStatus,
  EstimateResult,
  FUEL_LABELS,
  FuelEstimate,
  FuelType,
  MarketSnapshot,
  StreamEvent,
} from "@/lib/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, decimals = 2) {
  return n.toFixed(decimals);
}

function changeColour(change: number) {
  if (change > 0.005) return "text-rose-400";
  if (change < -0.005) return "text-emerald-400";
  return "text-slate-400";
}

function changeBg(change: number) {
  if (change > 0.005) return "bg-rose-500/10 border-rose-500/30 text-rose-400";
  if (change < -0.005)
    return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
  return "bg-slate-700/50 border-slate-600 text-slate-400";
}

function impactBadge(impact: AgentResult["impact"]) {
  switch (impact) {
    case "increase":
      return "bg-rose-500/15 text-rose-400 border border-rose-500/30";
    case "decrease":
      return "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
    case "neutral":
      return "bg-amber-500/15 text-amber-400 border border-amber-500/30";
    default:
      return "bg-slate-700/50 text-slate-400 border border-slate-600";
  }
}

function confidenceBar(confidence: number) {
  const pct = Math.round(confidence * 100);
  let colour = "bg-rose-500";
  if (pct >= 70) colour = "bg-emerald-500";
  else if (pct >= 50) colour = "bg-amber-500";
  return { pct, colour };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MarketTicker({ data }: { data: MarketSnapshot | null }) {
  if (!data || (data.brentUsd === 0 && data.zarUsd === 0)) {
    return (
      <div className="bg-slate-800/60 border-b border-slate-700 px-6 py-2.5 text-slate-500 text-sm text-center">
        Loading market data…
      </div>
    );
  }

  return (
    <div className="bg-slate-800/60 border-b border-slate-700 px-6 py-2.5">
      <div className="max-w-7xl mx-auto flex flex-wrap gap-6 items-center text-sm">
        <span className="text-slate-500 text-xs uppercase tracking-wider font-semibold">
          Live Markets
        </span>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">🛢️ Brent Crude</span>
          <span className="font-mono font-semibold text-slate-100">
            ${fmt(data.brentUsd)}
          </span>
          <span
            className={`text-xs font-mono ${changeColour(data.brentChange)}`}
          >
            {data.brentChange >= 0 ? "+" : ""}
            {fmt(data.brentChange)}/bbl
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">💱 USD/ZAR</span>
          <span className="font-mono font-semibold text-slate-100">
            R{fmt(data.zarUsd, 4)}
          </span>
          <span
            className={`text-xs font-mono ${changeColour(data.zarChange)}`}
          >
            {data.zarChange >= 0 ? "+" : ""}
            {fmt(data.zarChange, 4)}
          </span>
        </div>

        <span className="text-slate-600 text-xs ml-auto">
          Updated {new Date(data.timestamp).toLocaleTimeString("en-ZA")}
        </span>
      </div>
    </div>
  );
}

function EstimateCard({ estimate }: { estimate: FuelEstimate }) {
  const change = estimate.estimatedPrice - estimate.currentPrice;
  const pct = (change / estimate.currentPrice) * 100;
  const { pct: confPct, colour: confColour } = confidenceBar(
    estimate.confidence
  );

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 flex flex-col gap-3 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <p className="text-slate-400 text-sm font-medium leading-tight">
          {FUEL_LABELS[estimate.fuelType]}
        </p>
        <span
          className={`text-xs font-mono px-2 py-0.5 rounded-full border ${changeBg(change)}`}
        >
          {change >= 0 ? "+" : ""}
          {fmt(change)}
        </span>
      </div>

      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-mono font-bold text-slate-100">
            R{fmt(estimate.estimatedPrice)}
            <span className="text-base font-normal text-slate-500">/L</span>
          </p>
          <p className="text-slate-500 text-xs mt-0.5 font-mono">
            was R{fmt(estimate.currentPrice)}/L &nbsp;|&nbsp;
            <span className={changeColour(change)}>
              {pct >= 0 ? "+" : ""}
              {fmt(pct, 1)}%
            </span>
          </p>
        </div>
      </div>

      <div className="text-slate-500 text-xs font-mono">
        Range: R{fmt(estimate.rangeLow)} – R{fmt(estimate.rangeHigh)}
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-slate-500">
          <span>Confidence</span>
          <span>{confPct}%</span>
        </div>
        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-full ${confColour} rounded-full transition-all duration-700`}
            style={{ width: `${confPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function AgentCard({
  agentId,
  status,
  text,
  result,
}: {
  agentId: AgentId;
  status: AgentStatus;
  text: string;
  result?: AgentResult;
}) {
  const meta = AGENT_META[agentId];
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [text]);

  const borderColour = {
    pending: "border-slate-700",
    running: "border-sky-500/60",
    done: "border-emerald-500/50",
    error: "border-rose-500/50",
  }[status];

  return (
    <div
      className={`bg-slate-800 border ${borderColour} rounded-xl p-4 flex flex-col gap-3 transition-colors duration-300`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">{meta.icon}</span>
          <div>
            <p className="text-sm font-semibold text-slate-200">{meta.label}</p>
            <p className="text-xs text-slate-500">{meta.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {status === "running" && (
            <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
          )}
          {status === "done" && (
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
          )}
          {status === "pending" && (
            <span className="h-2 w-2 rounded-full bg-slate-600" />
          )}
          {result && (
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${impactBadge(result.impact)}`}
            >
              {result.impact}
            </span>
          )}
        </div>
      </div>

      {text && (
        <div
          ref={scrollRef}
          className="max-h-40 overflow-y-auto text-xs text-slate-400 leading-relaxed font-mono bg-slate-900/50 rounded-lg p-3 scrollbar-thin"
        >
          {text}
          {status === "running" && (
            <span className="inline-block w-1 h-3 ml-0.5 bg-sky-400 animate-pulse align-middle" />
          )}
        </div>
      )}

      {status === "pending" && !text && (
        <div className="text-xs text-slate-600 italic">Waiting to run…</div>
      )}
    </div>
  );
}

function OrchestratorPanel({
  thinking,
  text,
  running,
}: {
  thinking: string;
  text: string;
  running: boolean;
}) {
  const [showThinking, setShowThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [text]);

  return (
    <div className="bg-slate-800 border border-amber-500/30 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl">🧠</span>
          <div>
            <p className="font-semibold text-amber-300">Lead Analyst</p>
            <p className="text-slate-500 text-xs" id="orchestrator-model-info">
              Lead Analyst · Synthesising all agent data
            </p>
          </div>
        </div>
        {running && (
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400 animate-pulse" />
        )}
        {!running && text && (
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        )}
      </div>

      {thinking && (
        <div>
          <button
            onClick={() => setShowThinking((v) => !v)}
            className="text-xs text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1.5"
          >
            <span
              className={`transition-transform ${showThinking ? "rotate-90" : ""}`}
            >
              ▶
            </span>
            {showThinking ? "Hide" : "Show"} thinking ({thinking.length} chars)
          </button>

          {showThinking && (
            <div className="mt-2 max-h-48 overflow-y-auto text-xs text-slate-500 leading-relaxed font-mono bg-slate-900/60 rounded-lg p-3 italic border border-slate-700/50">
              {thinking}
            </div>
          )}
        </div>
      )}

      {text && (
        <div
          ref={scrollRef}
          className="max-h-96 overflow-y-auto text-sm text-slate-300 leading-relaxed bg-slate-900/40 rounded-lg p-4 whitespace-pre-wrap"
        >
          {text}
          {running && (
            <span className="inline-block w-1.5 h-4 ml-0.5 bg-amber-400 animate-pulse align-middle" />
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

const AGENT_ORDER: AgentId[] = [
  "oil_price",
  "exchange_rate",
  "bfp",
  "taxes_levies",
  "news",
];

// ─── Provider / model config ──────────────────────────────────────────────────

type Provider = "anthropic" | "openai";

interface ModelOption {
  id: string;
  label: string;
  note?: string;
}

interface ModelGroup {
  group: string;
  models: ModelOption[];
}

const OPENAI_MODEL_GROUPS: ModelGroup[] = [
  {
    group: "GPT-5 Series (Latest)",
    models: [
      { id: "gpt-5.4", label: "GPT-5.4", note: "Flagship · Mar 2026" },
      { id: "gpt-5.2", label: "GPT-5.2", note: "Previous frontier" },
      { id: "gpt-5", label: "GPT-5", note: "Base" },
    ],
  },
  {
    group: "o-Series Reasoning",
    models: [
      { id: "o4-mini", label: "o4-mini", note: "Fast reasoning" },
      { id: "o3", label: "o3", note: "Advanced reasoning" },
      { id: "o3-pro", label: "o3-pro", note: "Maximum reasoning" },
    ],
  },
  {
    group: "GPT-4.1 Series",
    models: [
      { id: "gpt-4.1", label: "GPT-4.1", note: "1M context · Best coding" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 Mini", note: "Fast" },
      { id: "gpt-4.1-nano", label: "GPT-4.1 Nano", note: "Most affordable" },
    ],
  },
  {
    group: "GPT-4o Series",
    models: [
      { id: "gpt-4o", label: "GPT-4o", note: "Multimodal flagship" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini", note: "Fast & cheap" },
    ],
  },
];

const DEFAULT_OPENAI_MODEL = "gpt-4o";

// ─── Provider settings bar ────────────────────────────────────────────────────

function ProviderBar({
  provider,
  openaiModel,
  onProviderChange,
  onModelChange,
  disabled,
}: {
  provider: Provider;
  openaiModel: string;
  onProviderChange: (p: Provider) => void;
  onModelChange: (m: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="bg-slate-800/50 border-b border-slate-700/60 px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center gap-4 flex-wrap">
        <span className="text-slate-500 text-xs uppercase tracking-wider font-semibold shrink-0">
          AI Provider
        </span>

        {/* Provider toggle */}
        <div className="flex rounded-lg overflow-hidden border border-slate-700 shrink-0">
          <button
            onClick={() => onProviderChange("anthropic")}
            disabled={disabled}
            className={`px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              provider === "anthropic"
                ? "bg-sky-600 text-white"
                : "bg-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            Anthropic
          </button>
          <button
            onClick={() => onProviderChange("openai")}
            disabled={disabled}
            className={`px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              provider === "openai"
                ? "bg-emerald-600 text-white"
                : "bg-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            OpenAI
          </button>
        </div>

        {/* OpenAI model picker */}
        {provider === "openai" && (
          <select
            value={openaiModel}
            onChange={(e) => onModelChange(e.target.value)}
            disabled={disabled}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-1.5 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            {OPENAI_MODEL_GROUPS.map((g) => (
              <optgroup key={g.group} label={g.group}>
                {g.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                    {m.note ? ` — ${m.note}` : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}

        {/* Info tag */}
        <span className="text-xs text-slate-500 ml-auto">
          {provider === "anthropic"
            ? "Haiku 4.5 research · Opus 4.6 synthesis · Live web search ✓"
            : "Uses model training knowledge · No live web search"}
        </span>
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

type Phase = "idle" | "running" | "done" | "error";

export default function Dashboard() {
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [openaiModel, setOpenaiModel] = useState(DEFAULT_OPENAI_MODEL);
  const [phase, setPhase] = useState<Phase>("idle");
  const [agentStatuses, setAgentStatuses] = useState<
    Record<AgentId, AgentStatus>
  >({
    oil_price: "pending",
    exchange_rate: "pending",
    bfp: "pending",
    taxes_levies: "pending",
    news: "pending",
  });
  const [agentTexts, setAgentTexts] = useState<Record<AgentId, string>>({
    oil_price: "",
    exchange_rate: "",
    bfp: "",
    taxes_levies: "",
    news: "",
  });
  const [agentResults, setAgentResults] = useState<
    Partial<Record<AgentId, AgentResult>>
  >({});
  const [orchestratorRunning, setOrchestratorRunning] = useState(false);
  const [orchestratorThinking, setOrchestratorThinking] = useState("");
  const [orchestratorText, setOrchestratorText] = useState("");
  const [result, setResult] = useState<EstimateResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [marketData, setMarketData] = useState<MarketSnapshot | null>(null);

  // Fetch live market data on mount
  useEffect(() => {
    fetch("/api/market-data")
      .then((r) => r.json())
      .then(setMarketData)
      .catch(() => {});
  }, []);

  const handleEvent = useCallback((event: StreamEvent) => {
    switch (event.type) {
      case "agent_start":
        setAgentStatuses((prev) => ({ ...prev, [event.agentId]: "running" }));
        break;

      case "agent_text":
        setAgentTexts((prev) => ({
          ...prev,
          [event.agentId]: (prev[event.agentId] ?? "") + event.text,
        }));
        break;

      case "agent_done":
        setAgentStatuses((prev) => ({ ...prev, [event.agentId]: "done" }));
        setAgentResults((prev) => ({
          ...prev,
          [event.agentId]: event.result,
        }));
        break;

      case "orchestrator_start":
        setOrchestratorRunning(true);
        break;

      case "orchestrator_thinking":
        setOrchestratorThinking((prev) => prev + event.text);
        break;

      case "orchestrator_text":
        setOrchestratorText((prev) => prev + event.text);
        break;

      case "estimate_done":
        setResult(event.result);
        setOrchestratorRunning(false);
        setPhase("done");
        break;

      case "error":
        setError(event.message);
        setOrchestratorRunning(false);
        setPhase("error");
        break;
    }
  }, []);

  const runAnalysis = useCallback(async () => {
    // Reset state
    setPhase("running");
    setError(null);
    setResult(null);
    setOrchestratorText("");
    setOrchestratorThinking("");
    setOrchestratorRunning(false);
    setAgentTexts({
      oil_price: "",
      exchange_rate: "",
      bfp: "",
      taxes_levies: "",
      news: "",
    });
    setAgentStatuses({
      oil_price: "pending",
      exchange_rate: "pending",
      bfp: "pending",
      taxes_levies: "pending",
      news: "pending",
    });
    setAgentResults({});

    try {
      const params = new URLSearchParams({ provider });
      if (provider === "openai") params.set("model", openaiModel);
      const response = await fetch(`/api/estimate?${params}`);
      if (!response.body) throw new Error("No response body from API");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          if (part.startsWith("data: ")) {
            try {
              const event = JSON.parse(part.slice(6)) as StreamEvent;
              handleEvent(event);
            } catch {
              // Ignore malformed events
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
      setPhase("error");
    }
  }, [handleEvent, provider, openaiModel]);

  const fuelOrder: FuelType[] = [
    "petrol_95_coastal",
    "petrol_95_inland",
    "petrol_93_coastal",
    "diesel_coastal",
  ];

  const estimatesByType = result
    ? Object.fromEntries(result.estimates.map((e) => [e.fuelType, e]))
    : {};

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      {/* ── Header ── */}
      <header className="border-b border-slate-700 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <span>⛽</span> SA Fuel Price Estimator
            </h1>
            <p className="text-slate-500 text-xs mt-0.5">
              Multi-agent AI analysis ·{" "}
              {provider === "anthropic"
                ? "Claude Opus 4.6 + Haiku 4.5"
                : `OpenAI ${openaiModel}`}{" "}
              ·{" "}
              {new Date().toLocaleDateString("en-ZA", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>

          <button
            onClick={runAnalysis}
            disabled={phase === "running"}
            className={`
              flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold
              transition-all duration-200 border
              ${
                phase === "running"
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-400 cursor-not-allowed"
                  : "bg-sky-500 border-sky-600 text-white hover:bg-sky-400 active:scale-95 shadow-lg shadow-sky-500/20"
              }
            `}
          >
            {phase === "running" ? (
              <>
                <span className="h-3 w-3 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                Analysing…
              </>
            ) : (
              <>
                <span>▶</span>
                Run Analysis
              </>
            )}
          </button>
        </div>
      </header>

      {/* ── Market ticker ── */}
      <MarketTicker data={marketData} />

      {/* ── Provider settings ── */}
      <ProviderBar
        provider={provider}
        openaiModel={openaiModel}
        onProviderChange={setProvider}
        onModelChange={setOpenaiModel}
        disabled={phase === "running"}
      />

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-10">
        {/* ── Idle state ── */}
        {phase === "idle" && (
          <div className="text-center py-20 space-y-4">
            <div className="text-6xl">⛽</div>
            <h2 className="text-2xl font-bold text-slate-200">
              SA Fuel Price Estimator
            </h2>
            <p className="text-slate-400 max-w-lg mx-auto">
              Five AI research agents analyse international oil prices, the
              rand/dollar rate, DMRE data, taxes &amp; levies, and market
              sentiment — then a lead analyst synthesises everything into a
              price estimate for next month.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {AGENT_ORDER.map((id) => (
                <span
                  key={id}
                  className="flex items-center gap-1.5 text-sm text-slate-400 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-full"
                >
                  <span>{AGENT_META[id].icon}</span>
                  {AGENT_META[id].label}
                </span>
              ))}
            </div>
            <button
              onClick={runAnalysis}
              className="mt-4 bg-sky-500 hover:bg-sky-400 text-white font-semibold px-8 py-3 rounded-xl transition-colors shadow-lg shadow-sky-500/20"
            >
              Run Analysis →
            </button>
          </div>
        )}

        {/* ── Error ── */}
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-5 text-rose-400 text-sm">
            <p className="font-semibold mb-1">Error</p>
            <p className="font-mono text-xs">{error}</p>
            {(error.includes("ANTHROPIC_API_KEY") ||
              error.includes("OPENAI_API_KEY")) && (
              <p className="mt-2 text-slate-400 text-xs">
                Add your{" "}
                {error.includes("OPENAI_API_KEY") ? "OpenAI" : "Anthropic"} API
                key to{" "}
                <code className="bg-slate-800 px-1 rounded">.env.local</code> —
                see <code>.env.example</code> for the variable name.
              </p>
            )}
          </div>
        )}

        {/* ── Price estimates ── */}
        {result && (
          <section className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-100">
                  Price Estimates — {result.effectiveMonth}
                </h2>
                <p className="text-slate-500 text-xs mt-0.5">
                  Generated {new Date(result.generatedAt).toLocaleString("en-ZA")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {fuelOrder.map((ft) => {
                const est = estimatesByType[ft];
                if (!est) return null;
                return <EstimateCard key={ft} estimate={est} />;
              })}
            </div>

            <p className="text-slate-600 text-xs text-center pt-2">
              AI-generated estimates based on publicly available data. Not
              financial advice. Verify with official DMRE announcements.
            </p>
          </section>
        )}

        {/* ── Research agents ── */}
        {phase !== "idle" && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <span className="text-sky-400">◈</span> Research Agents
              {phase === "running" && (
                <span className="text-sm font-normal text-slate-500">
                  {provider === "anthropic"
                    ? "— running live web searches…"
                    : "— analysing with model knowledge…"}
                </span>
              )}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {AGENT_ORDER.map((id) => (
                <AgentCard
                  key={id}
                  agentId={id}
                  status={agentStatuses[id]}
                  text={agentTexts[id]}
                  result={agentResults[id]}
                />
              ))}
            </div>
          </section>
        )}

        {/* ── Orchestrator ── */}
        {(orchestratorRunning || orchestratorText) && (
          <section className="space-y-4 animate-fade-in">
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <span className="text-amber-400">◈</span> Lead Analyst
            </h2>
            <OrchestratorPanel
              thinking={orchestratorThinking}
              text={orchestratorText}
              running={orchestratorRunning}
            />
          </section>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-800 px-6 py-6 mt-10">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-3 text-xs text-slate-600">
          <span>
            SA Fuel Price Estimator —{" "}
            {provider === "anthropic"
              ? "powered by Claude Opus 4.6"
              : `powered by OpenAI ${openaiModel}`}
          </span>
          <span>
            Agents: oil price · forex · BFP · taxes &amp; levies · news
          </span>
        </div>
      </footer>
    </div>
  );
}
