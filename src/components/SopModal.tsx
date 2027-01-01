import {useEffect, useMemo, useRef, useState} from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import {SopDocument} from '../types/videotron';

interface SopModalProps {
  open: boolean;
  standalone?: boolean;
  documents: SopDocument[];
  projectTitle: string;
  projectSubtitle: string;
  sopUrl: string;
  loading?: boolean;
  onClose?: () => void;
}

type PrintScope = 'single' | 'all';

function SopPrintableArticle({
  doc,
  projectTitle,
  projectSubtitle,
  qrDataUrl,
  printedDate,
  isFirst,
  totalCount,
  docIndex,
}: {
  doc: SopDocument;
  projectTitle: string;
  projectSubtitle: string;
  qrDataUrl: string;
  printedDate: string;
  isFirst: boolean;
  totalCount: number;
  docIndex: number;
}) {
  return (
    <article
      className={`sop-print-sheet mx-auto w-full max-w-[820px] rounded-xl bg-white text-slate-900 shadow-2xl shadow-black/35 border border-slate-200 overflow-hidden ${
        !isFirst ? 'sop-print-doc-break mt-8' : ''
      }`}
    >
      {/* Top Amber Accent Strip */}
      <div className="h-2 w-full bg-amber-500" aria-hidden="true" />

      <div className="p-6 sm:p-10">
        {/* Official Document Header */}
        <header className="sop-print-avoid-break flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b-2 border-slate-900 pb-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 text-[11px] font-bold tracking-[0.16em] text-amber-600 uppercase">
              <span className="inline-block h-[2px] w-6 bg-amber-500" aria-hidden="true" />
              Standar Operasional Prosedur
            </div>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold leading-tight text-slate-950 tracking-tight">
              {doc.title}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-slate-600">
              {projectTitle}
              {projectSubtitle ? ` — ${projectSubtitle}` : ''}
            </p>

            {/* Compact Official Metadata Grid */}
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700">
              <div>
                <span className="text-slate-400 font-medium">No. Dokumen: </span>
                <span className="font-mono-tabular font-bold text-slate-900">{doc.code}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">Sumber: </span>
                <span className="font-semibold text-slate-900">{doc.sourceLabel}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">Jumlah Langkah: </span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {doc.steps.length} tahapan
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">Tanggal Cetak: </span>
                <span className="font-medium text-slate-900">{printedDate}</span>
              </div>
            </div>
          </div>

          {/* Crisp QR Stamp for Digital Verification */}
          {qrDataUrl && (
            <div className="shrink-0 flex sm:flex-col items-center gap-2 sm:gap-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 self-start">
              <img
                src={qrDataUrl}
                alt="QR Verifikasi SOP"
                className="h-20 w-20 sm:h-24 sm:w-24 object-contain"
              />
              <span className="text-[10px] font-semibold tracking-wide text-slate-600 uppercase text-center leading-tight">
                Pindai Versi
                <br />
                Digital
              </span>
            </div>
          )}
        </header>

        {/* Steps Section */}
        <section className="mt-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-xs font-bold tracking-[0.14em] text-slate-500 uppercase">
              Uraian Langkah Pelaksanaan
            </h3>
            <span className="text-[11px] font-medium text-slate-400">
              Dokumen {docIndex + 1} dari {totalCount}
            </span>
          </div>

          <ol className="space-y-4">
            {doc.steps.map((step) => (
              <li
                key={`step-${doc.id}-${step.number}`}
                className="sop-print-avoid-break flex gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 font-mono-tabular text-sm font-bold text-amber-400">
                  {String(step.number).padStart(2, '0')}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] sm:text-base font-medium leading-relaxed text-slate-900 whitespace-pre-line">
                    {step.text}
                  </p>
                  {step.details.length > 0 && (
                    <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 border-t border-slate-200/80 pt-2.5">
                      {step.details.map((detail, dIdx) => (
                        <div key={`det-${dIdx}`} className="text-xs leading-relaxed">
                          <dt className="inline font-semibold text-slate-600">{detail.label}: </dt>
                          <dd className="inline text-slate-800 whitespace-pre-line">
                            {detail.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Official Signature / Approval Footer */}
        <footer className="sop-print-avoid-break mt-10 border-t border-slate-200 pt-6">
          <div className="grid grid-cols-3 gap-4 sm:gap-8 text-center">
            {['Disiapkan Oleh', 'Diperiksa Oleh', 'Disetujui Oleh'].map((role) => (
              <div key={role} className="flex flex-col items-center">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  {role}
                </p>
                <div className="mt-12 w-full border-b border-slate-400" />
                <p className="mt-1.5 text-[10.5px] text-slate-400">Nama &amp; Tanda Tangan</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[10.5px] text-slate-500">
            <span>
              {doc.code} · {doc.title}
            </span>
            <span>Dicetak melalui Videotron Konstruksi · {printedDate}</span>
          </div>
        </footer>
      </div>
    </article>
  );
}

export function SopModal({
  open,
  standalone = false,
  documents,
  projectTitle,
  projectSubtitle,
  sopUrl,
  loading = false,
  onClose,
}: SopModalProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [query, setQuery] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [printScope, setPrintScope] = useState<PrintScope>('single');
  const idleTimerRef = useRef<number | null>(null);
  const scrollPaneRef = useRef<HTMLDivElement | null>(null);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(q) ||
        doc.code.toLowerCase().includes(q) ||
        doc.steps.some(
          (st) =>
            st.text.toLowerCase().includes(q) ||
            st.details.some((d) => d.value.toLowerCase().includes(q)),
        ),
    );
  }, [documents, query]);

  const activeDoc = useMemo(() => {
    if (selectedId) {
      const exact = filteredDocs.find((d) => d.id === selectedId);
      if (exact) return exact;
    }
    return filteredDocs[0] || documents[0] || null;
  }, [selectedId, filteredDocs, documents]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(sopUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 260,
      color: {
        dark: '#0B121C',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [open, sopUrl]);

  // Reset scroll to top when switching selected SOP
  useEffect(() => {
    if (scrollPaneRef.current) {
      scrollPaneRef.current.scrollTop = 0;
    }
  }, [activeDoc?.id]);

  // Auto-close after 2 minutes of inactivity ONLY in TV overlay mode
  useEffect(() => {
    if (!open || standalone || !onClose) return;

    const resetIdle = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        onClose();
      }, 120000);
    };

    resetIdle();
    const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetIdle, {passive: true}));

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, [open, standalone, onClose]);

  if (!open) return null;

  const printedDate = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const triggerPrint = (scope: PrintScope) => {
    setPrintScope(scope);
    // Allow React to mount all documents in print mode before invoking print dialog
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(sopUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const docsToRender =
    printScope === 'all' ? documents : activeDoc ? [activeDoc] : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Standar Operasional Prosedur"
      className="sop-print-overlay fixed inset-0 z-50 flex flex-col bg-[#080C12]/97 text-slate-100 backdrop-blur-md"
    >
      {/* Top Toolbar (Hidden when printing) */}
      <div className="print-hide flex flex-wrap items-center justify-between gap-3 border-b border-white/12 bg-[#0B111A] px-4 sm:px-6 py-3.5 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-[#0B0F14]">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white leading-none truncate">
              Standar Operasional Prosedur (SOP)
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 truncate">
              {projectTitle} · {documents.length} dokumen aktif
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Link Tersalin' : 'Salin Link'}
          </button>

          {activeDoc && (
            <button
              type="button"
              onClick={() => triggerPrint('single')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#0B0F14] hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak SOP Ini
            </button>
          )}

          {documents.length > 1 && (
            <button
              type="button"
              onClick={() => triggerPrint('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Semua ({documents.length})
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup SOP"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">{standalone ? 'Ke Videotron' : 'Tutup'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Left Navigation Sidebar (Hidden on print) */}
        <aside className="print-hide flex w-full lg:w-[320px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0D131C]">
          <div className="p-3.5 border-b border-white/10">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul atau langkah SOP..."
                className="w-full rounded-lg border border-white/12 bg-[#080C12] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto p-2.5 flex lg:flex-col gap-1.5 max-h-[168px] lg:max-h-none">
            {filteredDocs.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-400">
                {loading
                  ? 'Memuat daftar SOP...'
                  : documents.length === 0
                    ? 'Belum ada data SOP.'
                    : 'Tidak ada SOP yang cocok.'}
              </p>
            ) : (
              filteredDocs.map((doc) => {
                const isActive = activeDoc?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(doc.id);
                      setPrintScope('single');
                    }}
                    className={`shrink-0 lg:shrink w-[240px] lg:w-full rounded-lg px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-amber-500 text-[#0B0F14]'
                        : 'bg-white/[0.03] text-slate-200 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span
                      className={`block font-mono-tabular text-[10.5px] font-bold uppercase ${
                        isActive ? 'text-[#0B0F14]/75' : 'text-amber-300'
                      }`}
                    >
                      {doc.code} · {doc.steps.length} langkah
                    </span>
                    <span className="mt-0.5 block text-sm font-bold leading-snug line-clamp-2">
                      {doc.title}
                    </span>
                  </button>
                );
              })
            )}
          </nav>

          {/* Compact QR Card inside Sidebar */}
          {qrDataUrl && (
            <div className="hidden lg:flex items-center gap-3 border-t border-white/10 p-4 bg-[#0A0F17]">
              <div className="h-16 w-16 shrink-0 rounded-md bg-white p-1">
                <img
                  src={qrDataUrl}
                  alt="Kode QR SOP"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">Buka di HP Rekan</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                  Pindai kode QR ini untuk membaca &amp; mencetak SOP langsung dari ponsel.
                </p>
              </div>
            </div>
          )}
        </aside>

        {/* Right Reading / Printing Area */}
        <div
          ref={scrollPaneRef}
          className="flex-1 overflow-y-auto bg-slate-900/60 p-4 sm:p-7 lg:p-10 sop-print-overlay"
        >
          {loading && documents.length === 0 ? (
            <div className="print-hide mx-auto max-w-lg rounded-xl border border-white/12 bg-white/[0.04] p-8 text-center">
              <p className="text-base font-semibold text-white">Memuat Dokumen SOP...</p>
              <p className="mt-2 text-xs text-slate-400">
                Sedang mengambil data terbaru dari Google Sheets.
              </p>
            </div>
          ) : docsToRender.length === 0 ? (
            <div className="print-hide mx-auto max-w-lg rounded-xl border border-dashed border-white/20 bg-white/[0.03] p-8 text-center">
              <FileText className="mx-auto h-10 w-10 text-amber-400/80" />
              <p className="mt-3 text-base font-bold text-white">SOP Belum Tersedia</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Tambahkan worksheet berisi kolom{' '}
                <strong className="text-amber-300">Nama SOP</strong>,{' '}
                <strong className="text-amber-300">Langkah</strong>, dan kolom keterangan tambahan
                (opsional) di menu Pengaturan, atau beri nama tab{' '}
                <strong className="text-amber-300">SOP</strong> pada Google Sheets Anda agar
                terdeteksi otomatis.
              </p>
            </div>
          ) : (
            docsToRender.map((doc, idx) => (
              <SopPrintableArticle
                key={doc.id}
                doc={doc}
                projectTitle={projectTitle}
                projectSubtitle={projectSubtitle}
                qrDataUrl={qrDataUrl}
                printedDate={printedDate}
                isFirst={idx === 0}
                totalCount={documents.length}
                docIndex={
                  printScope === 'all'
                    ? idx
                    : Math.max(
                        0,
                        documents.findIndex((d) => d.id === doc.id),
                      )
                }
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
