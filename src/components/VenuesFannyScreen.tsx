import React, { useMemo, useState } from 'react';
import { Award, Copy, MapPin, Plus, Search, Sun } from 'lucide-react';
import {
  ClubAppState,
  GravelType,
  VenueType,
} from '../types/club';
import { getLiveSessionFanniesMap } from '../utils/meleeEngine';

interface VenuesFannyScreenProps {
  state: ClubAppState;
  onUpdateState: (updater: (prev: ClubAppState) => ClubAppState) => void;
  onCopyWhatsApp: (text: string) => void;
  onNotify: (message: string) => void;
}

type VenuesSubTab = 'finder' | 'fanny';

function getFannyTitle(total: number): string {
  if (total === 0) return 'Teflon Shield (Clean Sheet)';
  if (total === 1) return 'First Kiss';
  if (total === 2) return 'Repeat Offender';
  return 'Fanny Royalty';
}

export const VenuesFannyScreen: React.FC<VenuesFannyScreenProps> = ({
  state,
  onUpdateState,
  onCopyWhatsApp,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<VenuesSubTab>('finder');
  const [venueSearch, setVenueSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | VenueType>('all');
  const [gravelFilter, setGravelFilter] = useState<'all' | GravelType>('all');
  const [floodlightsOnly, setFloodlightsOnly] = useState(false);

  // Add Venue Form State
  const [showAddVenue, setShowAddVenue] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTown, setNewTown] = useState('');
  const [newCounty, setNewCounty] = useState('');
  const [newType, setNewType] = useState<VenueType>('Pub');
  const [newGravel, setNewGravel] = useState<GravelType>('Fine Limestone');
  const [newPistes, setNewPistes] = useState(2);
  const [newFloods, setNewFloods] = useState(false);
  const [newNotes, setNewNotes] = useState('');

  // Quick Fanny Logger
  const sortedAlphabeticalPlayers = useMemo(
    () => state.players.slice().sort((a, b) => a.name.localeCompare(b.name)),
    [state.players]
  );
  const [selectedFannyPlayerId, setSelectedFannyPlayerId] = useState<string>(
    sortedAlphabeticalPlayers[0]?.id || ''
  );

  const liveFanniesMap = useMemo(
    () => getLiveSessionFanniesMap(state.session.rounds),
    [state.session.rounds]
  );

  const totalFanniesCount = useMemo(
    () =>
      state.players.reduce(
        (sum, p) => sum + (p.fannyLosses || 0) + (liveFanniesMap[p.id] || 0),
        0
      ),
    [state.players, liveFanniesMap]
  );

  const filteredVenues = useMemo(() => {
    const q = venueSearch.trim().toLowerCase();
    return state.venues.filter((v) => {
      if (typeFilter !== 'all' && v.type !== typeFilter) return false;
      if (gravelFilter !== 'all' && v.gravel !== gravelFilter) return false;
      if (floodlightsOnly && !v.floodlights) return false;
      if (q) {
        const hay = `${v.name} ${v.town} ${v.county} ${v.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.venues, venueSearch, typeFilter, gravelFilter, floodlightsOnly]);

  const rankedFannies = useMemo(() => {
    return state.players
      .map((p) => {
        const career = p.fannyLosses || 0;
        const live = liveFanniesMap[p.id] || 0;
        return {
          id: p.id,
          name: p.name,
          career,
          live,
          total: career + live,
        };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [state.players, liveFanniesMap]);

  const handleAddVenue = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const town = newTown.trim();
    const county = newCounty.trim();
    if (!name || !town || !county) return;

    onUpdateState((prev) => ({
      ...prev,
      venues: [
        {
          id: `v_${Date.now()}`,
          name,
          town,
          county,
          type: newType,
          gravel: newGravel,
          pistes: Math.max(1, newPistes || 1),
          floodlights: newFloods,
          notes: newNotes.trim(),
        },
        ...prev.venues,
      ],
    }));

    setNewName('');
    setNewTown('');
    setNewCounty('');
    setNewType('Pub');
    setNewGravel('Fine Limestone');
    setNewPistes(2);
    setNewFloods(false);
    setNewNotes('');
    setShowAddVenue(false);
    onNotify(`${name} added to UK Piste Finder`);
  };

  const handleLogCasualFanny = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedFannyPlayerId || sortedAlphabeticalPlayers[0]?.id;
    const player = state.players.find((p) => p.id === targetId);
    if (!player) return;

    onUpdateState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === targetId ? { ...p, fannyLosses: (p.fannyLosses || 0) + 1 } : p
      ),
    }));
    onNotify(`Logged 13–0 Fanny for ${player.name}`);
  };

  const handleDecrementFanny = (playerId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId
          ? { ...p, fannyLosses: Math.max(0, (p.fannyLosses || 0) - 1) }
          : p
      ),
    }));
  };

  const handleCopyFannyWhatsApp = () => {
    const victims = rankedFannies.filter((r) => r.total > 0);
    const lines = [`*${state.clubName} — 13–0 Fanny Wall of Shame*`, ''];
    if (victims.length === 0) {
      lines.push('Everyone is on a clean sheet! No 13–0 whitewashes recorded yet.');
    } else {
      victims.forEach((r, idx) => {
        const liveStr = r.live > 0 ? ` (+${r.live} today)` : '';
        lines.push(`${idx + 1}. ${r.name} — ${r.total} Fanny${liveStr} · ${getFannyTitle(r.total)}`);
      });
    }
    onCopyWhatsApp(lines.join('\n'));
  };

  return (
    <div className="space-y-4">
      {/* Segmented Sub-Navigation */}
      <div
        className="grid grid-cols-2 gap-2 p-1.5 bg-slate-200/80 border-2 border-slate-800 rounded-2xl"
        role="tablist"
        aria-label="UK Piste Finder and Fanny Tracker"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'finder'}
          onClick={() => setSubTab('finder')}
          className={`min-h-[52px] px-3 py-2 rounded-xl text-center transition-colors cursor-pointer ${
            subTab === 'finder'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight">UK Piste Finder</div>
          <div
            className={`text-xs font-mono-num mt-0.5 ${
              subTab === 'finder' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            {state.venues.length} venues
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'fanny'}
          onClick={() => setSubTab('fanny')}
          className={`min-h-[52px] px-3 py-2 rounded-xl text-center transition-colors cursor-pointer ${
            subTab === 'fanny'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight">&ldquo;Fanny&rdquo; Tracker</div>
          <div
            className={`text-xs font-mono-num mt-0.5 ${
              subTab === 'fanny' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            {totalFanniesCount} logged
          </div>
        </button>
      </div>

      {/* SUB-TAB A: UK PISTE FINDER */}
      {subTab === 'finder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Filter & Add Panel */}
          <div className="lg:col-span-5 space-y-4">
            <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#0f2942]" />
                  <span>Filter UK Pistes</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddVenue((v) => !v)}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#0f2942] hover:bg-[#1a3f63] text-white font-extrabold text-sm border-2 border-[#071625] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddVenue ? 'Hide Form' : 'Add Piste'}</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={venueSearch}
                  onChange={(e) => setVenueSearch(e.target.value)}
                  placeholder="Search town, county, or venue..."
                  className="w-full min-h-[48px] pl-10 pr-3 bg-[#f7f8f4] border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900 placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                <select
                  aria-label="Filter by venue type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | VenueType)}
                  className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                >
                  <option value="all">All Venue Types</option>
                  <option value="Club">Clubs Only</option>
                  <option value="Pub">Pubs Only</option>
                  <option value="Park">Public Parks</option>
                </select>

                <select
                  aria-label="Filter by gravel surface"
                  value={gravelFilter}
                  onChange={(e) => setGravelFilter(e.target.value as 'all' | GravelType)}
                  className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                >
                  <option value="all">All Gravel Types</option>
                  <option value="Fine Limestone">Fine Limestone</option>
                  <option value="Crushed Granite">Crushed Granite</option>
                  <option value="Pea Shingle">Pea Shingle</option>
                  <option value="Compacted Grit">Compacted Grit</option>
                </select>
              </div>

              <button
                type="button"
                aria-pressed={floodlightsOnly}
                onClick={() => setFloodlightsOnly((v) => !v)}
                className={`min-h-[46px] px-4 rounded-xl border-2 font-extrabold text-sm flex items-center gap-2 cursor-pointer transition-colors ${
                  floodlightsOnly
                    ? 'bg-[#0f2942] border-[#0f2942] text-white'
                    : 'bg-white border-slate-800 text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>Floodlights Only</span>
              </button>
            </section>

            {/* Add Venue Form */}
            {showAddVenue && (
              <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
                <h3 className="font-display text-xl font-extrabold text-slate-900">
                  Add Local Club or Pub Piste
                </h3>
                <form onSubmit={handleAddVenue} className="space-y-2.5">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Venue name (e.g. The Crown Inn Piste)"
                    required
                    maxLength={50}
                    className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newTown}
                      onChange={(e) => setNewTown(e.target.value)}
                      placeholder="Town / City"
                      required
                      maxLength={35}
                      className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                    />
                    <input
                      type="text"
                      value={newCounty}
                      onChange={(e) => setNewCounty(e.target.value)}
                      placeholder="County"
                      required
                      maxLength={35}
                      className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="New venue type"
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as VenueType)}
                      className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                    >
                      <option value="Pub">Pub</option>
                      <option value="Club">Club</option>
                      <option value="Park">Park</option>
                    </select>
                    <select
                      aria-label="New venue gravel"
                      value={newGravel}
                      onChange={(e) => setNewGravel(e.target.value as GravelType)}
                      className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                    >
                      <option value="Fine Limestone">Fine Limestone</option>
                      <option value="Crushed Granite">Crushed Granite</option>
                      <option value="Pea Shingle">Pea Shingle</option>
                      <option value="Compacted Grit">Compacted Grit</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={newPistes}
                      onChange={(e) => setNewPistes(parseInt(e.target.value, 10) || 1)}
                      aria-label="Number of pistes"
                      className="w-24 min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-mono-num font-bold text-base text-slate-900 text-center"
                    />
                    <label className="flex-1 min-h-[48px] px-3 bg-[#f7f8f4] border-2 border-slate-800 rounded-xl flex items-center gap-2.5 font-bold text-sm text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newFloods}
                        onChange={(e) => setNewFloods(e.target.checked)}
                        className="w-5 h-5 accent-[#15803d]"
                      />
                      <span>Has Floodlights</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Notes (parking, club nights, bar hours...)"
                    maxLength={90}
                    className="w-full min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[50px] rounded-xl bg-[#15803d] hover:bg-[#166534] text-white font-extrabold text-base border-2 border-[#0b4f24] cursor-pointer"
                  >
                    Save Venue
                  </button>
                </form>
              </section>
            )}
          </div>

          {/* Right Venue Directory List */}
          <div className="lg:col-span-7 space-y-3">
            {filteredVenues.length === 0 ? (
              <div className="bg-white border-2 border-slate-800 rounded-2xl p-6 text-center text-sm font-semibold text-slate-600">
                No venues match those filters.
              </div>
            ) : (
              filteredVenues.map((v) => (
                <article
                  key={v.id}
                  className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-extrabold text-slate-900">
                      {v.name}
                    </h3>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#0f2942] shrink-0">
                      {v.type}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-slate-700">
                    {v.town}, {v.county}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-slate-700 pt-0.5">
                    <span className="font-mono-num text-[#1d4ed8]">{v.pistes} Pistes</span>
                    <span aria-hidden="true">·</span>
                    <span>{v.gravel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={v.floodlights ? 'text-[#15803d]' : 'text-slate-600'}>
                      {v.floodlights ? 'Floodlights Available' : 'Daylight Only'}
                    </span>
                  </div>

                  {v.notes && (
                    <p className="text-sm text-slate-600 font-medium pt-1 border-t border-slate-200">
                      {v.notes}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB B: 13-0 FANNY TRACKER */}
      {subTab === 'fanny' && (
        <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-4 max-w-3xl mx-auto">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-[#b91c1c]" />
                <span>13–0 &ldquo;Fanny&rdquo; Wall of Shame</span>
              </h2>
              <p className="text-sm font-medium text-slate-600 mt-0.5">
                Lose <strong>13–0</strong> and you&rsquo;ve <em>done a Fanny</em>! Totals combine career club Fannies with any 13–0 whitewashes in today&rsquo;s Mêlée.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyFannyWhatsApp}
              className="min-h-[44px] px-4 rounded-xl bg-[#075e54] hover:bg-[#064e45] text-white font-extrabold text-sm border-2 border-[#043d36] flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-4 h-4" />
              <span>WhatsApp Fanny List</span>
            </button>
          </div>

          <form onSubmit={handleLogCasualFanny} className="flex flex-wrap gap-2">
            <select
              aria-label="Select player for casual 13-0 Fanny loss"
              value={selectedFannyPlayerId}
              onChange={(e) => setSelectedFannyPlayerId(e.target.value)}
              className="flex-1 min-w-[200px] min-h-[48px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
            >
              {sortedAlphabeticalPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white font-extrabold text-base border-2 border-[#7f1d1d] cursor-pointer whitespace-nowrap"
            >
              + Log 13–0 Fanny
            </button>
          </form>

          <div className="divide-y divide-slate-200 border-2 border-slate-800 rounded-xl overflow-hidden">
            {rankedFannies.map((r, idx) => {
              const isTopShame = r.total > 0 && idx < 3;
              return (
                <div
                  key={r.id}
                  className={`px-3.5 py-3 flex items-center justify-between gap-3 ${
                    isTopShame ? 'bg-red-50' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-base text-slate-900 flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-slate-500">#{idx + 1}</span>
                      <span className="truncate">{r.name}</span>
                      {r.live > 0 && (
                        <span className="text-xs font-extrabold text-amber-800 font-mono-num">
                          +{r.live} today
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-600 mt-0.5">
                      {getFannyTitle(r.total)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-lg font-mono-num text-xs font-extrabold border ${
                        r.total > 0
                          ? 'bg-[#b91c1c] border-[#7f1d1d] text-white'
                          : 'bg-emerald-50 border-[#15803d] text-[#14532d]'
                      }`}
                    >
                      {r.total > 0 ? `${r.total} Fanny` : 'Clean Sheet'}
                    </span>

                    {r.career > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDecrementFanny(r.id)}
                        title="Remove 1 saved Fanny"
                        aria-label={`Remove 1 saved Fanny from ${r.name}`}
                        className="min-h-[36px] min-w-[36px] px-2 rounded-lg bg-white hover:bg-slate-100 border-2 border-slate-800 font-mono-num font-bold text-xs text-slate-900 cursor-pointer"
                      >
                        −1
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
