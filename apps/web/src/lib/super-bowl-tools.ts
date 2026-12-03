/** Utilities for the free Super Bowl LXI Squares Generator and Party Prop Bet Sheet. */

export const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function shuffleDigits(random: () => number = Math.random): number[] {
  const arr = [...DIGITS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export interface SquaresPayoutSplit {
  q1: number;
  half: number;
  q3: number;
  final: number;
}

export function calculateSquaresPayouts(pricePerSquare: number, claimedCount: number, split: SquaresPayoutSplit = { q1: 20, half: 20, q3: 20, final: 40 }) {
  const safePrice = Number.isFinite(pricePerSquare) && pricePerSquare > 0 ? pricePerSquare : 0;
  const totalPot = Math.round(safePrice * 100 * 100) / 100;
  const collected = Math.round(safePrice * Math.min(100, Math.max(0, claimedCount)) * 100) / 100;
  const sum = split.q1 + split.half + split.q3 + split.final || 100;
  return {
    totalPot,
    collected,
    q1: Math.round((totalPot * split.q1) / sum * 100) / 100,
    half: Math.round((totalPot * split.half) / sum * 100) / 100,
    q3: Math.round((totalPot * split.q3) / sum * 100) / 100,
    final: Math.round((totalPot * split.final) / sum * 100) / 100,
  };
}

export interface SquaresShareState {
  topTeam: string;
  leftTeam: string;
  topDigits: Array<number | null>;
  leftDigits: Array<number | null>;
  cells: string[]; // length 100
  price: number;
}

export function encodeSquaresState(state: SquaresShareState): string {
  const compact = {
    t: state.topTeam.slice(0, 32),
    l: state.leftTeam.slice(0, 32),
    td: state.topDigits,
    ld: state.leftDigits,
    p: state.price,
    // Store only non-empty cells as [index, name] pairs to keep URLs short
    c: state.cells.map((name, index) => [index, name.trim().slice(0, 20)] as const).filter(([, name]) => name.length > 0),
  };
  const json = JSON.stringify(compact);
  if (typeof window !== "undefined") {
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  return Buffer.from(json, "utf8").toString("base64url");
}

export function decodeSquaresState(encoded: string): SquaresShareState | null {
  try {
    if (!encoded || encoded.length > 8000) return null;
    let json: string;
    if (typeof window !== "undefined") {
      const padded = encoded.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((encoded.length + 3) % 4);
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    } else {
      json = Buffer.from(encoded, "base64url").toString("utf8");
    }
    const raw = JSON.parse(json) as {
      t?: unknown;
      l?: unknown;
      td?: unknown;
      ld?: unknown;
      p?: unknown;
      c?: unknown;
    };
    const validDigits = (arr: unknown): Array<number | null> =>
      Array.isArray(arr) && arr.length === 10
        ? arr.map((v) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 9 ? v : null))
        : Array(10).fill(null);
    const cells = Array<string>(100).fill("");
    if (Array.isArray(raw.c)) {
      for (const entry of raw.c) {
        if (Array.isArray(entry) && typeof entry[0] === "number" && entry[0] >= 0 && entry[0] < 100 && typeof entry[1] === "string") {
          cells[entry[0]] = entry[1].slice(0, 20);
        }
      }
    }
    return {
      topTeam: typeof raw.t === "string" && raw.t.trim() ? raw.t.slice(0, 32) : "AFC Champion",
      leftTeam: typeof raw.l === "string" && raw.l.trim() ? raw.l.slice(0, 32) : "NFC Champion",
      topDigits: validDigits(raw.td),
      leftDigits: validDigits(raw.ld),
      price: typeof raw.p === "number" && Number.isFinite(raw.p) && raw.p >= 0 && raw.p <= 10_000 ? raw.p : 10,
      cells,
    };
  } catch {
    return null;
  }
}

export interface PartyPropItem {
  id: string;
  category: "Pre-Game" | "Game Action" | "Halftime & Broadcast" | "Post-Game";
  question: string;
  options: string[];
  points: number;
}

export const SUPER_BOWL_PARTY_PROPS: PartyPropItem[] = [
  { id: "coin-toss", category: "Pre-Game", question: "Opening coin toss result", options: ["Heads", "Tails"], points: 1 },
  { id: "coin-toss-winner", category: "Pre-Game", question: "Team that wins the coin toss also wins the game?", options: ["Yes", "No"], points: 1 },
  { id: "anthem-length", category: "Pre-Game", question: "National Anthem length", options: ["Over 2:00", "Under 2:00"], points: 1 },
  { id: "first-score-type", category: "Game Action", question: "First scoring play of Super Bowl LXI", options: ["Touchdown", "Field Goal", "Safety"], points: 2 },
  { id: "first-score-team", category: "Game Action", question: "Which conference scores first?", options: ["AFC Champion", "NFC Champion"], points: 1 },
  { id: "first-td-type", category: "Game Action", question: "First touchdown of the game", options: ["Passing TD", "Rushing TD", "Defense / Special Teams"], points: 2 },
  { id: "total-points", category: "Game Action", question: "Combined final score (Over/Under 48.5)", options: ["Over 48.5", "Under 48.5"], points: 1 },
  { id: "lead-changes", category: "Game Action", question: "Will the game go to overtime?", options: ["Yes (OT)", "No (Regulation)"], points: 2 },
  { id: "two-point", category: "Game Action", question: "Will either team attempt a 2-point conversion?", options: ["Yes", "No"], points: 1 },
  { id: "turnover", category: "Game Action", question: "First turnover of the game", options: ["Interception", "Fumble", "No Turnovers"], points: 2 },
  { id: "missed-kick", category: "Game Action", question: "Will any field goal or extra point be missed?", options: ["Yes", "No"], points: 1 },
  { id: "longest-td", category: "Game Action", question: "Longest touchdown of the game", options: ["Over 35.5 yards", "Under 35.5 yards"], points: 1 },
  { id: "halftime-leader", category: "Halftime & Broadcast", question: "Team leading at halftime", options: ["AFC Champion", "NFC Champion", "Tied"], points: 1 },
  { id: "halftime-guests", category: "Halftime & Broadcast", question: "Special guest appearance during Halftime Show?", options: ["Yes", "No"], points: 1 },
  { id: "first-commercial", category: "Halftime & Broadcast", question: "First ad category after kickoff", options: ["Beverage / Beer", "Auto / EV", "Tech / AI", "Other"], points: 1 },
  { id: "qb-rushing", category: "Game Action", question: "Will either starting QB score a rushing TD?", options: ["Yes", "No"], points: 2 },
  { id: "final-digit", category: "Game Action", question: "Combined final score is Odd or Even?", options: ["Odd", "Even"], points: 1 },
  { id: "gatorade-color", category: "Post-Game", question: "Gatorade bath color poured on the winning coach", options: ["Purple / Blue", "Orange", "Yellow / Lime", "Red / Clear / None"], points: 3 },
  { id: "mvp-position", category: "Post-Game", question: "Position of the Super Bowl LXI MVP", options: ["Quarterback", "WR / TE", "Running Back", "Defense / Other"], points: 2 },
  { id: "winner", category: "Post-Game", question: "Super Bowl LXI Champion", options: ["AFC Champion", "NFC Champion"], points: 3 },
];
