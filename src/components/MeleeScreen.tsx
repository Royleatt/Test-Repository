import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  ClubAppState,
  OddRule,
  PairingFormat,
  PlayerType,
} from '../types/club';
import {
  buildRoundWhatsAppText,
  buildStandingsWhatsAppText,
  computeMatchPlan,
  computeStandings,
  generateRoundPairings,
} from '../utils/meleeEngine';

interface MeleeScreenProps {
  state: ClubAppState;
  onUpdateState: (updater: (prev: ClubAppState) => ClubAppState) => void;
  onCopyWhatsApp: (text: string) => void;
  onNotify: (message: string) => void;
}

type MeleeSubTab = 'checkin' | 'pistes' | 'standings';

export const MeleeScreen: React.FC<MeleeScreenProps> = ({
  state,
  onUpdateState,
  onCopyWhatsApp,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<MeleeSubTab>('checkin');
  const [searchQuery, setSearchQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<PlayerType>('member');
  const [confirmAction, setConfirmAction] = useState<'redraw' | 'resetSession' | null>(null);

  const checkedPlayers = useMemo(
    () => state.players.filter((p) => p.checkedIn),
    [state.players]
  );

  const plan = useMemo(
    () =>
      computeMatchPlan(
        checkedPlayers.length,
        state.session.pisteCount,
        state.session.format,
        state.session.oddRule
      ),
    [
      checkedPlayers.length,
      state.session.pisteCount,
      state.session.format,
      state.session.oddRule,
    ]
  );

  const standings = useMemo(
    () => computeStandings(state.players, state.session.rounds),
    [state.players, state.session.rounds]
  );

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.players;
    return state.players.filter((p) => p.name.toLowerCase().includes(q));
  }, [state.players, searchQuery]);

  const scoredGamesCount = useMemo(() => {
    let count = 0;
    state.session.rounds.forEach((r) =>
      r.matches.forEach((m) => {
        if (m.scoreA > 0 || m.scoreB > 0) count++;
      })
    );
    return count;
  }, [state.session.rounds]);

  const playerLookup = useMemo(
    () => new Map(state.players.map((p) => [p.id, p])),
    [state.players]
  );

  const activeRound =
    state.session.rounds[
      Math.min(state.session.activeRoundIndex, Math.max(0, state.session.rounds.length - 1))
    ];

  const handleTogglePlayer = (playerId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, checkedIn: !p.checkedIn } : p
      ),
    }));
  };

  const handleCheckAll = (checkedIn: boolean) => {
    onUpdateState((prev) => ({
      ...prev,
      players: prev.players.map((p) => ({ ...p, checkedIn })),
    }));
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onUpdateState((prev) => ({
      ...prev,
      players: [
        {
          id: `p_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          name: trimmed,
          type: newType,
          checkedIn: true,
          fannyLosses: 0,
        },
        ...prev.players,
      ],
    }));
    setNewName('');
    onNotify(`${trimmed} checked in`);
  };

  const handleGenerateRound = () => {
    const result = generateRoundPairings(
      state.players,
      state.session.rounds,
      state.session.pisteCount,
      state.session.format,
      state.session.oddRule
    );
    if (!result) {
      onNotify('Cannot generate round — check player count and pistes.');
      return;
    }

    onUpdateState((prev) => {
      const nextRounds = [
        ...prev.session.rounds,
        {
          roundNumber: prev.session.rounds.length + 1,
          matches: result.matches,
          byes: result.byes,
        },
      ];
      return {
        ...prev,
        session: {
          ...prev.session,
          rounds: nextRounds,
          activeRoundIndex: nextRounds.length - 1,
        },
      };
    });
    setConfirmAction(null);
    setSubTab('pistes');
  };

  const handleRedrawRound = () => {
    if (!activeRound) return;
    const hasScores = activeRound.matches.some((m) => m.scoreA > 0 || m.scoreB > 0);
    if (hasScores && confirmAction !== 'redraw') {
      setConfirmAction('redraw');
      return;
    }
    const idx = state.session.activeRoundIndex;
    const redrawn = generateRoundPairings(
      state.players,
      state.session.rounds,
      state.session.pisteCount,
      state.session.format,
      state.session.oddRule,
      idx
    );
    if (!redrawn) {
      onNotify('Not enough checked-in players to re-draw.');
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        rounds: prev.session.rounds.map((r, rIdx) =>
          rIdx === idx ? { ...r, matches: redrawn.matches, byes: redrawn.byes } : r
        ),
      },
    }));
    setConfirmAction(null);
    onNotify(`Round ${activeRound.roundNumber} re-drawn`);
  };

  const handleUpdateScore = (matchIdx: number, team: 'A' | 'B', rawValue: number) => {
    if (!activeRound) return;
    const clamped = Math.max(0, Math.min(13, Number.isNaN(rawValue) ? 0 : rawValue));
    const currentMatch = activeRound.matches[matchIdx];
    if (!currentMatch) return;

    const wasFanny =
      (currentMatch.scoreA === 13 && currentMatch.scoreB === 0) ||
      (currentMatch.scoreB === 13 && currentMatch.scoreA === 0);

    let nextA = currentMatch.scoreA;
    let nextB = currentMatch.scoreB;
    if (team === 'A') {
      if (clamped === 13 && nextB === 13) nextB = 12;
      nextA = clamped;
    } else {
      if (clamped === 13 && nextA === 13) nextA = 12;
      nextB = clamped;
    }

    const isFannyNow = (nextA === 13 && nextB === 0) || (nextB === 13 && nextA === 0);
    if (!wasFanny && isFannyNow) {
      onNotify(`13–0 FANNY on Piste ${currentMatch.piste}!`);
    }

    const roundIdx = state.session.activeRoundIndex;
    onUpdateState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        rounds: prev.session.rounds.map((r, rIdx) =>
          rIdx === roundIdx
            ? {
                ...r,
                matches: r.matches.map((m, mIdx) =>
                  mIdx === matchIdx ? { ...m, scoreA: nextA, scoreB: nextB } : m
                ),
              }
            : r
        ),
      },
    }));
  };

  const handleEndSession = () => {
    if (confirmAction !== 'resetSession') {
      setConfirmAction('resetSession');
      return;
    }
    onUpdateState((prev) => {
      const addedFannies: Record<string, number> = {};
      prev.session.rounds.forEach((r) => {
        r.matches.forEach((m) => {
          if (m.scoreA === 13 && m.scoreB === 0) {
            m.teamB.forEach((id) => {
              addedFannies[id] = (addedFannies[id] || 0) + 1;
            });
          } else if (m.scoreB === 13 && m.scoreA === 0) {
            m.teamA.forEach((id) => {
              addedFannies[id] = (addedFannies[id] || 0) + 1;
            });
          }
        });
      });

      return {
        ...prev,
        players: prev.players.map((p) => ({
          ...p,
          fannyLosses: (p.fannyLosses || 0) + (addedFannies[p.id] || 0),
        })),
        session: {
          ...prev.session,
          rounds: [],
          activeRoundIndex: 0,
        },
      };
    });
    setConfirmAction(null);
    setSubTab('checkin');
    onNotify('Session saved & reset');
  };

  const planParts: string[] = [];
  if (plan.triples) planParts.push(`${plan.triples}× Triples (3v3)`);
  if (plan.doubles) planParts.push(`${plan.doubles}× Doubles (2v2)`);
  if (plan.threeVsTwo) planParts.push('1× Unbalanced (3v2)');

  return (
    <div className="space-y-4">
      {/* Segmented Sub-Navigation */}
      <div
        className="grid grid-cols-3 gap-2 p-1.5 bg-slate-200/80 border-2 border-slate-800 rounded-2xl"
        role="tablist"
        aria-label="Mêlée workflow steps"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'checkin'}
          onClick={() => setSubTab('checkin')}
          className={`min-h-[52px] px-2 py-2 rounded-xl text-left sm:text-center transition-colors cursor-pointer ${
            subTab === 'checkin'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight truncate">1. Check-In</div>
          <div
            className={`text-xs font-mono-num mt-0.5 truncate ${
              subTab === 'checkin' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            {checkedPlayers.length}/{state.players.length} ready
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'pistes'}
          onClick={() => setSubTab('pistes')}
          className={`min-h-[52px] px-2 py-2 rounded-xl text-left sm:text-center transition-colors cursor-pointer ${
            subTab === 'pistes'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight truncate">2. Pistes</div>
          <div
            className={`text-xs font-mono-num mt-0.5 truncate ${
              subTab === 'pistes' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            {state.session.rounds.length > 0
              ? `Round ${state.session.activeRoundIndex + 1} of ${state.session.rounds.length}`
              : 'No round yet'}
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'standings'}
          onClick={() => setSubTab('standings')}
          className={`min-h-[52px] px-2 py-2 rounded-xl text-left sm:text-center transition-colors cursor-pointer ${
            subTab === 'standings'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight truncate">3. Standings</div>
          <div
            className={`text-xs font-mono-num mt-0.5 truncate ${
              subTab === 'standings' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            {scoredGamesCount} scored
          </div>
        </button>
      </div>

      {/* SUB-TAB 1: CHECK-IN & SESSION SETUP */}
      {subTab === 'checkin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left column: Session Setup + Add Walk-in */}
          <div className="lg:col-span-5 space-y-4">
            <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                  Session Setup
                </h2>
                <span className="text-sm font-semibold text-slate-600 font-mono-num">
                  {checkedPlayers.length} checked in
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div className="p-3 bg-[#f7f8f4] border border-slate-300 rounded-xl">
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Available Pistes
                  </label>
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      aria-label="Decrease pistes"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          session: {
                            ...prev.session,
                            pisteCount: Math.max(1, prev.session.pisteCount - 1),
                          },
                        }))
                      }
                      className="w-12 h-12 rounded-xl border-2 border-slate-800 bg-white flex items-center justify-center text-slate-900 hover:bg-slate-100 active:scale-95 cursor-pointer"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <span className="font-mono-num text-3xl font-extrabold text-slate-900">
                      {state.session.pisteCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase pistes"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          session: {
                            ...prev.session,
                            pisteCount: Math.min(20, prev.session.pisteCount + 1),
                          },
                        }))
                      }
                      className="w-12 h-12 rounded-xl border-2 border-slate-800 bg-white flex items-center justify-center text-slate-900 hover:bg-slate-100 active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-[#f7f8f4] border border-slate-300 rounded-xl">
                  <label
                    htmlFor="pairing-format-select"
                    className="block text-xs font-bold text-slate-700 mb-2"
                  >
                    Pairing Format
                  </label>
                  <select
                    id="pairing-format-select"
                    value={state.session.format}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        session: {
                          ...prev.session,
                          format: e.target.value as PairingFormat,
                        },
                      }))
                    }
                    className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                  >
                    <option value="auto">Auto (Doubles + Triples)</option>
                    <option value="doubles">Prefer Doubles (2v2)</option>
                    <option value="triples">Prefer Triples (3v3)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-[#f7f8f4] border border-slate-300 rounded-xl">
                <label
                  htmlFor="odd-rule-select"
                  className="block text-xs font-bold text-slate-700 mb-2"
                >
                  If Odd Number of Players
                </label>
                <select
                  id="odd-rule-select"
                  value={state.session.oddRule}
                  onChange={(e) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      session: {
                        ...prev.session,
                        oddRule: e.target.value as OddRule,
                      },
                    }))
                  }
                  className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                >
                  <option value="bye">Rotating Sit-Out (Bye) — Fair turns</option>
                  <option value="3v2">Allow one 3v2 match (6 boules/team)</option>
                </select>
              </div>

              {/* Pairing Preview Readout */}
              <div
                className={`p-3 rounded-xl border-2 text-sm font-bold ${
                  !plan.valid || (plan.byeCount || 0) > 0
                    ? 'bg-amber-50 border-amber-700 text-amber-950'
                    : 'bg-sky-50 border-[#0f2942] text-[#0f2942]'
                }`}
              >
                {!plan.valid ? (
                  <span>{plan.reason}</span>
                ) : (
                  <span>
                    Plan ({plan.pistesUsed} of {state.session.pisteCount} pistes):{' '}
                    {planParts.join(' · ')}
                    {(plan.byeCount || 0) > 0
                      ? ` · ${plan.byeCount} sitting out (Bye)`
                      : ''}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={!plan.valid}
                onClick={handleGenerateRound}
                className="w-full min-h-[54px] px-5 py-3 rounded-xl bg-[#15803d] hover:bg-[#166534] disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-base border-2 border-[#0b4f24] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Users className="w-5 h-5" />
                <span>Generate Round {state.session.rounds.length + 1}</span>
              </button>
            </section>

            {/* Add Walk-in Member / Guest */}
            <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0f2942]" />
                <span>Add Walk-In Member or Guest</span>
              </h2>
              <form onSubmit={handleAddPlayer} className="space-y-2.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Player full name..."
                  maxLength={40}
                  required
                  className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900 placeholder:text-slate-400"
                />
                <div className="flex gap-2">
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as PlayerType)}
                    aria-label="Player membership type"
                    className="flex-1 min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                  >
                    <option value="member">Member</option>
                    <option value="guest">Guest</option>
                  </select>
                  <button
                    type="submit"
                    className="min-h-[48px] px-5 rounded-xl bg-[#0f2942] hover:bg-[#1a3f63] text-white font-extrabold text-base border-2 border-[#071625] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    + Add &amp; Check In
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Right column: Club Check-In List */}
          <section className="lg:col-span-7 bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Club Check-In List
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCheckAll(true)}
                  className="min-h-[42px] px-3 rounded-xl border-2 border-slate-800 bg-white hover:bg-slate-100 text-sm font-bold text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Check All
                </button>
                <button
                  type="button"
                  onClick={() => handleCheckAll(false)}
                  className="min-h-[42px] px-3 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-100 text-sm font-bold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search club members or guests..."
                className="w-full min-h-[48px] pl-10 pr-3 bg-[#f7f8f4] border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900 placeholder:text-slate-500"
              />
            </div>

            {filteredPlayers.length === 0 ? (
              <p className="py-8 text-center text-sm font-semibold text-slate-600">
                No players match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-300 rounded-xl overflow-hidden">
                {filteredPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="checkbox"
                    aria-checked={p.checkedIn}
                    onClick={() => handleTogglePlayer(p.id)}
                    className={`w-full min-h-[58px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      p.checkedIn
                        ? 'bg-emerald-50 hover:bg-emerald-100/80'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                          p.checkedIn
                            ? 'bg-[#15803d] border-[#0b4f24] text-white'
                            : 'bg-white border-slate-700 text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-base text-slate-900 truncate">
                          {p.name}
                        </div>
                        <div className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                          <span>{p.type === 'guest' ? 'Guest' : 'Member'}</span>
                          {p.fannyLosses > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#b91c1c]">
                                {p.fannyLosses} Fanny {p.fannyLosses === 1 ? 'loss' : 'losses'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-extrabold uppercase tracking-wide shrink-0 ${
                        p.checkedIn ? 'text-[#15803d]' : 'text-slate-400'
                      }`}
                    >
                      {p.checkedIn ? 'Playing' : 'Off'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 2: PISTES & ROUND SCORING */}
      {subTab === 'pistes' && (
        <div className="space-y-4">
          {state.session.rounds.length === 0 ? (
            <section className="bg-white border-2 border-slate-800 rounded-2xl p-6 text-center space-y-3">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                No Rounds Generated Yet
              </h2>
              <p className="text-sm font-medium text-slate-600 max-w-md mx-auto">
                Check in at least 4 players on the Check-In tab and tap Generate Round 1 to assign pistes automatically.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('checkin')}
                className="min-h-[48px] px-5 rounded-xl bg-[#0f2942] text-white font-extrabold text-base border-2 border-[#071625] cursor-pointer"
              >
                Go to Check-In
              </button>
            </section>
          ) : (
            <>
              {/* Round Selector + Toolbar */}
              <div className="bg-white border-2 border-slate-800 rounded-2xl p-3 space-y-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {state.session.rounds.map((r, idx) => (
                    <button
                      key={r.roundNumber}
                      type="button"
                      onClick={() => {
                        setConfirmAction(null);
                        onUpdateState((prev) => ({
                          ...prev,
                          session: { ...prev.session, activeRoundIndex: idx },
                        }));
                      }}
                      className={`min-h-[44px] px-4 rounded-xl border-2 font-extrabold text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                        idx === state.session.activeRoundIndex
                          ? 'bg-[#0f2942] text-white border-[#0f2942]'
                          : 'bg-white text-slate-900 border-slate-300 hover:border-slate-800'
                      }`}
                    >
                      Round {r.roundNumber}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!plan.valid}
                    onClick={handleGenerateRound}
                    className="flex-1 min-w-[150px] min-h-[48px] px-4 rounded-xl bg-[#15803d] hover:bg-[#166534] disabled:opacity-45 text-white font-extrabold text-sm border-2 border-[#0b4f24] cursor-pointer whitespace-nowrap"
                  >
                    + Generate Next Round
                  </button>

                  {activeRound && (
                    <button
                      type="button"
                      onClick={() =>
                        onCopyWhatsApp(
                          buildRoundWhatsAppText(state.clubName, activeRound, state.players)
                        )
                      }
                      className="flex-1 min-w-[150px] min-h-[48px] px-4 rounded-xl bg-[#075e54] hover:bg-[#064e45] text-white font-extrabold text-sm border-2 border-[#043d36] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-4 h-4" />
                      <span>WhatsApp Pairings</span>
                    </button>
                  )}

                  {confirmAction === 'redraw' ? (
                    <div className="flex items-center gap-1.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={handleRedrawRound}
                        className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#b91c1c] text-white font-extrabold text-sm border-2 border-[#7f1d1d] cursor-pointer whitespace-nowrap"
                      >
                        Confirm Re-draw
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[48px] px-3 rounded-xl bg-white text-slate-900 font-bold text-sm border-2 border-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRedrawRound}
                      className="min-h-[48px] px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm border-2 border-slate-800 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Re-draw</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Active Round Piste Cards */}
              {activeRound && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {activeRound.matches.map((m, mIdx) => {
                    const sA = Number(m.scoreA) || 0;
                    const sB = Number(m.scoreB) || 0;
                    const aWins = sA === 13 && sA > sB;
                    const bWins = sB === 13 && sB > sA;
                    const isFanny = (sA === 13 && sB === 0) || (sB === 13 && sA === 0);

                    return (
                      <article
                        key={m.piste}
                        className="bg-white border-2 border-slate-800 rounded-2xl overflow-hidden flex flex-col"
                      >
                        <div
                          className={`px-4 py-2.5 flex items-center justify-between font-extrabold text-sm tracking-wide text-white ${
                            isFanny ? 'bg-[#b91c1c]' : 'bg-[#0f2942]'
                          }`}
                        >
                          <span>
                            PISTE {m.piste} · {m.teamA.length}v{m.teamB.length}
                          </span>
                          <span className="font-mono-num">
                            {isFanny
                              ? '13–0 FANNY!'
                              : sA === 13 || sB === 13
                              ? 'FINAL'
                              : 'FIRST TO 13'}
                          </span>
                        </div>

                        {isFanny && (
                          <div className="bg-amber-200 border-b-2 border-[#7f1d1d] px-3 py-1.5 text-center text-xs font-extrabold text-[#7f1d1d]">
                            13–0 FANNY ALERT: Whitewash logged for this match.
                          </div>
                        )}

                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-stretch flex-1">
                          {/* Team A */}
                          <div
                            className={`p-3 rounded-xl border-2 flex flex-col justify-between gap-3 ${
                              aWins
                                ? 'bg-emerald-50 border-[#15803d]'
                                : sA === 0 && sB === 13
                                ? 'bg-red-50 border-[#b91c1c]'
                                : 'bg-[#f7f8f4] border-slate-300'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
                                <span>Team A ({m.teamA.length})</span>
                                <span className="font-extrabold text-slate-900">
                                  {aWins ? 'WIN' : sA === 0 && sB === 13 ? 'FANNY' : ''}
                                </span>
                              </div>
                              <div className="space-y-0.5 font-bold text-base text-slate-900 leading-snug">
                                {m.teamA.map((id) => (
                                  <div key={id}>{playerLookup.get(id)?.name || 'Unknown'}</div>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <button
                                type="button"
                                aria-label={`Piste ${m.piste} Team A minus 1`}
                                onClick={() => handleUpdateScore(mIdx, 'A', sA - 1)}
                                className="w-12 h-12 rounded-xl border-2 border-slate-800 bg-white hover:bg-slate-100 flex items-center justify-center font-black text-xl text-slate-900 cursor-pointer"
                              >
                                <Minus className="w-5 h-5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={13}
                                aria-label={`Piste ${m.piste} Team A score`}
                                value={sA}
                                onChange={(e) =>
                                  handleUpdateScore(mIdx, 'A', parseInt(e.target.value, 10))
                                }
                                className="w-16 h-12 text-center font-mono-num text-2xl font-extrabold border-2 border-slate-800 rounded-xl bg-white text-slate-900"
                              />
                              <button
                                type="button"
                                aria-label={`Piste ${m.piste} Team A plus 1`}
                                onClick={() => handleUpdateScore(mIdx, 'A', sA + 1)}
                                className="w-12 h-12 rounded-xl border-2 border-slate-800 bg-white hover:bg-slate-100 flex items-center justify-center font-black text-xl text-slate-900 cursor-pointer"
                              >
                                <Plus className="w-5 h-5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-center text-xs font-black text-slate-500 py-0.5">
                            VS
                          </div>

                          {/* Team B */}
                          <div
                            className={`p-3 rounded-xl border-2 flex flex-col justify-between gap-3 ${
                              bWins
                                ? 'bg-emerald-50 border-[#15803d]'
                                : sB === 0 && sA === 13
                                ? 'bg-red-50 border-[#b91c1c]'
                                : 'bg-[#f7f8f4] border-slate-300'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
                                <span>Team B ({m.teamB.length})</span>
                                <span className="font-extrabold text-slate-900">
                                  {bWins ? 'WIN' : sB === 0 && sA === 13 ? 'FANNY' : ''}
                                </span>
                              </div>
                              <div className="space-y-0.5 font-bold text-base text-slate-900 leading-snug">
                                {m.teamB.map((id) => (
                                  <div key={id}>{playerLookup.get(id)?.name || 'Unknown'}</div>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <button
                                type="button"
                                aria-label={`Piste ${m.piste} Team B minus 1`}
                                onClick={() => handleUpdateScore(mIdx, 'B', sB - 1)}
                                className="w-12 h-12 rounded-xl border-2 border-slate-800 bg-white hover:bg-slate-100 flex items-center justify-center font-black text-xl text-slate-900 cursor-pointer"
                              >
                                <Minus className="w-5 h-5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={13}
                                aria-label={`Piste ${m.piste} Team B score`}
                                value={sB}
                                onChange={(e) =>
                                  handleUpdateScore(mIdx, 'B', parseInt(e.target.value, 10))
                                }
                                className="w-16 h-12 text-center font-mono-num text-2xl font-extrabold border-2 border-slate-800 rounded-xl bg-white text-slate-900"
                              />
                              <button
                                type="button"
                                aria-label={`Piste ${m.piste} Team B plus 1`}
                                onClick={() => handleUpdateScore(mIdx, 'B', sB + 1)}
                                className="w-12 h-12 rounded-xl border-2 border-slate-800 bg-white hover:bg-slate-100 flex items-center justify-center font-black text-xl text-slate-900 cursor-pointer"
                              >
                                <Plus className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {m.repeatTeammates > 0 && (
                          <div className="px-3.5 py-2 bg-amber-50 border-t border-amber-400 text-xs font-bold text-amber-950">
                            Note: {m.repeatTeammates} repeat teammate pairing unavoidable with current numbers.
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Sitting Out (Bye) */}
              {activeRound && activeRound.byes && activeRound.byes.length > 0 && (
                <section className="bg-white border-2 border-slate-800 rounded-2xl p-4">
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <h3 className="font-display text-xl font-extrabold text-slate-900">
                      Sitting Out This Round (Bye)
                    </h3>
                    <span className="text-sm font-mono-num font-bold text-slate-600">
                      {activeRound.byes.length} player{activeRound.byes.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="font-bold text-base text-slate-800">
                    {activeRound.byes
                      .map((id) => playerLookup.get(id)?.name || 'Unknown')
                      .join(' · ')}
                  </p>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 3: SESSION STANDINGS */}
      {subTab === 'standings' && (
        <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <span>Session Standings</span>
              </h2>
              <p className="text-sm text-slate-600 font-medium mt-0.5">
                Ranked by Wins · Points Diff (+/−) · Points For
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onCopyWhatsApp(
                    buildStandingsWhatsAppText(
                      state.clubName,
                      state.players,
                      state.session.rounds
                    )
                  )
                }
                className="min-h-[44px] px-4 rounded-xl bg-[#075e54] hover:bg-[#064e45] text-white font-extrabold text-sm border-2 border-[#043d36] flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-4 h-4" />
                <span>Copy WhatsApp Summary</span>
              </button>

              {state.session.rounds.length > 0 &&
                (confirmAction === 'resetSession' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleEndSession}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#b91c1c] text-white font-extrabold text-sm border-2 border-[#7f1d1d] cursor-pointer whitespace-nowrap"
                    >
                      Save Fannies &amp; Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="min-h-[44px] px-3 rounded-xl bg-white text-slate-900 font-bold text-sm border-2 border-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleEndSession}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white font-extrabold text-sm border-2 border-[#7f1d1d] cursor-pointer whitespace-nowrap"
                  >
                    End / Reset Session
                  </button>
                ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-300 rounded-xl">
            <table className="w-full border-collapse text-sm sm:text-base">
              <thead>
                <tr className="bg-[#f7f8f4] border-b-2 border-slate-800 text-slate-700 text-xs uppercase tracking-wide">
                  <th className="py-3 px-3 text-left font-extrabold">#</th>
                  <th className="py-3 px-3 text-left font-extrabold">Player</th>
                  <th className="py-3 px-2.5 text-center font-extrabold">P</th>
                  <th className="py-3 px-2.5 text-center font-extrabold">W</th>
                  <th className="py-3 px-2.5 text-center font-extrabold">+/−</th>
                  <th className="py-3 px-3 text-center font-extrabold">PF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {standings.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={idx < 3 && r.played > 0 ? 'bg-emerald-50/50' : 'bg-white'}
                  >
                    <td className="py-3 px-3 font-mono-num font-bold text-slate-700">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{r.name}</div>
                      {r.sessionFannies > 0 && (
                        <div className="text-xs font-extrabold text-[#b91c1c]">
                          13–0 Fanny ×{r.sessionFannies}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono-num text-slate-700">
                      {r.played}
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono-num font-extrabold text-slate-900">
                      {r.wins}
                    </td>
                    <td
                      className={`py-3 px-2.5 text-center font-mono-num font-bold ${
                        r.diff > 0
                          ? 'text-[#15803d]'
                          : r.diff < 0
                          ? 'text-[#b91c1c]'
                          : 'text-slate-600'
                      }`}
                    >
                      {r.diff > 0 ? `+${r.diff}` : r.diff}
                    </td>
                    <td className="py-3 px-3 text-center font-mono-num text-slate-700">
                      {r.pf}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
