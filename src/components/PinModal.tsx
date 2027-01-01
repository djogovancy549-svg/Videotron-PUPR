import {FormEvent, useEffect, useRef, useState} from 'react';
import {Eye, EyeOff, Lock, X} from 'lucide-react';

const PIN_HASH_HEX = 'f8107295ddee5420643338a4944235999f056e5fe4b95711457cfe89ca5c55d6';

async function sha256Hex(input: string): Promise<string | null> {
  try {
    if (!window.crypto?.subtle) return null;
    const encoded = new TextEncoder().encode(input);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

interface PinModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function PinModal({open, onClose, onSuccess}: PinModalProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setError(null);
      setShowPin(false);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const entered = pin.trim();
    if (!entered) {
      setError('Masukkan PIN terlebih dahulu.');
      return;
    }

    setChecking(true);
    setError(null);

    let verified = false;
    let checkedViaServer = false;

    try {
      const res = await fetch('/api/verify-pin', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({pin: entered}),
      });
      if (res.ok) {
        const data = (await res.json()) as {ok?: boolean};
        checkedViaServer = true;
        verified = data.ok === true;
      }
    } catch {
      checkedViaServer = false;
    }

    if (!checkedViaServer) {
      const digest = await sha256Hex(entered);
      verified = digest === PIN_HASH_HEX;
    }

    setChecking(false);

    if (verified) {
      setPin('');
      onSuccess();
    } else {
      setError('PIN salah. Silakan periksa kembali.');
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Batal"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Verifikasi PIN Pengaturan"
        className="relative z-10 w-full max-w-sm rounded-xl border border-white/15 bg-[#0D131C] p-6 text-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 border border-amber-400/30">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold leading-none text-white">
                Akses Pengaturan
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Masukkan PIN operator untuk membuka menu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/12 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="videotron-pin-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              PIN Pengaturan
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="videotron-pin-input"
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="off"
                placeholder="Masukkan PIN..."
                className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 pr-10 text-sm font-mono-tabular text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={checking}
              className="flex-1 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#0B0F14] hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {checking ? 'Memeriksa...' : 'Buka Menu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
