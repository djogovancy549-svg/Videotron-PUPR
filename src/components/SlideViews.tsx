import {useEffect, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {LOCAL_CONSTRUCTION_IMAGES, getThumbUnsplashUrl} from '../data/constructionSlides';
import {ParsedSheetDataset, VideotronSlide} from '../types/videotron';
import {formatNumberId, parseFlexibleNumber} from '../utils/sheetParser';
import {ActivePhotoMeta} from './BackgroundSlideshow';

interface SlideRendererProps {
  slide: VideotronSlide;
  dataset?: ParsedSheetDataset;
  activePhoto: ActivePhotoMeta;
  onOpenSettings?: () => void;
  hasAnySource?: boolean;
}

const CHART_COLORS = ['#F59E0B', '#38BDF8', '#10B981', '#F97316', '#94A3B8', '#EF4444'];

function getStatusColorClass(value: string): string {
  const lower = value.toLowerCase();
  if (/selesai|lebih cepat|baik|aman|normal|lulus|tercapai|ahead|complete|on track/.test(lower)) {
    return 'text-emerald-300';
  }
  if (/terlambat|perlu percepatan|tunda|siaga|waspada|delay|warning|kurang|risiko/.test(lower)) {
    return 'text-amber-300';
  }
  if (/kritis|gagal|berhenti|bahaya|overdue|error|batal/.test(lower)) {
    return 'text-rose-300';
  }
  return 'text-sky-200';
}

function getStatusDotHex(name: string, idx: number): string {
  const lower = name.toLowerCase();
  if (/selesai|lebih cepat|baik|aman|lulus|tercapai/.test(lower)) return '#10B981';
  if (/sesuai|berjalan|proses|aktif/.test(lower)) return '#38BDF8';
  if (/terlambat|perlu percepatan|tunda|waspada|siaga/.test(lower)) return '#F59E0B';
  if (/kritis|gagal|bahaya|berhenti/.test(lower)) return '#EF4444';
  return CHART_COLORS[idx % CHART_COLORS.length];
}

function truncateLabel(text: string, maxLen = 20): string {
  const clean = text.trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function getFeatureImagePair(
  activePhoto: ActivePhotoMeta,
  offset = 1,
): {primary: string; fallback: string} {
  if (offset === 0) {
    return {primary: activePhoto.url, fallback: activePhoto.fallback};
  }
  const localUrl =
    LOCAL_CONSTRUCTION_IMAGES[
      (activePhoto.index + offset - 1) % LOCAL_CONSTRUCTION_IMAGES.length
    ];
  const unsplashUrl = getThumbUnsplashUrl(activePhoto.index - 1 + offset);
  return activePhoto.isUnsplash
    ? {primary: unsplashUrl, fallback: localUrl}
    : {primary: localUrl, fallback: unsplashUrl};
}

interface ResilientImageProps {
  src: string;
  fallbackSrc: string;
  alt: string;
  className: string;
}

function ResilientImage({src, fallbackSrc, alt, className}: ResilientImageProps) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setStage(0);
  }, [src, fallbackSrc]);

  if (stage === 2) {
    return (
      <div
        aria-hidden="true"
        className={`${className} bg-gradient-to-br from-slate-800 via-slate-900 to-amber-950/60`}
      />
    );
  }

  const currentSrc = stage === 0 ? src : fallbackSrc;
  const isExternal = /^https?:\/\//i.test(currentSrc);

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy={isExternal ? 'no-referrer' : undefined}
      onError={() => {
        setStage((prev) => {
          if (prev === 0 && fallbackSrc && fallbackSrc !== src) return 1;
          return 2;
        });
      }}
      className={className}
    />
  );
}

export function SlideRenderer({
  slide,
  dataset,
  activePhoto,
  onOpenSettings,
  hasAnySource,
}: SlideRendererProps) {
  const activeDataset = slide.dataset || dataset;

  switch (slide.kind) {
    case 'showcase':
      return (
        <ShowcaseAdSlide
          slide={slide}
          dataset={activeDataset}
          activePhoto={activePhoto}
          onOpenSettings={onOpenSettings}
          hasAnySource={hasAnySource}
        />
      );
    case 'text':
      return <TextKpiSlide slide={slide} dataset={activeDataset} activePhoto={activePhoto} />;
    case 'table':
      return activeDataset ? (
        <TableSlide slide={slide} dataset={activeDataset} activePhoto={activePhoto} />
      ) : (
        <ShowcaseAdSlide
          slide={slide}
          activePhoto={activePhoto}
          onOpenSettings={onOpenSettings}
          hasAnySource={hasAnySource}
        />
      );
    case 'bar':
      return activeDataset ? (
        <BarChartSlide slide={slide} dataset={activeDataset} activePhoto={activePhoto} />
      ) : (
        <ShowcaseAdSlide
          slide={slide}
          activePhoto={activePhoto}
          onOpenSettings={onOpenSettings}
          hasAnySource={hasAnySource}
        />
      );
    case 'area':
      return activeDataset ? (
        <AreaChartSlide slide={slide} dataset={activeDataset} activePhoto={activePhoto} />
      ) : (
        <ShowcaseAdSlide
          slide={slide}
          activePhoto={activePhoto}
          onOpenSettings={onOpenSettings}
          hasAnySource={hasAnySource}
        />
      );
    case 'donut':
      return activeDataset ? (
        <StatusDonutSlide slide={slide} dataset={activeDataset} activePhoto={activePhoto} />
      ) : (
        <ShowcaseAdSlide
          slide={slide}
          activePhoto={activePhoto}
          onOpenSettings={onOpenSettings}
          hasAnySource={hasAnySource}
        />
      );
    default:
      return (
        <ShowcaseAdSlide
          slide={slide}
          dataset={activeDataset}
          activePhoto={activePhoto}
          onOpenSettings={onOpenSettings}
          hasAnySource={hasAnySource}
        />
      );
  }
}

function ShowcaseAdSlide({
  slide,
  dataset,
  activePhoto,
  onOpenSettings,
  hasAnySource,
}: SlideRendererProps) {
  const row = slide.highlightRow;
  const primaryNumeric = dataset
    ? dataset.numericColumns.find((c) => /realisasi|progres|progress|capaian|%/i.test(c)) ||
      dataset.numericColumns[0]
    : undefined;

  const isPercent = primaryNumeric
    ? /%|persen|progres|realisasi|target/i.test(primaryNumeric)
    : false;

  let metricValue = slide.announcement?.metricValue || '';
  let metricLabel = slide.announcement?.metricLabel || '';

  if (!metricValue && row && primaryNumeric) {
    const num = parseFlexibleNumber(row[primaryNumeric]);
    if (num !== null) {
      metricValue = `${formatNumberId(num)}${isPercent ? '%' : ''}`;
      metricLabel = primaryNumeric;
    }
  }

  const thumbs = [
    getFeatureImagePair(activePhoto, 1),
    getFeatureImagePair(activePhoto, 2),
    getFeatureImagePair(activePhoto, 3),
  ];

  return (
    <div className="flex h-full w-full flex-col justify-end pb-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-end gap-8">
        <div className="lg:col-span-8 drop-shadow-[0_4px_18px_rgba(0,0,0,0.88)]">
          <div className="inline-flex items-center gap-3 mb-3">
            <span className="h-[3px] w-10 bg-amber-400" aria-hidden="true" />
            <span className="text-sm font-semibold tracking-wider text-amber-300 uppercase">
              {slide.kicker}
            </span>
          </div>
          <h2
            className="font-display text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-bold leading-[0.95] tracking-tight text-white"
            style={{textWrap: 'balance'}}
          >
            {slide.title}
          </h2>
          <p className="mt-4 max-w-2xl text-lg sm:text-xl leading-relaxed text-white/95 font-medium">
            {slide.subtitle}
          </p>

          {!hasAnySource && onOpenSettings && (
            <div className="mt-6">
              <button
                type="button"
                onClick={onOpenSettings}
                className="rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-[#0B0F14] shadow-xl shadow-black/40 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Tambahkan Sumber Google Sheets
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 flex flex-col lg:items-end gap-5">
          {metricValue && (
            <div className="lg:text-right drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
              <span className="block text-xs sm:text-sm font-semibold tracking-wider text-amber-300 uppercase">
                {metricLabel || 'Capaian'}
              </span>
              <span className="mt-1 block font-display text-6xl sm:text-7xl lg:text-8xl font-bold leading-none text-white font-mono-tabular">
                {metricValue}
              </span>
            </div>
          )}

          <div className="hidden sm:flex items-center gap-2.5">
            {thumbs.map((pair, i) => (
              <div
                key={`thumb-${i}`}
                className="h-16 w-28 overflow-hidden rounded-md border border-white/35 shadow-xl shadow-black/50 bg-[#0B121C]"
              >
                <ResilientImage
                  src={pair.primary}
                  fallbackSrc={pair.fallback}
                  alt={`Cuplikan konstruksi ${i + 1}`}
                  className="h-full w-full object-cover brightness-105 saturate-110"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TextKpiSlide({slide, dataset}: SlideRendererProps) {
  const announcement = slide.announcement;

  const summaryStats = dataset
    ? [
        ...dataset.numericColumns.slice(0, 3).map((col) => {
          const nums = dataset.rows
            .map((r) => parseFlexibleNumber(r[col]))
            .filter((n): n is number => n !== null);
          const isPercent = /%|persen|target|realisasi|progres|progress|capaian/i.test(col);
          const isCount =
            /pekerja|orang|unit|jumlah|total|anggaran|biaya|nilai|miliar|juta|volume/i.test(col);
          const value =
            nums.length === 0
              ? 0
              : isCount && !isPercent
                ? nums.reduce((a, b) => a + b, 0)
                : nums.reduce((a, b) => a + b, 0) / Math.max(1, nums.length);
          return {
            label: col,
            display: `${formatNumberId(value)}${isPercent ? '%' : ''}`,
            note: isCount && !isPercent ? 'Total akumulasi' : 'Rata-rata',
          };
        }),
        {
          label: 'Total Baris',
          display: formatNumberId(dataset.rows.length, 0),
          note: dataset.sourceLabel,
        },
      ].slice(0, 4)
    : [];

  return (
    <div className="flex h-full w-full flex-col justify-end gap-4 pb-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end rounded-xl bg-[#070B11]/72 backdrop-blur-sm border border-white/15 px-7 py-6 sm:px-9 sm:py-7 shadow-2xl shadow-black/45">
        <div className={announcement?.metricValue ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="h-[2px] w-7 bg-amber-400" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-semibold tracking-wider text-amber-300 uppercase">
              {announcement?.category || slide.kicker}
            </p>
          </div>
          <h2
            className="font-display text-4xl sm:text-5xl font-bold leading-[1.02] text-white"
            style={{textWrap: 'balance'}}
          >
            {announcement?.headline || slide.title}
          </h2>
          {announcement?.body && (
            <p className="mt-3 max-w-3xl text-base sm:text-lg leading-relaxed text-slate-100/95">
              {announcement.body}
            </p>
          )}
        </div>

        {announcement?.metricValue && (
          <div className="lg:col-span-4 flex flex-col lg:items-end justify-end border-t lg:border-t-0 lg:border-l border-white/15 pt-4 lg:pt-0 lg:pl-8">
            <span className="text-xs font-medium tracking-wide text-slate-200 uppercase">
              {announcement.metricLabel || 'Capaian Utama'}
            </span>
            <span className="mt-1 font-display text-6xl sm:text-7xl font-bold leading-none text-amber-400 font-mono-tabular">
              {announcement.metricValue}
            </span>
          </div>
        )}
      </div>

      {summaryStats.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {summaryStats.map((stat, idx) => (
            <div
              key={`${stat.label}-${idx}`}
              className="rounded-lg bg-[#070B11]/74 backdrop-blur-sm border border-white/14 px-5 py-4 shadow-xl shadow-black/35"
            >
              <p className="text-xs font-medium text-slate-200/90 truncate">{stat.label}</p>
              <p className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-white font-mono-tabular leading-none">
                {stat.display}
              </p>
              <p className="mt-1.5 text-[11px] text-amber-300/85 truncate">{stat.note}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface DataSlideProps {
  slide: VideotronSlide;
  dataset: ParsedSheetDataset;
  activePhoto: ActivePhotoMeta;
}

function TableSlide({slide, dataset, activePhoto}: DataSlideProps) {
  const rows = slide.rows || dataset.rows.slice(0, 6);
  const visibleHeaders = dataset.headers.slice(0, 10);
  const isDense = visibleHeaders.length > 5;
  const featureRow = slide.highlightRow || rows[0];
  const featurePhoto = getFeatureImagePair(activePhoto, 1);

  return (
    <div className="grid h-full w-full grid-cols-1 lg:grid-cols-12 gap-5 pb-3 min-h-0">
      <div
        className={`hidden ${
          isDense ? 'xl:flex xl:col-span-3' : 'lg:flex lg:col-span-4'
        } relative overflow-hidden rounded-xl border border-white/20 shadow-2xl shadow-black/50 flex-col justify-end bg-[#0B121C]`}
      >
        <ResilientImage
          src={featurePhoto.primary}
          fallbackSrc={featurePhoto.fallback}
          alt={featureRow?.[dataset.labelColumn] || 'Proyek Konstruksi'}
          className="absolute inset-0 h-full w-full object-cover brightness-105 saturate-110"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,10,16,0.12) 0%, rgba(6,10,16,0.08) 45%, rgba(6,10,16,0.90) 100%)',
          }}
        />
        <div className="relative z-10 p-6">
          <span className="inline-block h-[3px] w-8 bg-amber-400 mb-2.5" aria-hidden="true" />
          <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
            {dataset.sourceLabel}
          </p>
          <h3 className="mt-1 font-display text-3xl font-bold leading-tight text-white">
            {featureRow?.[dataset.labelColumn] || activePhoto.title}
          </h3>
          {dataset.noteColumn && featureRow?.[dataset.noteColumn] && (
            <p className="mt-2 text-sm leading-relaxed text-white/90">
              {featureRow[dataset.noteColumn]}
            </p>
          )}
        </div>
      </div>

      <div
        className={`${
          isDense ? 'lg:col-span-12 xl:col-span-9' : 'lg:col-span-8'
        } flex h-full min-h-0 flex-col rounded-xl bg-[#070B11]/78 backdrop-blur-sm border border-white/15 overflow-hidden shadow-2xl shadow-black/45`}
      >
        <div className="flex items-end justify-between gap-4 border-b border-white/12 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              {slide.kicker}
            </p>
            <h2 className="mt-0.5 font-display text-3xl sm:text-4xl font-bold text-white leading-tight truncate">
              {slide.title}
            </h2>
          </div>
          <p className="hidden sm:block text-xs text-slate-300 whitespace-nowrap shrink-0">
            {slide.subtitle}
          </p>
        </div>

        <div className="flex-1 overflow-hidden px-4 py-2">
          <table className="w-full h-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/15">
                {visibleHeaders.map((header) => {
                  const isNum = dataset.numericColumns.includes(header);
                  return (
                    <th
                      key={header}
                      className={`px-3 py-3 text-xs font-semibold text-amber-300 whitespace-nowrap ${
                        isNum ? 'text-right' : 'text-left'
                      }`}
                    >
                      {header}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr
                  key={`row-${rowIdx}`}
                  className={`border-b border-white/8 last:border-b-0 ${
                    rowIdx % 2 === 1 ? 'bg-white/[0.04]' : ''
                  }`}
                >
                  {visibleHeaders.map((header) => {
                    const val = row[header] || '—';
                    const isNum = dataset.numericColumns.includes(header);
                    const isStatus = header === dataset.statusColumn;
                    const isPercentCol = /%|persen|progres|realisasi/i.test(header);
                    const parsedNum = isNum ? parseFlexibleNumber(val) : null;

                    if (isStatus) {
                      return (
                        <td
                          key={header}
                          className={`px-3 py-3 text-sm font-semibold whitespace-nowrap ${getStatusColorClass(
                            val,
                          )}`}
                        >
                          {val}
                        </td>
                      );
                    }

                    if (isNum && isPercentCol && parsedNum !== null) {
                      const clamped = Math.max(0, Math.min(100, parsedNum));
                      return (
                        <td key={header} className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2.5">
                            <div className="hidden xl:block h-2 w-16 rounded-full bg-white/15 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{width: `${clamped}%`}}
                              />
                            </div>
                            <span className="font-mono-tabular text-sm sm:text-base font-semibold text-white">
                              {formatNumberId(parsedNum)}%
                            </span>
                          </div>
                        </td>
                      );
                    }

                    if (isNum) {
                      return (
                        <td
                          key={header}
                          className="px-3 py-3 text-right font-mono-tabular text-sm sm:text-base text-slate-100 whitespace-nowrap"
                        >
                          {parsedNum !== null ? formatNumberId(parsedNum) : val}
                        </td>
                      );
                    }

                    return (
                      <td
                        key={header}
                        className={`px-3 py-3 text-sm sm:text-base ${
                          header === dataset.labelColumn
                            ? 'font-semibold text-white max-w-[240px] truncate'
                            : 'text-slate-200 whitespace-nowrap'
                        }`}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BarChartSlide({slide, dataset, activePhoto}: DataSlideProps) {
  const seriesCols = dataset.numericColumns.slice(0, 2);
  const chartData = dataset.rows.slice(0, 10).map((row) => {
    const entry: Record<string, string | number> = {
      name: truncateLabel(row[dataset.labelColumn] || '-', 16),
      fullName: row[dataset.labelColumn] || '-',
    };
    seriesCols.forEach((col) => {
      entry[col] = parseFlexibleNumber(row[col]) ?? 0;
    });
    return entry;
  });

  return (
    <div className="flex h-full w-full flex-col justify-end pb-3 min-h-0">
      <div className="flex h-[82%] min-h-[300px] w-full flex-col rounded-xl bg-[#070B11]/76 backdrop-blur-sm border border-white/15 p-6 lg:p-7 shadow-2xl shadow-black/45">
        <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-3.5 mb-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              {slide.kicker}
            </p>
            <h2 className="mt-0.5 font-display text-3xl sm:text-4xl font-bold text-white leading-tight truncate">
              {slide.title}
            </h2>
          </div>
          <ResilientImage
            src={getFeatureImagePair(activePhoto, 2).primary}
            fallbackSrc={getFeatureImagePair(activePhoto, 2).fallback}
            alt={activePhoto.title}
            className="hidden md:block h-12 w-20 rounded-md object-cover border border-white/25 brightness-105 shrink-0"
          />
        </div>

        <div className="flex-1 min-h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{top: 10, right: 16, left: 4, bottom: 26}}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" vertical={false} />
              <XAxis
                dataKey="name"
                stroke="#CBD5E1"
                tick={{fill: '#F1F5F9', fontSize: 13}}
                tickLine={false}
                interval={0}
                angle={chartData.length > 5 ? -14 : 0}
                textAnchor={chartData.length > 5 ? 'end' : 'middle'}
                height={chartData.length > 5 ? 54 : 32}
              />
              <YAxis
                stroke="#CBD5E1"
                tick={{fill: '#E2E8F0', fontSize: 13}}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{fill: 'rgba(255,255,255,0.08)'}}
                contentStyle={{
                  backgroundColor: '#0B121C',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '8px',
                  color: '#F8FAFC',
                  fontSize: '13px',
                }}
                labelFormatter={(_label, payload) => {
                  const item = payload?.[0]?.payload as {fullName?: string} | undefined;
                  return item?.fullName || '';
                }}
              />
              <Legend wrapperStyle={{paddingTop: '8px', fontSize: '14px', color: '#F1F5F9'}} />
              {seriesCols.map((col, idx) => (
                <Bar
                  key={col}
                  dataKey={col}
                  fill={idx === 0 ? '#38BDF8' : '#F59E0B'}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={52}
                  isAnimationActive={true}
                  animationDuration={750}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function AreaChartSlide({slide, dataset, activePhoto}: DataSlideProps) {
  const primaryCol =
    dataset.numericColumns.find((c) => /realisasi|progres|progress|capaian/i.test(c)) ||
    dataset.numericColumns[Math.min(1, dataset.numericColumns.length - 1)] ||
    dataset.numericColumns[0];

  const chartData = dataset.rows.slice(0, 12).map((row) => ({
    name: truncateLabel(row[dataset.labelColumn] || '-', 16),
    fullName: row[dataset.labelColumn] || '-',
    nilai: parseFlexibleNumber(row[primaryCol]) ?? 0,
  }));

  const values = chartData.map((d) => d.nilai);
  const maxVal = values.length ? Math.max(...values) : 0;
  const minVal = values.length ? Math.min(...values) : 0;
  const avgVal = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const isPercent = /%|persen|progres|realisasi|target/i.test(primaryCol);

  return (
    <div className="flex h-full w-full flex-col justify-end pb-3 min-h-0">
      <div className="flex h-[82%] min-h-[300px] w-full flex-col rounded-xl bg-[#070B11]/76 backdrop-blur-sm border border-white/15 p-6 lg:p-7 shadow-2xl shadow-black/45">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 pb-3.5 mb-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              {slide.kicker}
            </p>
            <h2 className="mt-0.5 font-display text-3xl sm:text-4xl font-bold text-white leading-tight truncate">
              {slide.title}
            </h2>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-5 text-right">
              <div>
                <p className="text-[11px] text-slate-300">Tertinggi</p>
                <p className="font-mono-tabular text-lg font-semibold text-emerald-300">
                  {formatNumberId(maxVal)}
                  {isPercent ? '%' : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-300">Rata-rata</p>
                <p className="font-mono-tabular text-lg font-semibold text-amber-300">
                  {formatNumberId(avgVal)}
                  {isPercent ? '%' : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-300">Terendah</p>
                <p className="font-mono-tabular text-lg font-semibold text-slate-100">
                  {formatNumberId(minVal)}
                  {isPercent ? '%' : ''}
                </p>
              </div>
            </div>
            <ResilientImage
              src={getFeatureImagePair(activePhoto, 3).primary}
              fallbackSrc={getFeatureImagePair(activePhoto, 3).fallback}
              alt={activePhoto.title}
              className="hidden md:block h-12 w-20 rounded-md object-cover border border-white/25 brightness-105"
            />
          </div>
        </div>

        <div className="flex-1 min-h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{top: 12, right: 20, left: 4, bottom: 24}}>
              <defs>
                <linearGradient id="amberAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" vertical={false} />
              <XAxis
                dataKey="name"
                stroke="#CBD5E1"
                tick={{fill: '#F1F5F9', fontSize: 13}}
                tickLine={false}
                interval={0}
                angle={chartData.length > 5 ? -14 : 0}
                textAnchor={chartData.length > 5 ? 'end' : 'middle'}
                height={chartData.length > 5 ? 54 : 32}
              />
              <YAxis
                stroke="#CBD5E1"
                tick={{fill: '#E2E8F0', fontSize: 13}}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B121C',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '8px',
                  color: '#F8FAFC',
                  fontSize: '13px',
                }}
                labelFormatter={(_label, payload) => {
                  const item = payload?.[0]?.payload as {fullName?: string} | undefined;
                  return item?.fullName || '';
                }}
                formatter={(value: unknown) => {
                  const num = typeof value === 'number' ? value : Number(value);
                  return [`${formatNumberId(num)}${isPercent ? '%' : ''}`, primaryCol];
                }}
              />
              <Area
                type="monotone"
                dataKey="nilai"
                stroke="#FBBF24"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#amberAreaFill)"
                activeDot={{r: 6, fill: '#FBBF24', stroke: '#070B11', strokeWidth: 2}}
                isAnimationActive={true}
                animationDuration={800}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function StatusDonutSlide({slide, dataset, activePhoto}: DataSlideProps) {
  let slices: Array<{name: string; value: number; color: string}> = [];

  if (dataset.statusColumn) {
    const counts = new Map<string, number>();
    dataset.rows.forEach((row) => {
      const key = (row[dataset.statusColumn!] || 'Tidak Ditentukan').trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    slices = Array.from(counts.entries()).map(([name, value], idx) => ({
      name,
      value,
      color: getStatusDotHex(name, idx),
    }));
  } else {
    const numCol = dataset.numericColumns[0];
    slices = dataset.rows.slice(0, 6).map((row, idx) => ({
      name: truncateLabel(row[dataset.labelColumn] || `Item ${idx + 1}`, 24),
      value: Math.max(0, parseFlexibleNumber(row[numCol]) ?? 0),
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));
  }

  const total = slices.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="grid h-full w-full grid-cols-1 lg:grid-cols-12 gap-5 pb-3 min-h-0">
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden rounded-xl border border-white/20 shadow-2xl shadow-black/50 flex-col justify-end">
        <ResilientImage
          src={getFeatureImagePair(activePhoto, 4).primary}
          fallbackSrc={getFeatureImagePair(activePhoto, 4).fallback}
          alt={activePhoto.title}
          className="absolute inset-0 h-full w-full object-cover brightness-105 saturate-110"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,10,16,0.08) 0%, rgba(6,10,16,0.12) 48%, rgba(6,10,16,0.88) 100%)',
          }}
        />
        <div className="relative z-10 p-7">
          <span className="inline-block h-[3px] w-9 bg-amber-400 mb-3" aria-hidden="true" />
          <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
            {dataset.sourceLabel}
          </p>
          <p className="mt-1 font-display text-7xl font-bold leading-none text-white font-mono-tabular">
            {formatNumberId(total, dataset.statusColumn ? 0 : 1)}
          </p>
          <p className="mt-2 text-base font-medium text-white/95">
            {dataset.statusColumn
              ? 'Total baris berdasarkan status pada worksheet ini.'
              : `Akumulasi nilai dari kolom ${dataset.numericColumns[0]}.`}
          </p>
        </div>
      </div>

      <div className="lg:col-span-7 flex h-full min-h-0 flex-col rounded-xl bg-[#070B11]/78 backdrop-blur-sm border border-white/15 p-6 lg:p-7 shadow-2xl shadow-black/45">
        <div className="border-b border-white/12 pb-3.5 mb-4">
          <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
            {slide.kicker}
          </p>
          <h2 className="mt-0.5 font-display text-3xl sm:text-4xl font-bold text-white leading-tight truncate">
            {slide.title}
          </h2>
        </div>

        <div className="grid flex-1 grid-cols-1 sm:grid-cols-12 gap-6 items-center min-h-[220px]">
          <div className="sm:col-span-6 h-full min-h-[210px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="56%"
                  outerRadius="86%"
                  paddingAngle={3}
                  stroke="rgba(7,11,17,0.85)"
                  strokeWidth={2}
                  isAnimationActive={true}
                  animationDuration={750}
                >
                  {slices.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B121C',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '13px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-4xl font-bold text-white font-mono-tabular leading-none">
                {formatNumberId(total, dataset.statusColumn ? 0 : 1)}
              </span>
              <span className="mt-1 text-[11px] text-slate-300">
                {dataset.statusColumn ? 'Total' : 'Akumulasi'}
              </span>
            </div>
          </div>

          <div className="sm:col-span-6 flex flex-col gap-3">
            {slices.map((item) => {
              const pct = total > 0 ? (item.value / total) * 100 : 0;
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5 last:border-b-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-sm shrink-0"
                      style={{backgroundColor: item.color}}
                      aria-hidden="true"
                    />
                    <span className="text-sm sm:text-base font-medium text-white truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
                    <span className="text-sm sm:text-base font-semibold text-white">
                      {formatNumberId(item.value, dataset.statusColumn ? 0 : 1)}
                    </span>
                    <span className="w-11 text-right text-xs sm:text-sm text-amber-300">
                      {formatNumberId(pct, 0)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
