import { FormEvent, useState } from 'react';
import { unlockAudioContext } from '../utils/notificationSound';

interface PinGateProps {
  onBack: () => void;
  onSubmitPin: (pin: string) => Promise<boolean>;
}

export function PinGate({ onBack, onSubmitPin }: PinGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pin || submitting) return;
    setSubmitting(true);
    setError(false);
    // User gesture: unlock browser audio for the whole kitchen shift.
    unlockAudioContext();
    const ok = await onSubmitPin(pin);
    setSubmitting(false);
    if (!ok) {
      setError(true);
      window.setTimeout(() => setError(false), 4000);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm mx-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 text-center">
          <h1 className="font-headline text-[22px] leading-[28px] text-on-surface">
            Owner Control Panel
          </h1>
          <p className="font-body text-[13px] text-on-surface-variant">
            Enter your kitchen PIN to continue
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[8px] bg-error-container text-on-error-container px-3 py-2 font-label text-[12px] font-semibold text-center"
          >
            Invalid PIN. Try again.
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            aria-label="Kitchen PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
            className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2.5 text-center font-mono text-[18px] tracking-[0.4em] text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={!pin || submitting}
            className={`w-full rounded-[10px] px-4 py-3 font-label text-[14px] font-semibold transition-all duration-150 ${
              !pin || submitting
                ? 'bg-surface-container text-on-surface-variant cursor-not-allowed'
                : 'bg-primary text-on-primary hover:opacity-90 active:scale-[0.99]'
            }`}
          >
            {submitting ? 'Checking…' : 'Unlock Kitchen'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBack}
          className="self-center font-label text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
        >
          Back to Storefront
        </button>
      </div>
    </main>
  );
}
