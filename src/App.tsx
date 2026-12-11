import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Calculator, Database, MapPin, Users } from 'lucide-react';
import { BackupModal } from './components/BackupModal';
import { MeleeScreen } from './components/MeleeScreen';
import { RulesView } from './components/RulesView';
import { ScoreMeasureScreen } from './components/ScoreMeasureScreen';
import { VenuesFannyScreen } from './components/VenuesFannyScreen';
import { loadClubState, STORAGE_KEY } from './data/defaults';
import { ClubAppState } from './types/club';

type MainScreen = 'melee' | 'score' | 'venues' | 'rules';

const NAV_ITEMS: { id: MainScreen; label: string; shortLabel: string }[] = [
  { id: 'melee', label: 'Mêlée', shortLabel: 'Mêlée' },
  { id: 'score', label: 'Score & Measure', shortLabel: 'Score' },
  { id: 'venues', label: 'Pistes & Fanny', shortLabel: 'Pistes' },
  { id: 'rules', label: 'Rules', shortLabel: 'Rules' },
];

export default function App() {
  const [state, setState] = useState<ClubAppState>(() => loadClubState());
  const [activeScreen, setActiveScreen] = useState<MainScreen>('melee');
  const [backupOpen, setBackupOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Unable to persist club state to localStorage:', err);
    }
  }, [state]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const handleUpdateState = useCallback(
    (updater: (prev: ClubAppState) => ClubAppState) => {
      setState((prev) => updater(prev));
    },
    []
  );

  const handleCopyWhatsApp = useCallback(
    async (text: string) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast('Copied! Ready to paste into WhatsApp.');
      } catch {
        showToast('Clipboard blocked — please allow copy permissions.');
      }
    },
    [showToast]
  );

  const renderNavIcon = (id: MainScreen) => {
    const cls = 'w-5 h-5 shrink-0';
    switch (id) {
      case 'melee':
        return <Users className={cls} />;
      case 'score':
        return <Calculator className={cls} />;
      case 'venues':
        return <MapPin className={cls} />;
      case 'rules':
        return <BookOpen className={cls} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f3ee] text-slate-900 flex flex-col">
      {/* Sticky 3-Zone Top Header */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-[#0f2942] text-white border-b-2 border-[#071625]">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => setActiveScreen('melee')}
            className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 truncate max-w-[200px] sm:max-w-xs text-left cursor-pointer"
          >
            {state.clubName}
          </button>

          {/* Zone 2: Desktop Concise Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 h-full"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScreen(item.id)}
                  className={`h-full px-1 inline-flex items-center text-sm font-bold whitespace-nowrap shrink-0 border-b-[3px] transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 text-white'
                      : 'border-transparent text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Utility Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl border-2 border-white/80 bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>Backup JSON</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 pb-20 md:pb-10">
        {activeScreen === 'melee' && (
          <MeleeScreen
            state={state}
            onUpdateState={handleUpdateState}
            onCopyWhatsApp={handleCopyWhatsApp}
            onNotify={showToast}
          />
        )}

        {activeScreen === 'score' && (
          <ScoreMeasureScreen
            state={state}
            onUpdateState={handleUpdateState}
            onCopyWhatsApp={handleCopyWhatsApp}
            onNotify={showToast}
          />
        )}

        {activeScreen === 'venues' && (
          <VenuesFannyScreen
            state={state}
            onUpdateState={handleUpdateState}
            onCopyWhatsApp={handleCopyWhatsApp}
            onNotify={showToast}
          />
        )}

        {activeScreen === 'rules' && <RulesView />}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t-2 border-slate-800 grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveScreen(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-1 border-r last:border-r-0 border-slate-200 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0f2942] text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {renderNavIcon(item.id)}
              <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Backup JSON Modal */}
      {backupOpen && (
        <BackupModal
          open={backupOpen}
          state={state}
          onClose={() => setBackupOpen(false)}
          onUpdateState={handleUpdateState}
          onNotify={showToast}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-[72px] md:bottom-6 z-50 px-4 py-2.5 rounded-full bg-slate-950 text-white border-2 border-amber-400 font-bold text-sm shadow-lg max-w-[calc(100vw-24px)] text-center"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
