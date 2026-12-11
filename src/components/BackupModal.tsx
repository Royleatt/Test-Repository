import React, { useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { ClubAppState } from '../types/club';
import { createDefaultState, normalizeState } from '../data/defaults';

interface BackupModalProps {
  open: boolean;
  state: ClubAppState;
  onClose: () => void;
  onUpdateState: (updater: (prev: ClubAppState) => ClubAppState) => void;
  onNotify: (message: string) => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  state,
  onClose,
  onUpdateState,
  onNotify,
}) => {
  const [clubNameDraft, setClubNameDraft] = useState(state.clubName);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  if (!open) return null;

  const handleSaveClubName = () => {
    const trimmed = clubNameDraft.trim();
    if (!trimmed) return;
    onUpdateState((prev) => ({ ...prev, clubName: trimmed }));
    onNotify('Club name updated');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      { ...state, exportedAt: new Date().toISOString() },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petanque-club-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('JSON backup downloaded');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        if (!imported || !Array.isArray(imported.players) || !imported.session) {
          setImportError('Invalid backup file format. Please choose a valid club JSON backup.');
          return;
        }
        const normalized = normalizeState(imported);
        onUpdateState(() => normalized);
        setClubNameDraft(normalized.clubName);
        onClose();
        onNotify('Club data imported successfully');
      } catch (err) {
        setImportError(
          err instanceof Error ? `Could not read JSON: ${err.message}` : 'Could not read JSON file.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleFactoryReset = () => {
    if (!confirmFactoryReset) {
      setConfirmFactoryReset(true);
      return;
    }
    const defaults = createDefaultState();
    onUpdateState(() => defaults);
    setClubNameDraft(defaults.clubName);
    setConfirmFactoryReset(false);
    onClose();
    onNotify('Reset to 16 demo players and 8 sample UK venues');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border-2 border-slate-900 rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="backup-modal-title"
            className="font-display text-2xl font-extrabold text-slate-900"
          >
            Club Data Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup modal"
            className="min-h-[42px] min-w-[42px] rounded-xl border-2 border-slate-800 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm font-medium text-slate-600">
          All members, Mêlée rounds, scoreboard state, UK venues, and Fanny stats are saved locally on this device. Export a JSON backup to transfer or safeguard your club records.
        </p>

        <div className="p-3 bg-[#f7f8f4] border-2 border-slate-300 rounded-xl space-y-2">
          <label
            htmlFor="club-name-input"
            className="block text-xs font-bold text-slate-700"
          >
            Club Name
          </label>
          <div className="flex gap-2">
            <input
              id="club-name-input"
              type="text"
              maxLength={50}
              value={clubNameDraft}
              onChange={(e) => setClubNameDraft(e.target.value)}
              className="flex-1 min-w-0 min-h-[46px] px-3 bg-white border-2 border-slate-800 rounded-xl font-semibold text-base text-slate-900"
            />
            <button
              type="button"
              onClick={handleSaveClubName}
              className="min-h-[46px] px-4 rounded-xl bg-[#0f2942] hover:bg-[#1a3f63] text-white font-extrabold text-sm border-2 border-[#071625] cursor-pointer whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </div>

        {importError && (
          <div className="p-3 rounded-xl bg-red-50 border-2 border-[#b91c1c] text-sm font-bold text-[#7f1d1d]">
            {importError}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="w-full min-h-[50px] px-4 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white font-extrabold text-base border-2 border-[#0b4f24] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-5 h-5" />
            <span>Download JSON Backup</span>
          </button>

          <label className="w-full min-h-[50px] px-4 rounded-xl bg-[#0f2942] hover:bg-[#1a3f63] text-white font-extrabold text-base border-2 border-[#071625] flex items-center justify-center gap-2 cursor-pointer">
            <Upload className="w-5 h-5" />
            <span>Import JSON Backup</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </label>

          <hr className="border-slate-200 my-1" />

          {confirmFactoryReset ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleFactoryReset}
                className="flex-1 min-h-[48px] px-3 rounded-xl bg-[#b91c1c] text-white font-extrabold text-sm border-2 border-[#7f1d1d] cursor-pointer"
              >
                Confirm Reset All Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmFactoryReset(false)}
                className="min-h-[48px] px-4 rounded-xl bg-white text-slate-900 font-bold text-sm border-2 border-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleFactoryReset}
              className="w-full min-h-[48px] px-4 rounded-xl bg-white hover:bg-red-50 text-[#b91c1c] font-extrabold text-sm border-2 border-[#b91c1c] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Everything to Demo Data</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
