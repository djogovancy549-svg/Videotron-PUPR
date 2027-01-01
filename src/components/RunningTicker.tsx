import {useMemo} from 'react';

interface RunningTickerProps {
  items: string[];
  speedPxPerSec: number;
  label?: string;
}

export function RunningTicker({
  items,
  speedPxPerSec,
  label = 'Info Proyek',
}: RunningTickerProps) {
  const safeItems =
    items.length > 0
      ? items
      : [
          'Belum ada sumber teks berjalan dari Google Sheets — tambahkan sumber melalui menu Pengaturan (S).',
        ];

  // Dynamic constant-velocity duration based on actual text length so long sheets stay calm & readable!
  const durationSec = useMemo(() => {
    const pxPerSec = Math.max(18, Math.min(140, speedPxPerSec || 48));
    const totalChars = safeItems.reduce((sum, text) => sum + text.length + 8, 0);
    // Average ~9px per character at 15-16px font + padding/diamond separator
    const estimatedWidthPx = Math.max(1400, totalChars * 9.4 + safeItems.length * 64);
    return Math.max(24, Math.round(estimatedWidthPx / pxPerSec));
  }, [safeItems, speedPxPerSec]);

  const renderSequence = (prefix: string) => (
    <div className="flex shrink-0 items-center">
      {safeItems.map((text, idx) => (
        <span key={`${prefix}-${idx}`} className="inline-flex items-center whitespace-nowrap">
          <span className="px-7 text-sm sm:text-base font-medium tracking-wide text-slate-100">
            {text}
          </span>
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rotate-45 bg-amber-400 shrink-0"
          />
        </span>
      ))}
    </div>
  );

  return (
    <footer className="print-hide relative z-20 flex h-12 w-full items-stretch bg-[#070B10]/92 backdrop-blur-md border-t border-amber-500/35 overflow-hidden">
      <div className="flex shrink-0 items-center bg-amber-500 px-5 sm:px-6 text-[#0B0F14]">
        <span className="font-display text-base sm:text-lg font-bold tracking-wider whitespace-nowrap">
          {label}
        </span>
      </div>

      <div className="marquee-wrapper relative flex flex-1 items-center overflow-hidden">
        <div
          key={`marquee-${durationSec}`}
          className="animate-marquee animate-marquee-pauseable"
          style={{
            ['--marquee-duration' as string]: `${durationSec}s`,
          }}
        >
          {renderSequence('a')}
          {renderSequence('b')}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#070B10] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#070B10] to-transparent"
        />
      </div>
    </footer>
  );
}
