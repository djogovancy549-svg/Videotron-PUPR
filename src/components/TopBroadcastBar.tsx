import {useEffect, useState} from 'react';
import {FileText} from 'lucide-react';
import {VideotronSlide} from '../types/videotron';

interface TopBroadcastBarProps {
  title: string;
  subtitle: string;
  activeSlide: VideotronSlide;
  slideIndex: number;
  totalSlides: number;
  slideDurationSec: number;
  progressKey: number;
  isPlaying: boolean;
  sourceLabel: string;
  sopCount?: number;
  onOpenSop?: () => void;
}

export function TopBroadcastBar({
  title,
  subtitle,
  activeSlide,
  slideIndex,
  totalSlides,
  slideDurationSec,
  progressKey,
  isPlaying,
  sourceLabel,
  sopCount = 0,
  onOpenSop,
}: TopBroadcastBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const formattedTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(now)
    .replace(/\./g, ':');

  return (
    <header className="print-hide relative z-20 w-full bg-gradient-to-b from-[#06090F]/80 via-[#06090F]/38 to-transparent">
      <div className="mx-auto flex w-full items-center justify-between gap-6 px-6 py-4 lg:px-10">
        {/* Left: Broadcast Brand & Active Slide Context */}
        <div className="min-w-0 flex items-center gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-500 text-[#0B0F14] shadow-lg shadow-black/30">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M3 21h18" />
              <path d="M5 21V7l7-4 7 4v14" />
              <path d="M9 11h6" />
              <path d="M9 15h6" />
            </svg>
          </div>

          <div className="min-w-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-none truncate">
              {title}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs text-white/90 truncate">
              <span className="truncate">{subtitle}</span>
              <span aria-hidden="true" className="text-white/45">
                ·
              </span>
              <span className="hidden md:inline text-amber-300 font-semibold whitespace-nowrap shrink-0">
                {activeSlide.kicker}
              </span>
              <span aria-hidden="true" className="hidden lg:inline text-white/45">
                ·
              </span>
              <span className="hidden lg:inline text-white/75 truncate max-w-[180px]">
                {sourceLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Right: SOP Button, Slide Counter & Live Indonesian Digital Clock */}
        <div className="flex shrink-0 items-center gap-4 lg:gap-6 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
          {sopCount > 0 && onOpenSop && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSop();
              }}
              title="Buka & cetak SOP Layanan"
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 text-xs font-bold text-[#0B0F14] shadow-lg shadow-black/35 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>SOP ({sopCount})</span>
            </button>
          )}

          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[11px] font-medium text-white/75 whitespace-nowrap">
              Tayangan
            </span>
            <span className="font-mono-tabular text-base font-semibold text-white whitespace-nowrap">
              {String(slideIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
            </span>
          </div>

          <div className="h-8 w-px bg-white/25 hidden sm:block" aria-hidden="true" />

          <div className="flex flex-col items-end">
            <span className="font-mono-tabular text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-none whitespace-nowrap">
              {formattedTime}
              <span className="ml-1.5 text-xs font-semibold text-amber-400">WIB</span>
            </span>
            <span className="mt-1 text-[11px] text-white/85 whitespace-nowrap">
              {formattedDate}
            </span>
          </div>
        </div>
      </div>

      {/* Ultra-thin broadcast countdown progress hairline (default 6 seconds) */}
      <div className="h-[3px] w-full bg-white/15 overflow-hidden">
        <div
          key={`progress-${progressKey}-${slideDurationSec}-${isPlaying}`}
          className={`h-full w-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)] ${
            isPlaying ? 'animate-progress-bar' : 'scale-x-0 opacity-40'
          }`}
          style={{
            ['--slide-duration' as string]: `${slideDurationSec * 1000}ms`,
          }}
        />
      </div>
    </header>
  );
}
