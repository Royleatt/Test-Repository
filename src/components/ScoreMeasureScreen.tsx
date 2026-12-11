import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  Copy,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { ClubAppState } from '../types/club';

interface ScoreMeasureScreenProps {
  state: ClubAppState;
  onUpdateState: (updater: (prev: ClubAppState) => ClubAppState) => void;
  onCopyWhatsApp: (text: string) => void;
  onNotify: (message: string) => void;
}

type ScoreSubTab = 'board' | 'measure';
type MeasureMode = 'jack' | 'A' | 'B';

interface Point {
  x: number;
  y: number;
}

interface MeasuredBoule extends Point {
  id: string;
  team: 'A' | 'B';
  label: string;
}

export const ScoreMeasureScreen: React.FC<ScoreMeasureScreenProps> = ({
  state,
  onUpdateState,
  onCopyWhatsApp,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<ScoreSubTab>('board');
  const [confirmReset, setConfirmReset] = useState(false);

  // Boule Measure state
  const [measureImg, setMeasureImg] = useState<HTMLImageElement | null>(null);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number }>({ w: 900, h: 675 });
  const [mode, setMode] = useState<MeasureMode>('jack');
  const [jack, setJack] = useState<Point | null>(null);
  const [boules, setBoules] = useState<MeasuredBoule[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sb = state.scoreboard;

  const adjustScore = (team: 'A' | 'B', delta: number) => {
    const wasFanny =
      (sb.scoreA === 13 && sb.scoreB === 0) || (sb.scoreB === 13 && sb.scoreA === 0);

    let nextA = sb.scoreA;
    let nextB = sb.scoreB;

    if (team === 'A') {
      nextA = Math.max(0, Math.min(13, sb.scoreA + delta));
      if (nextA === 13 && nextB === 13) nextB = 12;
    } else {
      nextB = Math.max(0, Math.min(13, sb.scoreB + delta));
      if (nextB === 13 && nextA === 13) nextA = 12;
    }

    const isFannyNow =
      (nextA === 13 && nextB === 0) || (nextB === 13 && nextA === 0);
    if (!wasFanny && isFannyNow) {
      onNotify('13–0 FANNY!');
    }

    setConfirmReset(false);
    onUpdateState((prev) => ({
      ...prev,
      scoreboard: {
        ...prev.scoreboard,
        scoreA: nextA,
        scoreB: nextB,
      },
    }));
  };

  const handleSwapSides = () => {
    onUpdateState((prev) => ({
      ...prev,
      scoreboard: {
        nameA: prev.scoreboard.nameB,
        nameB: prev.scoreboard.nameA,
        scoreA: prev.scoreboard.scoreB,
        scoreB: prev.scoreboard.scoreA,
      },
    }));
  };

  const handleResetScoreboard = () => {
    const midGame =
      (sb.scoreA > 0 || sb.scoreB > 0) && sb.scoreA < 13 && sb.scoreB < 13;
    if (midGame && !confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    onUpdateState((prev) => ({
      ...prev,
      scoreboard: {
        ...prev.scoreboard,
        scoreA: 0,
        scoreB: 0,
      },
    }));
  };

  const loadImageFromSrc = (src: string, revokeAfter = false) => {
    const img = new Image();
    img.onload = () => {
      const maxW = 1100;
      const scale = img.width > maxW ? maxW / img.width : 1;
      setCanvasDims({
        w: Math.round(img.width * scale),
        h: Math.round(img.height * scale),
      });
      setMeasureImg(img);
      setJack(null);
      setBoules([]);
      setMode('jack');
      if (revokeAfter) URL.revokeObjectURL(src);
    };
    img.src = src;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    loadImageFromSrc(url, true);
    e.target.value = '';
  };

  const handleGenerateSamplePhoto = () => {
    const off = document.createElement('canvas');
    off.width = 900;
    off.height = 675;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#b8b09c';
    ctx.fillRect(0, 0, off.width, off.height);

    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * off.width;
      const y = Math.random() * off.height;
      const r = 1 + Math.random() * 2.5;
      ctx.fillStyle = Math.random() > 0.5 ? '#968e7b' : '#d4ccb8';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jack shadow + cochonnet
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(455, 345, 22, 0, Math.PI * 2);
    ctx.fill();

    const jGrad = ctx.createRadialGradient(444, 332, 4, 450, 340, 22);
    jGrad.addColorStop(0, '#fef08a');
    jGrad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = jGrad;
    ctx.beginPath();
    ctx.arc(450, 340, 21, 0, Math.PI * 2);
    ctx.fill();

    const drawBoule = (x: number, y: number, c1: string, c2: string, stripeColor: string) => {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.arc(x + 6, y + 8, 52, 0, Math.PI * 2);
      ctx.fill();

      const g = ctx.createRadialGradient(x - 16, y - 16, 8, x, y, 52);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = stripeColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 32, 0.2, Math.PI - 0.2);
      ctx.stroke();
    };

    drawBoule(330, 290, '#f1f5f9', '#475569', '#dc2626');
    drawBoule(575, 295, '#e2e8f0', '#334155', '#2563eb');
    drawBoule(385, 480, '#f1f5f9', '#475569', '#dc2626');
    drawBoule(635, 495, '#e2e8f0', '#334155', '#2563eb');

    loadImageFromSrc(off.toDataURL('image/png'));
  };

  // Draw canvas whenever image, jack, or boules change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !measureImg) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(measureImg, 0, 0, canvas.width, canvas.height);

    const s = Math.max(0.7, canvas.width / 850);

    if (jack) {
      boules.forEach((b) => {
        const dist = Math.hypot(b.x - jack.x, b.y - jack.y);
        ctx.save();
        ctx.strokeStyle = b.team === 'A' ? '#ef4444' : '#3b82f6';
        ctx.lineWidth = 3.5 * s;
        ctx.setLineDash([8 * s, 6 * s]);
        ctx.beginPath();
        ctx.moveTo(jack.x, jack.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();

        const mx = (jack.x + b.x) / 2;
        const my = (jack.y + b.y) / 2;
        const txt = `${Math.round(dist)}px`;
        ctx.save();
        ctx.font = `900 ${Math.round(15 * s)}px sans-serif`;
        const tw = ctx.measureText(txt).width + 14 * s;
        const th = 24 * s;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(mx - tw / 2, my - th / 2, tw, th);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, mx, my);
        ctx.restore();
      });

      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.arc(jack.x, jack.y, 14 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(jack.x, jack.y, 4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    boules.forEach((b) => {
      const col = b.team === 'A' ? '#dc2626' : '#2563eb';
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 18 * s, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5 * s;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 18 * s, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 12 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(12 * s)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y);
      ctx.restore();
    });
  }, [measureImg, canvasDims, jack, boules]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !measureImg) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    if (mode === 'jack') {
      setJack({ x, y });
      setMode('A');
    } else {
      const team = mode;
      const count = boules.filter((b) => b.team === team).length + 1;
      setBoules((prev) => [
        ...prev,
        { id: `${Date.now()}_${count}`, team, x, y, label: `${team}${count}` },
      ]);
    }
  };

  const rankedMeasurements = useMemo(() => {
    if (!jack || boules.length === 0) return null;
    const ranked = boules
      .map((b) => ({
        ...b,
        dist: Math.hypot(b.x - jack.x, b.y - jack.y),
      }))
      .sort((a, b) => a.dist - b.dist);

    const closest = ranked[0];
    const oppClosest = ranked.find((b) => b.team !== closest.team);
    let holdingCount = 0;
    for (const b of ranked) {
      if (b.team === closest.team && (!oppClosest || b.dist < oppClosest.dist)) {
        holdingCount++;
      } else {
        break;
      }
    }

    return {
      ranked,
      closest,
      oppClosest,
      holdingCount,
      holdingTeamName: closest.team === 'A' ? 'Red Team' : 'Blue Team',
    };
  }, [jack, boules]);

  const isFannyA = sb.scoreA === 13 && sb.scoreB === 0;
  const isFannyB = sb.scoreB === 13 && sb.scoreA === 0;

  return (
    <div className="space-y-4">
      {/* Segmented Sub-Navigation */}
      <div
        className="grid grid-cols-2 gap-2 p-1.5 bg-slate-200/80 border-2 border-slate-800 rounded-2xl"
        role="tablist"
        aria-label="Scorekeeper and measure modes"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'board'}
          onClick={() => setSubTab('board')}
          className={`min-h-[52px] px-3 py-2 rounded-xl text-center transition-colors cursor-pointer ${
            subTab === 'board'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight">Scoreboard (to 13)</div>
          <div
            className={`text-xs font-mono-num mt-0.5 ${
              subTab === 'board' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            {sb.scoreA} – {sb.scoreB}
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'measure'}
          onClick={() => setSubTab('measure')}
          className={`min-h-[52px] px-3 py-2 rounded-xl text-center transition-colors cursor-pointer ${
            subTab === 'measure'
              ? 'bg-[#0f2942] text-white'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <div className="font-bold text-sm leading-tight">Boule Measure</div>
          <div
            className={`text-xs mt-0.5 ${
              subTab === 'measure' ? 'text-amber-300' : 'text-slate-600'
            }`}
          >
            Photo / Camera
          </div>
        </button>
      </div>

      {/* SUB-TAB A: OUTDOOR SCOREBOARD */}
      {subTab === 'board' && (
        <div className="space-y-4 max-w-3xl mx-auto">
          {(sb.scoreA === 13 || sb.scoreB === 13) && (
            <div
              className={`p-3.5 rounded-2xl border-2 font-extrabold text-center text-base ${
                isFannyA || isFannyB
                  ? 'bg-red-50 border-[#b91c1c] text-[#7f1d1d]'
                  : 'bg-emerald-50 border-[#15803d] text-[#14532d]'
              }`}
            >
              {isFannyA
                ? `13–0 FANNY! ${sb.nameA} whitewashes ${sb.nameB}!`
                : isFannyB
                ? `13–0 FANNY! ${sb.nameB} whitewashes ${sb.nameA}!`
                : sb.scoreA === 13
                ? `GAME TO ${sb.nameA.toUpperCase()} (${sb.scoreA} – ${sb.scoreB})`
                : `GAME TO ${sb.nameB.toUpperCase()} (${sb.scoreB} – ${sb.scoreA})`}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {/* Team A */}
            <section
              className={`rounded-2xl border-2 p-3 sm:p-4 flex flex-col gap-3 ${
                sb.scoreA === 13
                  ? 'bg-emerald-50 border-[#15803d]'
                  : 'bg-white border-slate-800'
              }`}
            >
              <div className="h-2.5 w-full rounded-full bg-[#b91c1c]" aria-hidden="true" />
              <input
                type="text"
                value={sb.nameA}
                maxLength={24}
                aria-label="Team A name"
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    scoreboard: { ...prev.scoreboard, nameA: e.target.value },
                  }))
                }
                className="w-full min-h-[44px] px-2 bg-[#f7f8f4] border-2 border-slate-300 focus:border-slate-800 rounded-xl text-center font-extrabold text-base text-slate-900"
              />
              <div className="font-mono-num text-6xl sm:text-7xl font-black text-center py-4 sm:py-6 border-2 border-slate-800 rounded-xl bg-white text-slate-900 select-none">
                {sb.scoreA}
              </div>
              <button
                type="button"
                onClick={() => adjustScore('A', 1)}
                className="min-h-[76px] rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] active:scale-[0.98] text-white font-black text-3xl border-2 border-[#7f1d1d] cursor-pointer transition-transform"
              >
                + 1
              </button>
              <button
                type="button"
                onClick={() => adjustScore('A', -1)}
                className="min-h-[48px] rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-lg border-2 border-slate-800 cursor-pointer"
              >
                − 1
              </button>
            </section>

            {/* Team B */}
            <section
              className={`rounded-2xl border-2 p-3 sm:p-4 flex flex-col gap-3 ${
                sb.scoreB === 13
                  ? 'bg-emerald-50 border-[#15803d]'
                  : 'bg-white border-slate-800'
              }`}
            >
              <div className="h-2.5 w-full rounded-full bg-[#1d4ed8]" aria-hidden="true" />
              <input
                type="text"
                value={sb.nameB}
                maxLength={24}
                aria-label="Team B name"
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    scoreboard: { ...prev.scoreboard, nameB: e.target.value },
                  }))
                }
                className="w-full min-h-[44px] px-2 bg-[#f7f8f4] border-2 border-slate-300 focus:border-slate-800 rounded-xl text-center font-extrabold text-base text-slate-900"
              />
              <div className="font-mono-num text-6xl sm:text-7xl font-black text-center py-4 sm:py-6 border-2 border-slate-800 rounded-xl bg-white text-slate-900 select-none">
                {sb.scoreB}
              </div>
              <button
                type="button"
                onClick={() => adjustScore('B', 1)}
                className="min-h-[76px] rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] active:scale-[0.98] text-white font-black text-3xl border-2 border-[#1e3a8a] cursor-pointer transition-transform"
              >
                + 1
              </button>
              <button
                type="button"
                onClick={() => adjustScore('B', -1)}
                className="min-h-[48px] rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-lg border-2 border-slate-800 cursor-pointer"
              >
                − 1
              </button>
            </section>
          </div>

          <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSwapSides}
                className="flex-1 min-w-[140px] min-h-[48px] px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm border-2 border-slate-800 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>Swap Sides</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const fannyTag = isFannyA || isFannyB ? ' [13-0 FANNY!]' : '';
                  onCopyWhatsApp(
                    `*${state.clubName} Match Score*\n${sb.nameA} *${sb.scoreA}* – *${sb.scoreB}* ${sb.nameB}${fannyTag}`
                  );
                }}
                className="flex-1 min-w-[140px] min-h-[48px] px-4 rounded-xl bg-[#075e54] hover:bg-[#064e45] text-white font-extrabold text-sm border-2 border-[#043d36] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>WhatsApp Result</span>
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                  <button
                    type="button"
                    onClick={handleResetScoreboard}
                    className="flex-1 min-h-[48px] px-3 rounded-xl bg-[#b91c1c] text-white font-extrabold text-sm border-2 border-[#7f1d1d] cursor-pointer"
                  >
                    Confirm 0–0
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[48px] px-3 rounded-xl bg-white text-slate-900 font-bold text-sm border-2 border-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleResetScoreboard}
                  className="flex-1 min-w-[140px] min-h-[48px] px-4 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white font-extrabold text-sm border-2 border-[#7f1d1d] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset 0–0</span>
                </button>
              )}
            </div>
            <p className="text-xs font-medium text-slate-600">
              Tap team names to edit before a match. Your score stays saved automatically if your phone locks.
            </p>
          </section>
        </div>
      )}

      {/* SUB-TAB B: PHOTO / CAMERA BOULE MEASURE */}
      {subTab === 'measure' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-8 bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Photo Boule Measure
              </h2>
              <button
                type="button"
                onClick={handleGenerateSamplePhoto}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#f7f8f4] hover:bg-slate-200 text-slate-900 font-bold text-sm border-2 border-slate-800 flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Try Demo Photo</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="min-h-[48px] px-3 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white font-extrabold text-sm border-2 border-[#0b4f24] flex items-center justify-center gap-2 cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>Take Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <label className="min-h-[48px] px-3 rounded-xl bg-[#0f2942] hover:bg-[#1a3f63] text-white font-extrabold text-sm border-2 border-[#071625] flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <p className="text-xs sm:text-sm font-medium text-slate-600">
              Hold your phone flat directly above the jack looking straight down. Tap{' '}
              <strong className="text-slate-900">1. Set Jack</strong>, then tap each boule center.
            </p>

            {/* Tap Mode Bar */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMode('jack')}
                className={`min-h-[48px] px-2 rounded-xl border-2 font-extrabold text-xs sm:text-sm cursor-pointer ${
                  mode === 'jack'
                    ? 'bg-amber-300 border-amber-900 text-slate-950'
                    : 'bg-white border-slate-800 text-slate-900 hover:bg-slate-50'
                }`}
              >
                1. Set Jack
              </button>
              <button
                type="button"
                onClick={() => setMode('A')}
                className={`min-h-[48px] px-2 rounded-xl border-2 font-extrabold text-xs sm:text-sm cursor-pointer ${
                  mode === 'A'
                    ? 'bg-[#b91c1c] border-[#7f1d1d] text-white'
                    : 'bg-white border-slate-800 text-slate-900 hover:bg-slate-50'
                }`}
              >
                2. Red Boule
              </button>
              <button
                type="button"
                onClick={() => setMode('B')}
                className={`min-h-[48px] px-2 rounded-xl border-2 font-extrabold text-xs sm:text-sm cursor-pointer ${
                  mode === 'B'
                    ? 'bg-[#1d4ed8] border-[#1e3a8a] text-white'
                    : 'bg-white border-slate-800 text-slate-900 hover:bg-slate-50'
                }`}
              >
                3. Blue Boule
              </button>
            </div>

            {/* Interactive Measurement Canvas */}
            <div className="border-2 border-slate-800 rounded-xl bg-slate-900 overflow-hidden">
              {!measureImg ? (
                <div className="py-16 px-4 text-center text-slate-200 font-semibold text-sm space-y-2">
                  <p>Take or upload a top-down photo of the head, or tap Try Demo Photo above.</p>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={canvasDims.w}
                  height={canvasDims.h}
                  onClick={handleCanvasClick}
                  className="block w-full h-auto cursor-crosshair touch-manipulation"
                />
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={!measureImg || (!jack && boules.length === 0)}
                onClick={() => {
                  if (boules.length > 0) {
                    setBoules((prev) => prev.slice(0, -1));
                  } else if (jack) {
                    setJack(null);
                    setMode('jack');
                  }
                }}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-45 text-slate-900 font-bold text-sm border-2 border-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
                <span>Undo Last</span>
              </button>

              <button
                type="button"
                disabled={!measureImg || (!jack && boules.length === 0)}
                onClick={() => {
                  setJack(null);
                  setBoules([]);
                  setMode('jack');
                }}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-45 text-white font-bold text-sm border-2 border-[#7f1d1d] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Marks</span>
              </button>
            </div>
          </section>

          {/* Right column: Ranked Measurements */}
          <section className="lg:col-span-4 bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="font-display text-xl font-extrabold text-slate-900">
              Distance Ranking
            </h3>

            {!measureImg && (
              <p className="text-sm font-medium text-slate-600">
                Load a photo to measure pixel distances from the cochonnet.
              </p>
            )}

            {measureImg && !jack && (
              <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-700 text-amber-950 text-sm font-bold">
                Tap the Jack (Cochonnet) on the photo to start measuring.
              </div>
            )}

            {measureImg && jack && boules.length === 0 && (
              <div className="p-3 rounded-xl bg-sky-50 border-2 border-[#0f2942] text-[#0f2942] text-sm font-bold">
                Jack set! Now select Red or Blue Boule and tap each boule center.
              </div>
            )}

            {rankedMeasurements && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-emerald-50 border-2 border-[#15803d] text-[#14532d] font-extrabold text-sm">
                  {rankedMeasurements.holdingTeamName} is holding{' '}
                  {rankedMeasurements.holdingCount} point
                  {rankedMeasurements.holdingCount > 1 ? 's' : ''}!
                </div>

                <div className="space-y-2">
                  {rankedMeasurements.ranked.map((b, idx) => {
                    const isHolding =
                      b.team === rankedMeasurements.closest.team &&
                      (!rankedMeasurements.oppClosest ||
                        b.dist < rankedMeasurements.oppClosest.dist);
                    const diff =
                      idx === 0
                        ? 'Closest'
                        : `+${(b.dist - rankedMeasurements.closest.dist).toFixed(1)} px`;

                    return (
                      <div
                        key={b.id}
                        className={`px-3 py-2.5 rounded-xl border-2 flex items-center justify-between gap-2 ${
                          isHolding
                            ? 'bg-emerald-50 border-[#15803d]'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                          <span className="font-mono-num text-slate-600">#{idx + 1}</span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono-num text-xs font-extrabold text-white ${
                              b.team === 'A' ? 'bg-[#b91c1c]' : 'bg-[#1d4ed8]'
                            }`}
                          >
                            {b.label}
                          </span>
                          <span>{b.team === 'A' ? 'Red' : 'Blue'}</span>
                        </div>
                        <div className="text-right font-mono-num text-sm">
                          <span className="font-extrabold text-slate-900">
                            {b.dist.toFixed(1)} px
                          </span>
                          <span className="text-xs text-slate-600 ml-1.5">({diff})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
