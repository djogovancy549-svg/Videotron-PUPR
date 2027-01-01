import {useEffect, useMemo, useState} from 'react';
import {CONSTRUCTION_SLIDES_50, LOCAL_CONSTRUCTION_IMAGES} from '../data/constructionSlides';
import {BackdropOpacity, BackgroundMode} from '../types/videotron';

export interface ActivePhotoMeta {
  index: number;
  total: number;
  title: string;
  category: string;
  url: string;
  fallback: string;
  isUnsplash: boolean;
}

export function getPhotoMeta(
  photoIndex: number,
  backgroundMode: BackgroundMode,
  failedUnsplash: Record<number, boolean>,
): ActivePhotoMeta {
  const totalSlides =
    backgroundMode === 'local' ? LOCAL_CONSTRUCTION_IMAGES.length : CONSTRUCTION_SLIDES_50.length;
  const safeIndex = ((photoIndex % totalSlides) + totalSlides) % totalSlides;

  if (backgroundMode === 'local') {
    return {
      index: safeIndex + 1,
      total: LOCAL_CONSTRUCTION_IMAGES.length,
      title: `Dokumentasi Konstruksi ${safeIndex + 1}`,
      category: 'Koleksi HD',
      url: LOCAL_CONSTRUCTION_IMAGES[safeIndex],
      fallback: LOCAL_CONSTRUCTION_IMAGES[safeIndex % LOCAL_CONSTRUCTION_IMAGES.length],
      isUnsplash: false,
    };
  }

  const slide = CONSTRUCTION_SLIDES_50[safeIndex];
  const useLocalInitially = backgroundMode === 'hybrid' && safeIndex < 6;
  const shouldUseFallback = useLocalInitially || failedUnsplash[slide.index] === true;

  return {
    index: slide.index,
    total: CONSTRUCTION_SLIDES_50.length,
    title: slide.title,
    category: slide.category,
    url: shouldUseFallback ? slide.fallbackLocalUrl : slide.unsplashUrl,
    fallback: slide.fallbackLocalUrl,
    isUnsplash: !shouldUseFallback,
  };
}

interface BackgroundSlideshowProps {
  photoIndex: number;
  backgroundMode: BackgroundMode;
  backdropOpacity: BackdropOpacity;
  kenBurns: boolean;
  transitionKey: number;
  isShowcaseSlide: boolean;
  failedUnsplash: Record<number, boolean>;
  onMarkUnsplashFailed: (index: number) => void;
}

export function BackgroundSlideshow({
  photoIndex,
  backgroundMode,
  backdropOpacity,
  kenBurns,
  transitionKey,
  isShowcaseSlide,
  failedUnsplash,
  onMarkUnsplashFailed,
}: BackgroundSlideshowProps) {
  const [displayedUrl, setDisplayedUrl] = useState<string>(LOCAL_CONSTRUCTION_IMAGES[0]);
  const [previousUrl, setPreviousUrl] = useState<string | null>(null);
  const [fading, setFading] = useState<boolean>(false);

  const activePhotoMeta = useMemo(
    () => getPhotoMeta(photoIndex, backgroundMode, failedUnsplash),
    [photoIndex, backgroundMode, failedUnsplash],
  );

  useEffect(() => {
    const nextUrl = activePhotoMeta.url;
    if (nextUrl === displayedUrl) return;

    let cancelled = false;
    const loader = new Image();
    loader.referrerPolicy = 'no-referrer';
    loader.onload = () => {
      if (cancelled) return;
      setPreviousUrl(displayedUrl);
      setDisplayedUrl(nextUrl);
      setFading(true);
    };
    loader.onerror = () => {
      if (cancelled) return;
      if (activePhotoMeta.isUnsplash) {
        onMarkUnsplashFailed(activePhotoMeta.index);
      }
      setPreviousUrl(displayedUrl);
      setDisplayedUrl(activePhotoMeta.fallback);
      setFading(true);
    };
    loader.src = nextUrl;

    return () => {
      cancelled = true;
    };
  }, [activePhotoMeta, displayedUrl, onMarkUnsplashFailed]);

  // Preload upcoming slide in background
  useEffect(() => {
    if (backgroundMode === 'local') return;
    const nextSlide = CONSTRUCTION_SLIDES_50[(photoIndex + 1) % CONSTRUCTION_SLIDES_50.length];
    if (failedUnsplash[nextSlide.index]) return;
    const preloader = new Image();
    preloader.referrerPolicy = 'no-referrer';
    preloader.src = nextSlide.unsplashUrl;
  }, [photoIndex, backgroundMode, failedUnsplash]);

  useEffect(() => {
    if (!fading) return;
    const t = window.setTimeout(() => setFading(false), 900);
    return () => window.clearTimeout(t);
  }, [fading]);

  // Clean, light directional scrims only where text sits — zero heavy fog blanket!
  const scrimStyle = useMemo(() => {
    if (isShowcaseSlide) {
      return {
        background:
          'linear-gradient(180deg, rgba(6,10,16,0.52) 0%, rgba(6,10,16,0.06) 28%, rgba(6,10,16,0.12) 55%, rgba(6,10,16,0.82) 100%)',
      };
    }
    if (backdropOpacity === 'vivid') {
      return {
        background:
          'linear-gradient(180deg, rgba(6,10,16,0.56) 0%, rgba(6,10,16,0.16) 26%, rgba(6,10,16,0.22) 68%, rgba(6,10,16,0.72) 100%)',
      };
    }
    if (backdropOpacity === 'balanced') {
      return {
        background:
          'linear-gradient(180deg, rgba(6,10,16,0.68) 0%, rgba(6,10,16,0.34) 30%, rgba(6,10,16,0.38) 68%, rgba(6,10,16,0.82) 100%)',
      };
    }
    return {
      background:
        'linear-gradient(180deg, rgba(6,10,16,0.80) 0%, rgba(6,10,16,0.54) 32%, rgba(6,10,16,0.58) 68%, rgba(6,10,16,0.90) 100%)',
    };
  }, [backdropOpacity, isShowcaseSlide]);

  return (
    <div className="print-hide pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080C12]">
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(245,158,11,0.18), transparent 45%), radial-gradient(circle at 80% 75%, rgba(30,64,175,0.22), transparent 50%)',
        }}
      />

      {previousUrl && fading && (
        <img
          src={previousUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover brightness-[1.03] saturate-[1.08] contrast-[1.03]"
        />
      )}

      <img
        key={`bg-${transitionKey}-${displayedUrl}`}
        src={displayedUrl}
        alt={activePhotoMeta.title}
        referrerPolicy="no-referrer"
        onError={() => {
          if (activePhotoMeta.isUnsplash) {
            onMarkUnsplashFailed(activePhotoMeta.index);
          }
          setDisplayedUrl(activePhotoMeta.fallback);
        }}
        className={`absolute inset-0 h-full w-full object-cover brightness-[1.04] saturate-[1.1] contrast-[1.04] transition-opacity duration-700 ease-out ${
          kenBurns ? 'animate-kenburns' : ''
        }`}
      />

      {/* Crisp directional contrast gradient (never foggy across the middle) */}
      <div className="absolute inset-0 transition-all duration-500" style={scrimStyle} />

      {/* Quiet photo caption anchored cleanly above the bottom ticker */}
      <div className="hidden sm:flex fixed bottom-[56px] left-6 lg:left-10 z-10 items-center gap-2.5 text-[11px] font-medium tracking-wide text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        <span className="font-mono-tabular text-amber-400">
          {String(activePhotoMeta.index).padStart(2, '0')} / {String(activePhotoMeta.total).padStart(2, '0')}
        </span>
        <span aria-hidden="true" className="text-white/45">
          ·
        </span>
        <span className="truncate max-w-[260px]">{activePhotoMeta.title}</span>
        <span aria-hidden="true" className="text-white/45">
          ·
        </span>
        <span className="text-white/75">{activePhotoMeta.category}</span>
      </div>
    </div>
  );
}
