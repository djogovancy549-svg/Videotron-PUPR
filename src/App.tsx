import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Settings,
} from 'lucide-react';
import {BackgroundSlideshow, getPhotoMeta} from './components/BackgroundSlideshow';
import {PinModal} from './components/PinModal';
import {RunningTicker} from './components/RunningTicker';
import {SettingsDrawer} from './components/SettingsDrawer';
import {SlideRenderer} from './components/SlideViews';
import {SopModal} from './components/SopModal';
import {SopQrCard} from './components/SopQrCard';
import {TopBroadcastBar} from './components/TopBroadcastBar';
import {DEFAULT_SETTINGS} from './data/sampleData';
import {
  ParsedSheetDataset,
  SheetSource,
  SopDocument,
  SourceLoadResult,
  SourceRole,
  TextAnnouncementItem,
  VideotronSettings,
} from './types/videotron';
import {
  buildMultiSourceSlides,
  buildParsedDataset,
  detectAutoRole,
  extractSampleRow,
  extractSheetHeaders,
  fetchSheetSourceCsv,
  isLikelySopCsv,
  parseSopDocumentsFromCsv,
  parseTextAnnouncementsFromCsv,
  parseTickerFromCsv,
} from './utils/sheetParser';

const STORAGE_KEY = 'videotron_konstruksi_settings_v3';

function parseSourcesFromQuery(params: URLSearchParams): SheetSource[] | null {
  const encoded = params.get('sources');
  if (encoded) {
    try {
      const decoded = JSON.parse(decodeURIComponent(escape(atob(encoded)))) as Array<{
        l?: string;
        u?: string;
        w?: string;
        g?: string;
        r?: SourceRole;
        c?: string[];
        lc?: string;
        nc?: string;
      }>;
      if (Array.isArray(decoded) && decoded.length > 0) {
        return decoded
          .filter((item) => item && typeof item.u === 'string' && item.u.trim())
          .map((item, idx) => ({
            id: `q_${idx}`,
            label: item.l?.trim() || `Sheet ${idx + 1}`,
            sheetUrl: item.u!.trim(),
            worksheetName: item.w?.trim() || '',
            worksheetGid: item.g?.trim() || '',
            role: item.r || 'auto',
            enabled: true,
            ...(Array.isArray(item.c) && item.c.length > 0 ? {selectedColumns: item.c} : {}),
            ...(item.lc ? {labelColumnOverride: item.lc} : {}),
            ...(item.nc ? {noteColumnOverride: item.nc} : {}),
          }));
      }
    } catch {
      // ignore invalid encoded param
    }
  }

  const sheetParams = params.getAll('sheet').filter((s) => s.trim());
  if (sheetParams.length > 0) {
    return sheetParams.map((url, idx) => ({
      id: `url_${idx}`,
      label: `Sheet ${idx + 1}`,
      sheetUrl: url.trim(),
      worksheetName: '',
      worksheetGid: '',
      role: 'auto',
      enabled: true,
    }));
  }

  return null;
}

function loadInitialSettings(): {
  settings: VideotronSettings;
  isKiosk: boolean;
  isStandaloneSop: boolean;
} {
  let stored: Partial<VideotronSettings> = {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      stored = JSON.parse(raw) as Partial<VideotronSettings>;
    }
  } catch {
    // ignore storage errors
  }

  const params = new URLSearchParams(window.location.search);
  const urlTitle = params.get('title');
  const urlInterval = params.get('interval');
  const urlTickerSpeed = params.get('tickerSpeed');
  const querySources = parseSourcesFromQuery(params);
  const isKiosk = params.get('kiosk') === '1' || params.get('kiosk') === 'true';
  const isStandaloneSop =
    params.get('sop') === '1' ||
    params.get('sop') === 'true' ||
    window.location.pathname.toLowerCase() === '/sop';

  const parsedInterval = urlInterval ? Number(urlInterval) : NaN;
  const parsedTickerSpeed = urlTickerSpeed ? Number(urlTickerSpeed) : NaN;

  const settings: VideotronSettings = {
    ...DEFAULT_SETTINGS,
    ...stored,
    tickerSpeedPxPerSec:
      Number.isFinite(parsedTickerSpeed) && parsedTickerSpeed >= 18
        ? Math.min(140, parsedTickerSpeed)
        : typeof stored.tickerSpeedPxPerSec === 'number'
          ? stored.tickerSpeedPxPerSec
          : DEFAULT_SETTINGS.tickerSpeedPxPerSec,
    sources: querySources ?? (Array.isArray(stored.sources) ? stored.sources : []),
    enabledSlides: {
      ...DEFAULT_SETTINGS.enabledSlides,
      ...(stored.enabledSlides || {}),
    },
    ...(urlTitle ? {title: urlTitle} : {}),
    ...(Number.isFinite(parsedInterval) && parsedInterval >= 3
      ? {slideDurationSec: Math.min(60, parsedInterval)}
      : {}),
  };

  return {settings, isKiosk, isStandaloneSop};
}

function compileSourcesFromCache(
  sources: SheetSource[],
  csvCache: Record<string, string>,
): {
  datasets: ParsedSheetDataset[];
  announcements: TextAnnouncementItem[];
  tickerItems: string[];
  sopDocuments: SopDocument[];
  results: SourceLoadResult[];
} {
  const nextDatasets: ParsedSheetDataset[] = [];
  const nextAnnouncements: TextAnnouncementItem[] = [];
  const nextTickers: string[] = [];
  const nextSopDocs: SopDocument[] = [];
  const results: SourceLoadResult[] = [];

  sources.forEach((source, idx) => {
    if (!source.enabled || !source.sheetUrl.trim()) return;
    const csv = csvCache[source.id];
    if (!csv) return;

    const displayLabel =
      source.label.trim() || source.worksheetName.trim() || `Sheet ${idx + 1}`;
    const headers = extractSheetHeaders(csv);
    const sampleRow = extractSampleRow(csv);
    const resolvedRole = source.role === 'auto' ? detectAutoRole(csv) : source.role;
    const chosenCols =
      source.selectedColumns && source.selectedColumns.length > 0
        ? source.selectedColumns
        : undefined;

    try {
      if (resolvedRole === 'ticker') {
        const parsed = parseTickerFromCsv(csv, chosenCols);
        if (parsed.length === 0) {
          throw new Error('Tidak ada baris teks berjalan pada kolom yang dipilih.');
        }
        nextTickers.push(...parsed);
        results.push({
          sourceId: source.id,
          label: displayLabel,
          ok: true,
          rowCount: parsed.length,
          headers,
          sampleRow,
          resolvedRole,
          detail: `${parsed.length} teks berjalan (${chosenCols ? chosenCols.length : headers.length}/${headers.length} kolom)`,
          fetchedAt: new Date().toISOString(),
        });
      } else if (resolvedRole === 'text') {
        const parsed = parseTextAnnouncementsFromCsv(csv, displayLabel, chosenCols);
        if (parsed.length === 0) {
          throw new Error('Tidak ada baris pengumuman pada kolom yang dipilih.');
        }
        nextAnnouncements.push(...parsed);
        results.push({
          sourceId: source.id,
          label: displayLabel,
          ok: true,
          rowCount: parsed.length,
          headers,
          sampleRow,
          resolvedRole,
          detail: `${parsed.length} slide teks (${chosenCols ? chosenCols.length : headers.length}/${headers.length} kolom)`,
          fetchedAt: new Date().toISOString(),
        });
      } else if (resolvedRole === 'sop') {
        const docs = parseSopDocumentsFromCsv(csv, displayLabel, chosenCols);
        if (docs.length === 0) {
          throw new Error(
            'Format SOP minimal butuh 2 kolom: Nama SOP (kolom 1) dan Langkah (kolom 2).',
          );
        }
        nextSopDocs.push(...docs);
        results.push({
          sourceId: source.id,
          label: displayLabel,
          ok: true,
          rowCount: docs.reduce((sum, d) => sum + d.steps.length, 0),
          headers,
          sampleRow,
          resolvedRole,
          detail: `${docs.length} dokumen SOP · ${docs.reduce((sum, d) => sum + d.steps.length, 0)} langkah`,
          fetchedAt: new Date().toISOString(),
        });
      } else {
        const ds = buildParsedDataset(
          csv,
          source.id,
          displayLabel,
          chosenCols,
          source.labelColumnOverride,
          source.noteColumnOverride,
        );
        nextDatasets.push(ds);
        if (ds.noteColumn) {
          ds.rows.forEach((r) => {
            const label = r[ds.labelColumn];
            const note = r[ds.noteColumn!];
            if (label && note) {
              nextTickers.push(`${displayLabel} — ${label}: ${note}`);
            } else if (note) {
              nextTickers.push(`${displayLabel} — ${note}`);
            }
          });
        }
        results.push({
          sourceId: source.id,
          label: displayLabel,
          ok: true,
          rowCount: ds.rows.length,
          headers,
          sampleRow,
          resolvedRole,
          detail: `${ds.rows.length} baris · ${ds.headers.length}/${headers.length} kolom ditampilkan`,
          fetchedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      results.push({
        sourceId: source.id,
        label: displayLabel,
        ok: false,
        headers,
        sampleRow,
        resolvedRole,
        error: err instanceof Error ? err.message : 'Format CSV tidak dapat diproses.',
      });
    }
  });

  // Re-number document codes cleanly across multiple SOP sources
  const numberedSopDocs = nextSopDocs.map((doc, idx) => ({
    ...doc,
    code: `SOP-${String(idx + 1).padStart(2, '0')}`,
  }));

  return {
    datasets: nextDatasets,
    announcements: nextAnnouncements,
    tickerItems: nextTickers,
    sopDocuments: numberedSopDocs,
    results,
  };
}

export default function App() {
  const initialRef = useRef<{
    settings: VideotronSettings;
    isKiosk: boolean;
    isStandaloneSop: boolean;
  } | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialSettings();
  }

  const [settings, setSettings] = useState<VideotronSettings>(initialRef.current.settings);
  const [isKioskMode] = useState<boolean>(initialRef.current.isKiosk);
  const [isStandaloneSop, setIsStandaloneSop] = useState<boolean>(
    initialRef.current.isStandaloneSop,
  );

  const [datasets, setDatasets] = useState<ParsedSheetDataset[]>([]);
  const [announcements, setAnnouncements] = useState<TextAnnouncementItem[]>([]);
  const [tickerItems, setTickerItems] = useState<string[]>([]);
  const [sopDocuments, setSopDocuments] = useState<SopDocument[]>([]);

  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [photoIndex, setPhotoIndex] = useState<number>(0);
  const [failedUnsplash, setFailedUnsplash] = useState<Record<number, boolean>>({});
  const [transitionKey, setTransitionKey] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [sopOpen, setSopOpen] = useState<boolean>(initialRef.current.isStandaloneSop);
  const [controlsVisible, setControlsVisible] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [loadResults, setLoadResults] = useState<SourceLoadResult[]>([]);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const rawCsvCacheRef = useRef<Record<string, string>>({});
  const discoveredSopRef = useRef<SopDocument[]>([]);
  const hideTimerRef = useRef<number | null>(null);

  const slides = useMemo(
    () => buildMultiSourceSlides(datasets, announcements, settings),
    [datasets, announcements, settings],
  );

  const activeSlide = slides[slideIndex % slides.length] || slides[0];

  const activePhoto = useMemo(
    () => getPhotoMeta(photoIndex, settings.backgroundMode, failedUnsplash),
    [photoIndex, settings.backgroundMode, failedUnsplash],
  );

  const handleMarkUnsplashFailed = useCallback((idx: number) => {
    setFailedUnsplash((prev) => (prev[idx] ? prev : {...prev, [idx]: true}));
  }, []);

  const effectiveTickerItems = useMemo(() => {
    if (settings.customTicker.trim()) {
      const manual = settings.customTicker
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      if (manual.length > 0) return manual;
    }
    return tickerItems;
  }, [settings.customTicker, tickerItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }, [settings]);

  // Re-apply column selections & role changes instantaneously from cached CSVs
  const handleUpdateSettings = useCallback((next: VideotronSettings) => {
    setSettings(next);
    const cache = rawCsvCacheRef.current;
    const hasCached = next.sources.some((s) => Boolean(cache[s.id]));
    if (!hasCached) return;

    const compiled = compileSourcesFromCache(next.sources, cache);
    setDatasets(compiled.datasets);
    setAnnouncements(compiled.announcements);
    setTickerItems(compiled.tickerItems);
    setSopDocuments(
      compiled.sopDocuments.length > 0 ? compiled.sopDocuments : discoveredSopRef.current,
    );
    setLoadResults((prev) => {
      const prevErrMap = new Map(prev.filter((r) => !r.ok).map((r) => [r.sourceId, r]));
      const nextIds = new Set(compiled.results.map((r) => r.sourceId));
      const preservedErrors = next.sources
        .filter((s) => !nextIds.has(s.id) && prevErrMap.has(s.id))
        .map((s) => prevErrMap.get(s.id)!);
      return [...compiled.results, ...preservedErrors];
    });
  }, []);

  const loadAllSources = useCallback(
    async (sourcesOverride?: SheetSource[]) => {
      const allSources = sourcesOverride ?? settings.sources;
      const targetSources = allSources.filter(
        (s) => s.enabled && s.sheetUrl.trim().length > 0,
      );

      if (targetSources.length === 0) {
        rawCsvCacheRef.current = {};
        discoveredSopRef.current = [];
        setDatasets([]);
        setAnnouncements([]);
        setTickerItems([]);
        setSopDocuments([]);
        setLoadResults([]);
        setGlobalError('Tambahkan minimal satu sumber Google Sheets yang aktif dengan URL valid.');
        return;
      }

      setLoading(true);
      setGlobalError(null);

      const errorResults: SourceLoadResult[] = [];
      const fetched = await Promise.allSettled(
        targetSources.map(async (source) => {
          const {csv} = await fetchSheetSourceCsv(source);
          return {source, csv};
        }),
      );

      const nextCache: Record<string, string> = {};
      fetched.forEach((outcome, idx) => {
        const source = targetSources[idx];
        const displayLabel =
          source.label.trim() || source.worksheetName.trim() || `Sheet ${idx + 1}`;
        if (outcome.status === 'rejected') {
          errorResults.push({
            sourceId: source.id,
            label: displayLabel,
            ok: false,
            error:
              outcome.reason instanceof Error
                ? outcome.reason.message
                : 'Gagal memuat worksheet.',
          });
          return;
        }
        nextCache[source.id] = outcome.value.csv;
      });

      rawCsvCacheRef.current = nextCache;
      const compiled = compileSourcesFromCache(allSources, nextCache);

      // Auto-discover a tab named "SOP" in any configured Google Spreadsheet if no explicit SOP source exists
      let finalSopDocs = compiled.sopDocuments;
      discoveredSopRef.current = [];
      if (finalSopDocs.length === 0) {
        const seenSheetIds = new Set<string>();
        const uniqueSheetUrls: string[] = [];
        for (const s of targetSources) {
          const match = s.sheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
          if (match && match[1] && !seenSheetIds.has(match[1])) {
            seenSheetIds.add(match[1]);
            uniqueSheetUrls.push(s.sheetUrl);
          }
        }
        if (uniqueSheetUrls.length > 0) {
          const sopProbes = await Promise.allSettled(
            uniqueSheetUrls.map(async (url, idx) => {
              const probeSource: SheetSource = {
                id: `auto_sop_${idx}`,
                label: 'SOP',
                sheetUrl: url,
                worksheetName: 'SOP',
                worksheetGid: '',
                role: 'sop',
                enabled: true,
              };
              const {csv} = await fetchSheetSourceCsv(probeSource);
              if (!isLikelySopCsv(csv)) return [];
              return parseSopDocumentsFromCsv(csv, 'SOP');
            }),
          );
          const autoDocs: SopDocument[] = [];
          sopProbes.forEach((p) => {
            if (p.status === 'fulfilled' && p.value.length > 0) {
              autoDocs.push(...p.value);
            }
          });
          if (autoDocs.length > 0) {
            finalSopDocs = autoDocs.map((doc, idx) => ({
              ...doc,
              code: `SOP-${String(idx + 1).padStart(2, '0')}`,
            }));
            discoveredSopRef.current = finalSopDocs;
          }
        }
      }

      setDatasets(compiled.datasets);
      setAnnouncements(compiled.announcements);
      setTickerItems(compiled.tickerItems);
      setSopDocuments(finalSopDocs);
      setLoadResults([...compiled.results, ...errorResults]);
      setSlideIndex(0);
      setTransitionKey((k) => k + 1);
      setLoading(false);

      const okCount = compiled.results.filter((r) => r.ok).length;
      if (okCount === 0 && errorResults.length > 0) {
        setGlobalError(
          'Semua sumber Google Sheets gagal dimuat. Periksa izin berbagi atau GID/nama worksheet.',
        );
      }
    },
    [settings.sources],
  );

  useEffect(() => {
    const initialSources = initialRef.current?.settings.sources || [];
    if (initialSources.some((s) => s.enabled && s.sheetUrl.trim())) {
      void loadAllSources(initialSources);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const minutes = settings.refreshMinutes;
    const hasEnabled = settings.sources.some((s) => s.enabled && s.sheetUrl.trim());
    if (!minutes || minutes <= 0 || !hasEnabled) return;

    const timer = window.setInterval(() => {
      void loadAllSources();
    }, minutes * 60 * 1000);

    return () => window.clearInterval(timer);
  }, [settings.refreshMinutes, settings.sources, loadAllSources]);

  const goNextSlide = useCallback(() => {
    setSlideIndex((prev) => (prev + 1) % slides.length);
    setPhotoIndex((prev) => (prev + 1) % 50);
    setTransitionKey((k) => k + 1);
  }, [slides.length]);

  const goPrevSlide = useCallback(() => {
    setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
    setPhotoIndex((prev) => (prev - 1 + 50) % 50);
    setTransitionKey((k) => k + 1);
  }, [slides.length]);

  useEffect(() => {
    if (!isPlaying || settingsOpen || pinModalOpen || sopOpen) return;
    const intervalMs = Math.max(3, settings.slideDurationSec) * 1000;
    const timer = window.setInterval(() => {
      goNextSlide();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, settingsOpen, pinModalOpen, sopOpen, settings.slideDurationSec, goNextSlide]);

  useEffect(() => {
    if (slideIndex >= slides.length) {
      setSlideIndex(0);
    }
  }, [slides.length, slideIndex]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleUserActivity = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (!settingsOpen && !pinModalOpen) {
        setControlsVisible(false);
      }
    }, 2800);
  }, [settingsOpen, pinModalOpen]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const requestOpenSettings = useCallback(() => {
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    setPinModalOpen(true);
  }, [settingsOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (pinModalOpen) {
          setPinModalOpen(false);
          return;
        }
        if (sopOpen) {
          setSopOpen(false);
          if (isStandaloneSop) {
            setIsStandaloneSop(false);
            window.history.replaceState({}, '', '/');
          }
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
      }

      if (isInputFocused) return;

      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
        handleUserActivity();
      } else if (e.key === 'ArrowRight') {
        goNextSlide();
        handleUserActivity();
      } else if (e.key === 'ArrowLeft') {
        goPrevSlide();
        handleUserActivity();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        requestOpenSettings();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settingsOpen,
    pinModalOpen,
    sopOpen,
    isStandaloneSop,
    goNextSlide,
    goPrevSlide,
    toggleFullscreen,
    handleUserActivity,
    requestOpenSettings,
  ]);

  const sopShareUrl = useMemo(() => {
    const base = `${window.location.origin}/`;
    const params = new URLSearchParams();
    params.set('sop', '1');
    if (settings.title.trim()) params.set('title', settings.title.trim());

    const activeSources = settings.sources
      .filter((s) => s.enabled && s.sheetUrl.trim())
      .map((s) => ({
        l: s.label,
        u: s.sheetUrl.trim(),
        w: s.worksheetName.trim(),
        g: s.worksheetGid.trim(),
        r: s.role,
        ...(s.selectedColumns && s.selectedColumns.length > 0 ? {c: s.selectedColumns} : {}),
        ...(s.labelColumnOverride ? {lc: s.labelColumnOverride} : {}),
        ...(s.noteColumnOverride ? {nc: s.noteColumnOverride} : {}),
      }));

    if (activeSources.length > 0) {
      try {
        const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(activeSources))));
        params.set('sources', encoded);
      } catch {
        // ignore encoding errors
      }
    }
    return `${base}?${params.toString()}`;
  }, [settings.title, settings.sources]);

  const handleCloseSop = useCallback(() => {
    setSopOpen(false);
    if (isStandaloneSop) {
      setIsStandaloneSop(false);
      window.history.replaceState({}, '', '/');
    }
  }, [isStandaloneSop]);

  const hasAnyLoadedData = datasets.length > 0 || announcements.length > 0;

  return (
    <div
      onMouseMove={handleUserActivity}
      onClick={handleUserActivity}
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#080C12] text-white select-none"
    >
      <BackgroundSlideshow
        photoIndex={photoIndex}
        backgroundMode={settings.backgroundMode}
        backdropOpacity={settings.backdropOpacity}
        kenBurns={settings.kenBurns}
        transitionKey={transitionKey}
        isShowcaseSlide={activeSlide.kind === 'showcase'}
        failedUnsplash={failedUnsplash}
        onMarkUnsplashFailed={handleMarkUnsplashFailed}
      />

      <TopBroadcastBar
        title={settings.title}
        subtitle={settings.subtitle}
        activeSlide={activeSlide}
        slideIndex={slideIndex % slides.length}
        totalSlides={slides.length}
        slideDurationSec={settings.slideDurationSec}
        progressKey={transitionKey}
        isPlaying={isPlaying && !settingsOpen && !pinModalOpen && !sopOpen}
        sourceLabel={activeSlide.sourceLabel}
        sopCount={sopDocuments.length}
        onOpenSop={() => setSopOpen(true)}
      />

      <main
        className={`print-hide relative z-10 flex flex-1 min-h-0 w-full items-stretch justify-center px-6 py-3 lg:px-10 lg:py-4 transition-[padding] duration-300 ${
          sopDocuments.length > 0 && (settings.showSopQr ?? true) && !sopOpen
            ? 'sm:pr-[190px] lg:pr-[210px]'
            : ''
        }`}
      >
        <div
          key={`slide-${activeSlide.id}-${transitionKey}`}
          className="animate-slide-enter flex h-full w-full max-w-[1640px] min-h-0 flex-col"
        >
          <SlideRenderer
            slide={activeSlide}
            dataset={activeSlide.dataset}
            activePhoto={activePhoto}
            hasAnySource={hasAnyLoadedData}
            onOpenSettings={requestOpenSettings}
          />
        </div>
      </main>

      <RunningTicker
        items={effectiveTickerItems}
        speedPxPerSec={settings.tickerSpeedPxPerSec || 48}
      />

      {sopDocuments.length > 0 && (settings.showSopQr ?? true) && !sopOpen && (
        <SopQrCard
          sopUrl={sopShareUrl}
          sopCount={sopDocuments.length}
          onOpenSop={() => setSopOpen(true)}
        />
      )}

      <div
        className={`print-hide fixed bottom-[54px] right-5 lg:right-8 z-30 flex items-center gap-1.5 rounded-lg bg-[#0B1119]/88 backdrop-blur-md border border-white/15 p-1.5 transition-opacity duration-200 ${
          controlsVisible || settingsOpen || pinModalOpen
            ? 'opacity-100 pointer-events-auto'
            : isKioskMode
              ? 'opacity-0 pointer-events-none'
              : 'opacity-20 hover:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={goPrevSlide}
          title="Slide sebelumnya (←)"
          aria-label="Slide sebelumnya"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-200 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          title={isPlaying ? 'Jeda (Spasi)' : 'Putar (Spasi)'}
          aria-label={isPlaying ? 'Jeda slideshow' : 'Putar slideshow'}
          className="flex h-8 w-8 items-center justify-center rounded-md text-amber-300 hover:bg-white/12 hover:text-amber-200 transition-colors cursor-pointer"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={goNextSlide}
          title="Slide berikutnya (→)"
          aria-label="Slide berikutnya"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-200 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-white/15" aria-hidden="true" />

        <button
          type="button"
          onClick={toggleFullscreen}
          title="Layar penuh TV (F)"
          aria-label="Layar penuh TV"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-200 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={requestOpenSettings}
          title="Pengaturan Google Sheets (S — memerlukan PIN)"
          aria-label="Buka pengaturan"
          className="flex h-8 items-center gap-1.5 rounded-md bg-amber-500/90 px-2.5 text-xs font-semibold text-[#0B0F14] hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Pengaturan</span>
        </button>
      </div>

      <PinModal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onSuccess={() => {
          setPinModalOpen(false);
          setSettingsOpen(true);
        }}
      />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onLoadAllSources={loadAllSources}
        onToggleFullscreen={toggleFullscreen}
        loading={loading}
        loadResults={loadResults}
        globalError={globalError}
        loadedDatasetCount={datasets.length}
        loadedAnnouncementCount={announcements.length}
        loadedTickerCount={tickerItems.length}
        loadedSopCount={sopDocuments.length}
        onOpenSop={() => setSopOpen(true)}
      />

      <SopModal
        open={sopOpen}
        standalone={isStandaloneSop}
        documents={sopDocuments}
        projectTitle={settings.title}
        projectSubtitle={settings.subtitle}
        sopUrl={sopShareUrl}
        loading={loading}
        onClose={handleCloseSop}
      />
    </div>
  );
}
