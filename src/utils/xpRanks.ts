export interface RankInfo {
  tier: number;
  name: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
}

const RANKS = [
  { tier: 1, name: 'Iron Novice', minXp: 0 },
  { tier: 2, name: 'Bronze Challenger', minXp: 500 },
  { tier: 3, name: 'Steel Lifter', minXp: 1500 },
  { tier: 4, name: 'Titanium Vanguard', minXp: 3500 },
  { tier: 5, name: 'Titan Athlete', minXp: 7000 },
];

export function computeRankInfo(xp: number): RankInfo {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  let current = RANKS[0];
  let next: typeof RANKS[number] | null = RANKS[1];

  for (let i = 0; i < RANKS.length; i++) {
    if (safeXp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      tier: current.tier,
      name: current.name,
      minXp: current.minXp,
      nextXp: null,
      progressPct: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = safeXp - current.minXp;
  const progressPct = Math.min(100, Math.max(4, Math.round((gained / span) * 100)));

  return {
    tier: current.tier,
    name: current.name,
    minXp: current.minXp,
    nextXp: next.minXp,
    progressPct,
  };
}
