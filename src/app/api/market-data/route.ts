import { MarketSnapshot } from "@/lib/types";

async function fetchBrentCrude(): Promise<{
  price: number;
  change: number;
} | null> {
  try {
    const res = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/BZ=F?interval=1d&range=5d",
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "application/json",
        },
        next: { revalidate: 300 }, // cache 5 minutes
      }
    );
    if (!res.ok) return null;

    const data = await res.json();
    const closes: number[] =
      data.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? [];

    // Filter out nulls and get last two valid values
    const valid = closes.filter((v) => v != null && !isNaN(v));
    if (valid.length < 2) return null;

    const current = valid[valid.length - 1];
    const previous = valid[valid.length - 2];
    return { price: current, change: current - previous };
  } catch {
    return null;
  }
}

async function fetchZarUsd(): Promise<{
  rate: number;
  change: number;
} | null> {
  try {
    const [currentRes, prevRes] = await Promise.all([
      fetch("https://api.frankfurter.app/latest?from=USD&to=ZAR", {
        next: { revalidate: 300 },
      }),
      fetch(
        `https://api.frankfurter.app/${getPreviousBusinessDay()}?from=USD&to=ZAR`
      ),
    ]);

    if (!currentRes.ok) return null;
    const current = await currentRes.json();
    const rate: number = current.rates?.ZAR;
    if (!rate) return null;

    let prevRate = rate;
    if (prevRes.ok) {
      const prev = await prevRes.json();
      prevRate = prev.rates?.ZAR ?? rate;
    }

    return { rate, change: rate - prevRate };
  } catch {
    return null;
  }
}

function getPreviousBusinessDay(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  // Skip weekend
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() - 1);
  }
  return d.toISOString().split("T")[0];
}

export async function GET() {
  const [brent, zar] = await Promise.all([fetchBrentCrude(), fetchZarUsd()]);

  const snapshot: MarketSnapshot = {
    brentUsd: brent ? parseFloat(brent.price.toFixed(2)) : 0,
    brentChange: brent ? parseFloat(brent.change.toFixed(2)) : 0,
    zarUsd: zar ? parseFloat(zar.rate.toFixed(4)) : 0,
    zarChange: zar ? parseFloat(zar.change.toFixed(4)) : 0,
    timestamp: new Date().toISOString(),
  };

  return Response.json(snapshot, {
    headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate" },
  });
}
