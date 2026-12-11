import {
  Match,
  MatchPlan,
  OddRule,
  PairingFormat,
  Player,
  PlayerStanding,
  Round,
} from '../types/club';

interface PartitionResult {
  d: number;
  t: number;
  pistes: number;
}

function partitionEven(m: number, maxPistes: number, format: PairingFormat): PartitionResult | null {
  if (m < 4 || m % 2 !== 0) return null;
  const solutions: PartitionResult[] = [];

  for (let t = 0; t * 6 <= m; t++) {
    const rem = m - t * 6;
    if (rem % 4 === 0) {
      const d = rem / 4;
      if (d + t <= maxPistes) {
        solutions.push({ d, t, pistes: d + t });
      }
    }
  }

  if (solutions.length === 0) return null;

  if (format === 'doubles') {
    solutions.sort((a, b) => b.d - a.d);
  } else if (format === 'triples') {
    solutions.sort((a, b) => b.t - a.t);
  } else {
    solutions.sort((a, b) => Math.abs(a.d - a.t) - Math.abs(b.d - b.t) || b.d - a.d);
  }
  return solutions[0];
}

export function computeMatchPlan(
  checkedCount: number,
  maxPistes: number,
  format: PairingFormat,
  oddRule: OddRule
): MatchPlan {
  if (checkedCount < 4) {
    return { valid: false, reason: 'Need at least 4 checked-in players to start a round.' };
  }

  const maxCapacity = format === 'doubles' ? maxPistes * 4 : maxPistes * 6;
  const targetPlaying = Math.min(checkedCount, maxCapacity);

  for (let n = targetPlaying; n >= 4; n--) {
    if (n % 2 === 0) {
      const part = partitionEven(n, maxPistes, format);
      if (part) {
        return {
          valid: true,
          playingCount: n,
          byeCount: checkedCount - n,
          doubles: part.d,
          triples: part.t,
          threeVsTwo: 0,
          pistesUsed: part.pistes,
        };
      }
    } else if (oddRule === '3v2' && n >= 5 && maxPistes >= 1) {
      const rem = n - 5;
      if (rem === 0) {
        return {
          valid: true,
          playingCount: 5,
          byeCount: checkedCount - 5,
          doubles: 0,
          triples: 0,
          threeVsTwo: 1,
          pistesUsed: 1,
        };
      }
      const part = partitionEven(rem, maxPistes - 1, format);
      if (part) {
        return {
          valid: true,
          playingCount: n,
          byeCount: checkedCount - n,
          doubles: part.d,
          triples: part.t,
          threeVsTwo: 1,
          pistesUsed: part.pistes + 1,
        };
      }
    }
  }

  return { valid: false, reason: 'Not enough available pistes for the selected format.' };
}

function buildPairHistory(roundsToScan: Round[]) {
  const teammates: Record<string, Record<string, number>> = {};
  const opponents: Record<string, Record<string, number>> = {};
  const byes: Record<string, number> = {};

  const addPair = (map: Record<string, Record<string, number>>, a: string, b: string) => {
    if (!map[a]) map[a] = {};
    map[a][b] = (map[a][b] || 0) + 1;
  };

  roundsToScan.forEach((round) => {
    (round.byes || []).forEach((id) => {
      byes[id] = (byes[id] || 0) + 1;
    });

    round.matches.forEach((m) => {
      for (let i = 0; i < m.teamA.length; i++) {
        for (let j = i + 1; j < m.teamA.length; j++) {
          addPair(teammates, m.teamA[i], m.teamA[j]);
          addPair(teammates, m.teamA[j], m.teamA[i]);
        }
      }
      for (let i = 0; i < m.teamB.length; i++) {
        for (let j = i + 1; j < m.teamB.length; j++) {
          addPair(teammates, m.teamB[i], m.teamB[j]);
          addPair(teammates, m.teamB[j], m.teamB[i]);
        }
      }
      m.teamA.forEach((a) => {
        m.teamB.forEach((b) => {
          addPair(opponents, a, b);
          addPair(opponents, b, a);
        });
      });
    });
  });

  return { teammates, opponents, byes };
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateRoundPairings(
  players: Player[],
  rounds: Round[],
  pisteCount: number,
  format: PairingFormat,
  oddRule: OddRule,
  ignoreRoundIndex = -1
): { matches: Match[]; byes: string[] } | null {
  const checked = players.filter((p) => p.checkedIn);
  const plan = computeMatchPlan(checked.length, pisteCount, format, oddRule);
  if (!plan.valid) return null;

  const previousRounds = rounds.filter((_, idx) => idx !== ignoreRoundIndex);
  const history = buildPairHistory(previousRounds);

  let activePool = checked.map((p) => p.id);
  let byeIds: string[] = [];

  if ((plan.byeCount || 0) > 0) {
    const sortedByByes = shuffleArray(activePool).sort(
      (a, b) => (history.byes[a] || 0) - (history.byes[b] || 0)
    );
    byeIds = sortedByByes.slice(0, plan.byeCount);
    activePool = sortedByByes.slice(plan.byeCount);
  }

  const matchShapes: [number, number][] = [];
  for (let i = 0; i < (plan.triples || 0); i++) matchShapes.push([3, 3]);
  for (let i = 0; i < (plan.doubles || 0); i++) matchShapes.push([2, 2]);
  for (let i = 0; i < (plan.threeVsTwo || 0); i++) matchShapes.push([3, 2]);

  let bestMatches: Match[] | null = null;
  let bestPenalty = Infinity;

  for (let iter = 0; iter < 300; iter++) {
    const shuffled = shuffleArray(activePool);
    let cursor = 0;
    let penalty = 0;
    const candidateMatches: Match[] = [];

    for (let mIdx = 0; mIdx < matchShapes.length; mIdx++) {
      const [sizeA, sizeB] = matchShapes[mIdx];
      const teamA = shuffled.slice(cursor, cursor + sizeA);
      cursor += sizeA;
      const teamB = shuffled.slice(cursor, cursor + sizeB);
      cursor += sizeB;

      let repeatTeammates = 0;
      for (let i = 0; i < teamA.length; i++) {
        for (let j = i + 1; j < teamA.length; j++) {
          const cnt = history.teammates[teamA[i]]?.[teamA[j]] || 0;
          if (cnt > 0) {
            penalty += cnt * 100;
            repeatTeammates += cnt;
          }
        }
      }
      for (let i = 0; i < teamB.length; i++) {
        for (let j = i + 1; j < teamB.length; j++) {
          const cnt = history.teammates[teamB[i]]?.[teamB[j]] || 0;
          if (cnt > 0) {
            penalty += cnt * 100;
            repeatTeammates += cnt;
          }
        }
      }
      teamA.forEach((a) => {
        teamB.forEach((b) => {
          penalty += (history.opponents[a]?.[b] || 0) * 10;
        });
      });

      candidateMatches.push({
        piste: mIdx + 1,
        teamA,
        teamB,
        scoreA: 0,
        scoreB: 0,
        repeatTeammates,
      });
    }

    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMatches = candidateMatches;
      if (penalty === 0) break;
    }
  }

  return bestMatches ? { matches: bestMatches, byes: byeIds } : null;
}

export function computeStandings(players: Player[], rounds: Round[]): PlayerStanding[] {
  const stats: Record<string, PlayerStanding> = {};

  players.forEach((p) => {
    stats[p.id] = {
      id: p.id,
      name: p.name,
      type: p.type,
      played: 0,
      wins: 0,
      pf: 0,
      pa: 0,
      diff: 0,
      sessionFannies: 0,
    };
  });

  rounds.forEach((round) => {
    round.matches.forEach((m) => {
      const sA = Number(m.scoreA) || 0;
      const sB = Number(m.scoreB) || 0;
      if (sA === 0 && sB === 0) return;

      const aWon = sA > sB;
      const bWon = sB > sA;
      const aFanny = sA === 0 && sB === 13;
      const bFanny = sB === 0 && sA === 13;

      m.teamA.forEach((id) => {
        if (!stats[id]) return;
        stats[id].played++;
        if (aWon) stats[id].wins++;
        stats[id].pf += sA;
        stats[id].pa += sB;
        stats[id].diff += sA - sB;
        if (aFanny) stats[id].sessionFannies++;
      });

      m.teamB.forEach((id) => {
        if (!stats[id]) return;
        stats[id].played++;
        if (bWon) stats[id].wins++;
        stats[id].pf += sB;
        stats[id].pa += sA;
        stats[id].diff += sB - sA;
        if (bFanny) stats[id].sessionFannies++;
      });
    });
  });

  const playerMap = new Map(players.map((p) => [p.id, p]));

  return Object.values(stats)
    .filter((s) => s.played > 0 || playerMap.get(s.id)?.checkedIn)
    .sort((a, b) => b.wins - a.wins || b.diff - a.diff || b.pf - a.pf || a.name.localeCompare(b.name));
}

export function getLiveSessionFanniesMap(rounds: Round[]): Record<string, number> {
  const map: Record<string, number> = {};
  rounds.forEach((r) => {
    r.matches.forEach((m) => {
      if (Number(m.scoreA) === 13 && Number(m.scoreB) === 0) {
        m.teamB.forEach((id) => {
          map[id] = (map[id] || 0) + 1;
        });
      } else if (Number(m.scoreB) === 13 && Number(m.scoreA) === 0) {
        m.teamA.forEach((id) => {
          map[id] = (map[id] || 0) + 1;
        });
      }
    });
  });
  return map;
}

export function buildRoundWhatsAppText(
  clubName: string,
  round: Round,
  players: Player[]
): string {
  const getName = (id: string) => players.find((p) => p.id === id)?.name || 'Unknown';
  const lines = [`*${clubName} — Round ${round.roundNumber}*`, ''];

  round.matches.forEach((m) => {
    const a = m.teamA.map(getName).join(' & ');
    const b = m.teamB.map(getName).join(' & ');
    const hasScore = m.scoreA > 0 || m.scoreB > 0;
    const scorePart = hasScore ? ` *[${m.scoreA}–${m.scoreB}]*` : '';
    const fannyPart =
      (m.scoreA === 13 && m.scoreB === 0) || (m.scoreB === 13 && m.scoreA === 0)
        ? ' [13-0 FANNY!]'
        : '';
    lines.push(`*Piste ${m.piste}:* ${a} vs ${b}${scorePart}${fannyPart}`);
  });

  if (round.byes && round.byes.length > 0) {
    lines.push('');
    lines.push(`*Sitting Out (Bye):* ${round.byes.map(getName).join(', ')}`);
  }

  return lines.join('\n');
}

export function buildStandingsWhatsAppText(
  clubName: string,
  players: Player[],
  rounds: Round[]
): string {
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const standings = computeStandings(players, rounds);
  const activeRows = standings.filter((r) => r.played > 0);
  const lines = [
    `*${clubName} — Mêlée Summary*`,
    `${today} · ${rounds.length} Round${rounds.length === 1 ? '' : 's'}`,
    '',
  ];

  if (activeRows.length === 0) {
    lines.push('No completed scores recorded yet.');
  } else {
    lines.push('*Standings (W | +/- | PF):*');
    activeRows.forEach((r, idx) => {
      const diffStr = r.diff > 0 ? `+${r.diff}` : `${r.diff}`;
      const fannyTxt = r.sessionFannies > 0 ? ` [FANNY x${r.sessionFannies}]` : '';
      lines.push(`${idx + 1}. ${r.name} — ${r.wins}W (${diffStr}, ${r.pf} PF)${fannyTxt}`);
    });
  }

  const fannyVictims = activeRows.filter((r) => r.sessionFannies > 0).map((r) => r.name);
  if (fannyVictims.length > 0) {
    lines.push('');
    lines.push(`*13–0 Fanny Club Today:* ${fannyVictims.join(', ')}`);
  }

  return lines.join('\n');
}
