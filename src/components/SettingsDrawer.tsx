import {useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Columns3,
  Copy,
  Download,
  Maximize2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {CSV_TEMPLATE_CONTENT} from '../data/sampleData';
import {
  BackdropOpacity,
  BackgroundMode,
  SheetSource,
  SourceLoadResult,
  SourceRole,
  VideotronSettings,
} from '../types/videotron';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: VideotronSettings;
  onUpdateSettings: (next: VideotronSettings) => void;
  onLoadAllSources: (sourcesOverride?: SheetSource[]) => Promise<void>;
  onToggleFullscreen: () => void;
  loading: boolean;
  loadResults: SourceLoadResult[];
  globalError: string | null;
  loadedDatasetCount: number;
  loadedAnnouncementCount: number;
  loadedTickerCount: number;
  loadedSopCount: number;
  onOpenSop: () => void;
}

type TabKey = 'data' | 'columns' | 'display' | 'kiosk';

function createSourceId(): string {
  return `src_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function SettingsDrawer({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onLoadAllSources,
  onToggleFullscreen,
  loading,
  loadResults,
  globalError,
  loadedDatasetCount,
  loadedAnnouncementCount,
  loadedTickerCount,
  loadedSopCount,
  onOpenSop,
}: SettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('data');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const updateField = <K extends keyof VideotronSettings>(key: K, value: VideotronSettings[K]) => {
    onUpdateSettings({...settings, [key]: value});
  };

  const toggleSlide = (key: keyof VideotronSettings['enabledSlides']) => {
    onUpdateSettings({
      ...settings,
      enabledSlides: {
        ...settings.enabledSlides,
        [key]: !settings.enabledSlides[key],
      },
    });
  };

  const handleAddSource = () => {
    const nextIndex = settings.sources.length + 1;
    const newSource: SheetSource = {
      id: createSourceId(),
      label: `Sheet ${nextIndex}`,
      sheetUrl: '',
      worksheetName: '',
      worksheetGid: '',
      role: 'auto',
      enabled: true,
    };
    onUpdateSettings({
      ...settings,
      sources: [...settings.sources, newSource],
    });
  };

  const handleDuplicateWorksheet = (base: SheetSource) => {
    const sibling: SheetSource = {
      id: createSourceId(),
      label: `${base.label || 'Sheet'} — Tab Baru`,
      sheetUrl: base.sheetUrl,
      worksheetName: '',
      worksheetGid: '',
      role: base.role,
      enabled: true,
    };
    const idx = settings.sources.findIndex((s) => s.id === base.id);
    const next = [...settings.sources];
    next.splice(idx + 1, 0, sibling);
    onUpdateSettings({...settings, sources: next});
  };

  const handleUpdateSource = (id: string, patch: Partial<SheetSource>) => {
    onUpdateSettings({
      ...settings,
      sources: settings.sources.map((s) => {
        if (s.id !== id) return s;
        const next: SheetSource = {...s, ...patch};
        if (typeof patch.sheetUrl === 'string' && !next.worksheetGid.trim()) {
          const gidMatch = patch.sheetUrl.match(/[?&#]gid=(\d+)/);
          if (gidMatch && gidMatch[1]) {
            next.worksheetGid = gidMatch[1];
          }
        }
        return next;
      }),
    });
  };

  const handleRemoveSource = (id: string) => {
    onUpdateSettings({
      ...settings,
      sources: settings.sources.filter((s) => s.id !== id),
    });
  };

  const resultById = new Map(loadResults.map((r) => [r.sourceId, r]));

  const getActiveColumns = (source: SheetSource, allHeaders: string[]): string[] => {
    if (source.selectedColumns && source.selectedColumns.length > 0) {
      const valid = source.selectedColumns.filter((h) => allHeaders.includes(h));
      if (valid.length > 0) return valid;
    }
    return allHeaders;
  };

  const handleToggleColumn = (source: SheetSource, header: string, allHeaders: string[]) => {
    const current = getActiveColumns(source, allHeaders);
    const exists = current.includes(header);
    let next: string[];
    if (exists) {
      if (current.length <= 1) return; // keep at least 1 column
      next = current.filter((h) => h !== header);
    } else {
      next = [...current, header];
    }
    handleUpdateSource(source.id, {selectedColumns: next});
  };

  const handleMoveColumn = (
    source: SheetSource,
    header: string,
    allHeaders: string[],
    direction: -1 | 1,
  ) => {
    const current = [...getActiveColumns(source, allHeaders)];
    const idx = current.indexOf(header);
    if (idx < 0) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= current.length) return;
    const temp = current[idx];
    current[idx] = current[swapIdx];
    current[swapIdx] = temp;
    handleUpdateSource(source.id, {selectedColumns: current});
  };

  const buildKioskUrl = () => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams();
    params.set('kiosk', '1');
    if (settings.slideDurationSec !== 6) params.set('interval', String(settings.slideDurationSec));
    if (settings.tickerSpeedPxPerSec !== 48) {
      params.set('tickerSpeed', String(settings.tickerSpeedPxPerSec));
    }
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
        // fallback if encoding fails
      }
    }
    return `${base}?${params.toString()}`;
  };

  const handleCopyKioskUrl = async () => {
    try {
      await navigator.clipboard.writeText(buildKioskUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE_CONTENT], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template-videotron-konstruksi.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="print-hide fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Tutup panel pengaturan"
        onClick={onClose}
        className="flex-1 bg-black/55 backdrop-blur-[2px] cursor-pointer"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Videotron"
        className="relative flex h-full w-full max-w-[560px] flex-col bg-[#0D131C] text-slate-100 border-l border-white/12 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
              Pengaturan Videotron
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sumber Google Sheets, pemilihan kolom, tampilan, dan mode TV
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Clear Tabs — including dedicated Pilih Kolom tab */}
        <div className="flex items-center gap-1 border-b border-white/10 px-5 py-3">
          {(
            [
              {id: 'data', label: `Sumber (${settings.sources.length})`},
              {id: 'columns', label: 'Pilih Kolom'},
              {id: 'display', label: 'Tampilan'},
              {id: 'kiosk', label: 'Mode TV'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-amber-500 text-[#0B0F14]'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {activeTab === 'data' && (
            <>
              <div className="rounded-lg bg-white/[0.04] border border-white/10 p-4 text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">Multi Spreadsheet &amp; Multi Worksheet</p>
                <p className="mt-1">
                  Tambahkan link Google Sheets sebanyak yang dibutuhkan. Setelah dimuat, buka tab{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('columns')}
                    className="font-semibold text-amber-300 underline hover:text-amber-200 cursor-pointer"
                  >
                    Pilih Kolom
                  </button>{' '}
                  untuk mengatur kolom mana saja yang ditampilkan dan urutannya. Untuk{' '}
                  <span className="text-amber-300">SOP &amp; QR</span>, gunakan kolom{' '}
                  <span className="text-white">Nama SOP, Langkah, Keterangan</span> (tab bernama{' '}
                  <span className="text-amber-300">SOP</span> juga dideteksi otomatis).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleAddSource}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/12 px-4 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Sumber Sheet
                </button>
                <button
                  type="button"
                  onClick={() => void onLoadAllSources()}
                  disabled={loading || settings.sources.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#0B0F14] hover:bg-amber-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'Memuat...' : 'Muat Semua Sumber'}
                </button>
              </div>

              {globalError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200 leading-relaxed">
                  {globalError}
                </div>
              )}

              {settings.sources.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-200">
                    Belum ada sumber Google Sheets
                  </p>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    Klik <span className="text-amber-300">Tambah Sumber Sheet</span> untuk mulai
                    menghubungkan data asli Anda.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {settings.sources.map((src, idx) => {
                    const res = resultById.get(src.id);
                    return (
                      <div
                        key={src.id}
                        className={`rounded-xl border p-4 space-y-3 transition-colors ${
                          src.enabled
                            ? 'border-white/15 bg-white/[0.03]'
                            : 'border-white/8 bg-white/[0.01] opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={src.enabled}
                              onChange={(e) =>
                                handleUpdateSource(src.id, {enabled: e.target.checked})
                              }
                              className="h-4 w-4 accent-amber-500 shrink-0"
                            />
                            <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                              Sumber {idx + 1}
                            </span>
                          </label>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDuplicateWorksheet(src)}
                              title="Tambah worksheet lain dari link spreadsheet ini"
                              className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="h-3 w-3" />
                              Tab Lain
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSource(src.id)}
                              title="Hapus sumber"
                              aria-label="Hapus sumber"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Nama Label / Judul
                            </label>
                            <input
                              type="text"
                              value={src.label}
                              onChange={(e) =>
                                handleUpdateSource(src.id, {label: e.target.value})
                              }
                              placeholder="Mis: Paket Gedung A"
                              className="w-full rounded-md border border-white/15 bg-[#080C12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Peran Data
                            </label>
                            <select
                              value={src.role}
                              onChange={(e) =>
                                handleUpdateSource(src.id, {role: e.target.value as SourceRole})
                              }
                              className="w-full rounded-md border border-white/15 bg-[#080C12] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                            >
                              <option value="auto">Deteksi Otomatis</option>
                              <option value="data">Tabel &amp; Grafik</option>
                              <option value="text">Slide Teks / Pengumuman</option>
                              <option value="ticker">Teks Berjalan (Ticker)</option>
                              <option value="sop">SOP &amp; QR (Prosedur)</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Link Google Sheets / CSV
                          </label>
                          <input
                            type="url"
                            value={src.sheetUrl}
                            onChange={(e) =>
                              handleUpdateSource(src.id, {sheetUrl: e.target.value})
                            }
                            placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=0"
                            className="w-full rounded-md border border-white/15 bg-[#080C12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Nama Worksheet <span className="text-slate-500">(opsional)</span>
                            </label>
                            <input
                              type="text"
                              value={src.worksheetName}
                              onChange={(e) =>
                                handleUpdateSource(src.id, {worksheetName: e.target.value})
                              }
                              placeholder="Mis: Sheet1 / Rekap"
                              className="w-full rounded-md border border-white/15 bg-[#080C12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              GID Tab <span className="text-slate-500">(opsional)</span>
                            </label>
                            <input
                              type="text"
                              value={src.worksheetGid}
                              onChange={(e) =>
                                handleUpdateSource(src.id, {worksheetGid: e.target.value})
                              }
                              placeholder="Mis: 0"
                              className="w-full rounded-md border border-white/15 bg-[#080C12] px-3 py-2 text-xs font-mono-tabular text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                            />
                          </div>
                        </div>

                        {res && (
                          <div className="flex items-center justify-between gap-3 pt-1">
                            <p
                              className={`text-[11px] leading-relaxed ${
                                res.ok ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {res.ok ? `Terhubung · ${res.detail}` : `Gagal · ${res.error}`}
                            </p>
                            {res.ok && res.headers && res.headers.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('columns')}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                              >
                                <Columns3 className="h-3 w-3" />
                                Atur Kolom
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Interval Sinkronisasi Ulang Otomatis
                </label>
                <select
                  value={settings.refreshMinutes}
                  onChange={(e) => updateField('refreshMinutes', Number(e.target.value))}
                  className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value={1}>Setiap 1 menit</option>
                  <option value={5}>Setiap 5 menit</option>
                  <option value={15}>Setiap 15 menit</option>
                  <option value={30}>Setiap 30 menit</option>
                  <option value={0}>Hanya manual</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh Template Format CSV
              </button>

              <div className="border-t border-white/10 pt-3.5 text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Worksheet data:{' '}
                  <strong className="font-mono-tabular text-slate-200">{loadedDatasetCount}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Slide teks:{' '}
                  <strong className="font-mono-tabular text-slate-200">
                    {loadedAnnouncementCount}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Teks berjalan:{' '}
                  <strong className="font-mono-tabular text-slate-200">{loadedTickerCount}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Dokumen SOP:{' '}
                  <strong className="font-mono-tabular text-amber-300">{loadedSopCount}</strong>
                </span>
                {loadedSopCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSop();
                    }}
                    className="ml-auto text-xs font-semibold text-amber-300 underline hover:text-amber-200 cursor-pointer"
                  >
                    Buka &amp; Cetak SOP
                  </button>
                )}
              </div>
            </>
          )}

          {/* DEDICATED COLUMN PICKER & ORDERING TAB */}
          {activeTab === 'columns' && (
            <>
              <div className="rounded-lg bg-white/[0.04] border border-white/10 p-4 text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">Atur Kolom yang Ditampilkan</p>
                <p className="mt-1">
                  Centang kolom yang ingin tampil pada{' '}
                  <span className="text-amber-300">Tabel, Grafik, Slide Teks,</span> atau{' '}
                  <span className="text-amber-300">Teks Berjalan</span>. Gunakan panah{' '}
                  <span className="text-white">↑ ↓</span> untuk mengatur urutan kolom dari kiri ke
                  kanan. Semua perubahan langsung diterapkan ke layar videotron.
                </p>
              </div>

              {settings.sources.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-200">
                    Belum ada sumber sheet ditambahkan
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('data')}
                    className="mt-3 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-[#0B0F14] hover:bg-amber-400 transition-colors cursor-pointer"
                  >
                    Ke Tab Sumber Data
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {settings.sources.map((src, idx) => {
                    const res = resultById.get(src.id);
                    const allHeaders = res?.headers || [];
                    const activeCols =
                      allHeaders.length > 0 ? getActiveColumns(src, allHeaders) : [];
                    const hiddenCols = allHeaders.filter((h) => !activeCols.includes(h));
                    const isDataRole = res?.resolvedRole === 'data' || src.role === 'data';

                    return (
                      <div
                        key={src.id}
                        className="rounded-xl border border-white/15 bg-white/[0.03] p-4 space-y-3.5"
                      >
                        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-white truncate">
                              {src.label || `Sumber ${idx + 1}`}
                            </h3>
                            <p className="text-[11px] text-amber-300/90">
                              {res?.resolvedRole === 'ticker'
                                ? 'Peran: Teks Berjalan'
                                : res?.resolvedRole === 'text'
                                  ? 'Peran: Slide Teks'
                                  : res?.resolvedRole === 'sop'
                                    ? 'Peran: SOP & QR'
                                    : res?.resolvedRole === 'data'
                                      ? 'Peran: Tabel & Grafik'
                                      : 'Belum dimuat'}
                            </p>
                          </div>
                          {allHeaders.length > 0 && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSource(src.id, {selectedColumns: allHeaders})
                                }
                                className="text-[11px] font-medium text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                              >
                                Semua
                              </button>
                              <span className="text-slate-600">·</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSource(src.id, {
                                    selectedColumns: allHeaders.slice(0, Math.min(3, allHeaders.length)),
                                  })
                                }
                                className="text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
                              >
                                3 Pertama
                              </button>
                            </div>
                          )}
                        </div>

                        {allHeaders.length === 0 ? (
                          <div className="py-3 text-center">
                            <p className="text-xs text-slate-400">
                              Daftar kolom belum terbaca untuk sumber ini.
                            </p>
                            <button
                              type="button"
                              onClick={() => void onLoadAllSources()}
                              disabled={loading}
                              className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-[#0B0F14] hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <RefreshCw
                                className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`}
                              />
                              Muat Daftar Kolom
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Selected / Ordered Columns */}
                            <div className="space-y-1.5">
                              <p className="text-[11px] font-semibold text-emerald-300">
                                Ditampilkan ({activeCols.length}/{allHeaders.length}) — urutan
                                sesuai daftar:
                              </p>
                              <div className="space-y-1.5">
                                {activeCols.map((col, cIdx) => (
                                  <div
                                    key={`act-${col}`}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2"
                                  >
                                    <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={true}
                                        disabled={activeCols.length <= 1}
                                        onChange={() => handleToggleColumn(src, col, allHeaders)}
                                        className="h-4 w-4 accent-amber-500 shrink-0"
                                      />
                                      <span className="text-xs font-mono-tabular text-amber-300/80 shrink-0">
                                        {cIdx + 1}.
                                      </span>
                                      <span className="text-xs font-semibold text-white truncate">
                                        {col}
                                      </span>
                                    </label>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleMoveColumn(src, col, allHeaders, -1)}
                                        disabled={cIdx === 0}
                                        aria-label="Geser ke atas"
                                        className="flex h-6 w-6 items-center justify-center rounded border border-white/12 text-slate-200 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowUp className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMoveColumn(src, col, allHeaders, 1)}
                                        disabled={cIdx === activeCols.length - 1}
                                        aria-label="Geser ke bawah"
                                        className="flex h-6 w-6 items-center justify-center rounded border border-white/12 text-slate-200 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowDown className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Hidden Columns */}
                            {hiddenCols.length > 0 && (
                              <div className="space-y-1.5 pt-1">
                                <p className="text-[11px] font-medium text-slate-400">
                                  Disembunyikan ({hiddenCols.length}):
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {hiddenCols.map((col) => (
                                    <button
                                      key={`hid-${col}`}
                                      type="button"
                                      onClick={() => handleToggleColumn(src, col, allHeaders)}
                                      className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-amber-400/50 hover:text-amber-200 transition-colors cursor-pointer"
                                    >
                                      <Plus className="h-3 w-3" />
                                      <span className="truncate max-w-[160px]">{col}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Label / Note column overrides for Tabel & Grafik */}
                            {isDataRole && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-white/10 pt-3">
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Kolom Utama / Sumbu X Grafik
                                  </label>
                                  <select
                                    value={src.labelColumnOverride || ''}
                                    onChange={(e) =>
                                      handleUpdateSource(src.id, {
                                        labelColumnOverride: e.target.value || undefined,
                                      })
                                    }
                                    className="w-full rounded-md border border-white/15 bg-[#080C12] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                                  >
                                    <option value="">Otomatis</option>
                                    {allHeaders.map((h) => (
                                      <option key={h} value={h}>
                                        {h}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Kolom Catatan / Deskripsi
                                  </label>
                                  <select
                                    value={src.noteColumnOverride || ''}
                                    onChange={(e) =>
                                      handleUpdateSource(src.id, {
                                        noteColumnOverride: e.target.value || undefined,
                                      })
                                    }
                                    className="w-full rounded-md border border-white/15 bg-[#080C12] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                                  >
                                    <option value="">Otomatis</option>
                                    <option value="__none__">Jangan Tampilkan</option>
                                    {allHeaders.map((h) => (
                                      <option key={h} value={h}>
                                        {h}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            )}

                            {/* Live 1-row preview */}
                            {res?.sampleRow && (
                              <div className="rounded-lg bg-[#080C12] border border-white/10 p-3">
                                <p className="text-[10.5px] font-medium text-slate-400 mb-1">
                                  Pratinjau baris pertama:
                                </p>
                                <p className="text-xs text-amber-100 leading-relaxed break-words">
                                  {activeCols
                                    .map((h) => res.sampleRow?.[h]?.trim() || '')
                                    .filter(Boolean)
                                    .join('  —  ') || '(Baris pertama kosong)'}
                                </p>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'display' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Judul Videotron
                </label>
                <input
                  type="text"
                  value={settings.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Subjudul / Lokasi Proyek
                </label>
                <input
                  type="text"
                  value={settings.subtitle}
                  onChange={(e) => updateField('subtitle', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                    Durasi Ganti Slide (detik)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={settings.slideDurationSec}
                    onChange={(e) =>
                      updateField(
                        'slideDurationSec',
                        Math.max(3, Math.min(60, Number(e.target.value) || 6)),
                      )
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-semibold text-slate-200">
                      Kecepatan Teks Berjalan
                    </label>
                    <span className="text-xs font-mono-tabular text-amber-300">
                      {settings.tickerSpeedPxPerSec <= 35
                        ? 'Sangat Pelan'
                        : settings.tickerSpeedPxPerSec <= 55
                          ? 'Pelan (Nyaman)'
                          : settings.tickerSpeedPxPerSec <= 80
                            ? 'Sedang'
                            : 'Cepat'}{' '}
                      · {settings.tickerSpeedPxPerSec} px/dtk
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={110}
                    step={2}
                    value={settings.tickerSpeedPxPerSec}
                    onChange={(e) =>
                      updateField('tickerSpeedPxPerSec', Number(e.target.value) || 48)
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10.5px] text-slate-400">
                    <span>Sangat Pelan</span>
                    <span>Pelan</span>
                    <span>Sedang</span>
                    <span>Cepat</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Sumber Gambar Latar Belakang
                </label>
                <select
                  value={settings.backgroundMode}
                  onChange={(e) => updateField('backgroundMode', e.target.value as BackgroundMode)}
                  className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="hybrid">Hybrid (HD Lokal + 50 Foto Unsplash)</option>
                  <option value="unsplash50">50 Foto Unsplash Tema Konstruksi</option>
                  <option value="local">6 Foto Konstruksi HD Lokal</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Kecerahan Gambar Latar Belakang
                </label>
                <select
                  value={settings.backdropOpacity}
                  onChange={(e) => updateField('backdropOpacity', e.target.value as BackdropOpacity)}
                  className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="vivid">Cerah &amp; Tajam (Seperti Layar Iklan)</option>
                  <option value="balanced">Seimbang</option>
                  <option value="dim">Redup (Ruangan Terang / Fokus Tabel)</option>
                </select>
              </div>

              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 cursor-pointer">
                <span className="text-sm text-slate-200">Efek gerak halus latar belakang</span>
                <input
                  type="checkbox"
                  checked={settings.kenBurns}
                  onChange={(e) => updateField('kenBurns', e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 cursor-pointer">
                <div>
                  <span className="block text-sm text-slate-200">
                    Tampilkan Kode QR SOP di layar
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Muncul otomatis saat data SOP tersedia agar rekan bisa memindai &amp; mencetak
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showSopQr ?? true}
                  onChange={(e) => updateField('showSopQr', e.target.checked)}
                  className="h-4 w-4 accent-amber-500 shrink-0"
                />
              </label>

              <div>
                <p className="text-xs font-semibold text-slate-200 mb-2">Jenis Slide Aktif</p>
                <div className="space-y-2">
                  {(
                    [
                      ['showcase', 'Slide Iklan / Foto Visual Penuh'],
                      ['text', 'Slide Teks & Ringkasan KPI'],
                      ['table', 'Slide Tabel Data Proyek'],
                      ['bar', 'Slide Grafik Batang'],
                      ['area', 'Slide Grafik Tren / Kurva'],
                      ['donut', 'Slide Diagram Donut Status'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between rounded-lg border border-white/10 px-3.5 py-2.5 text-sm text-slate-200 hover:bg-white/[0.03] cursor-pointer"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={settings.enabledSlides[key]}
                        onChange={() => toggleSlide(key)}
                        className="h-4 w-4 accent-amber-500"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Teks Berjalan Manual{' '}
                  <span className="font-normal text-slate-400">(pisahkan dengan | )</span>
                </label>
                <textarea
                  rows={3}
                  value={settings.customTicker}
                  onChange={(e) => updateField('customTicker', e.target.value)}
                  placeholder="Kosongkan agar otomatis memakai teks dari worksheet berperan Teks Berjalan."
                  className="w-full rounded-lg border border-white/15 bg-[#080C12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </>
          )}

          {activeTab === 'kiosk' && (
            <>
              <div className="rounded-lg bg-white/[0.04] border border-white/10 p-4 text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">Tautan khusus layar TV / Kiosk</p>
                <p className="mt-1">
                  Tautan ini sudah memuat seluruh spreadsheet, worksheet, pilihan kolom, dan
                  kecepatan teks berjalan. Buka di Smart TV agar pengunjung hanya melihat videotron
                  layar penuh tanpa kontrol.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  URL Kiosk Siap Pakai
                </label>
                <div className="rounded-lg border border-white/15 bg-[#080C12] p-3 text-xs font-mono-tabular text-amber-200 break-all max-h-36 overflow-y-auto">
                  {buildKioskUrl()}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyKioskUrl()}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#0B0F14] hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Tautan Disalin' : 'Salin Tautan Kiosk'}
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
                Aktifkan Layar Penuh TV
              </button>

              <div className="border-t border-white/10 pt-4">
                <p className="text-xs font-semibold text-slate-200 mb-2.5">Pintasan Keyboard</p>
                <div className="space-y-2 text-xs text-slate-300">
                  {[
                    ['Spasi', 'Jeda atau lanjutkan pergantian slide'],
                    ['← / →', 'Pindah slide sebelumnya / berikutnya'],
                    ['F', 'Masuk atau keluar layar penuh'],
                    ['S', 'Buka panel pengaturan (dengan PIN)'],
                    ['Esc', 'Tutup panel pengaturan / modal PIN'],
                  ].map(([key, desc]) => (
                    <div key={key} className="flex items-center justify-between gap-4">
                      <span>{desc}</span>
                      <span className="font-mono-tabular text-amber-300 shrink-0">{key}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
