export type BackgroundMode = 'hybrid' | 'unsplash50' | 'local';

export type BackdropOpacity = 'vivid' | 'balanced' | 'dim';

export type SlideKind = 'showcase' | 'text' | 'table' | 'bar' | 'area' | 'donut';

export type SourceRole = 'auto' | 'data' | 'text' | 'ticker' | 'sop';

export interface SheetSource {
  id: string;
  label: string;
  sheetUrl: string;
  worksheetName: string;
  worksheetGid: string;
  role: SourceRole;
  enabled: boolean;
  selectedColumns?: string[];
  labelColumnOverride?: string;
  noteColumnOverride?: string;
}

export interface SourceLoadResult {
  sourceId: string;
  label: string;
  ok: boolean;
  rowCount?: number;
  headers?: string[];
  sampleRow?: Record<string, string>;
  resolvedRole?: 'data' | 'text' | 'ticker' | 'sop';
  detail?: string;
  error?: string;
  fetchedAt?: string;
}

export interface VideotronSettings {
  title: string;
  subtitle: string;
  sources: SheetSource[];
  slideDurationSec: number;
  tickerSpeedSec: number;
  tickerSpeedPxPerSec: number;
  refreshMinutes: number;
  backgroundMode: BackgroundMode;
  backdropOpacity: BackdropOpacity;
  kenBurns: boolean;
  showSopQr: boolean;
  customTicker: string;
  enabledSlides: {
    showcase: boolean;
    text: boolean;
    table: boolean;
    bar: boolean;
    area: boolean;
    donut: boolean;
  };
}

export interface ConstructionPhotoSlide {
  index: number;
  title: string;
  category: string;
  unsplashUrl: string;
  fallbackLocalUrl: string;
}

export interface ParsedSheetDataset {
  sourceId: string;
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
  labelColumn: string;
  numericColumns: string[];
  statusColumn: string | null;
  noteColumn: string | null;
  sourceLabel: string;
  fetchedAt: string;
}

export interface TextAnnouncementItem {
  headline: string;
  body: string;
  category: string;
  metricValue?: string;
  metricLabel?: string;
  sourceLabel?: string;
}

export interface VideotronSlide {
  id: string;
  kind: SlideKind;
  kicker: string;
  title: string;
  subtitle: string;
  sourceLabel: string;
  dataset?: ParsedSheetDataset;
  pageIndex?: number;
  totalPages?: number;
  rows?: Record<string, string>[];
  announcement?: TextAnnouncementItem;
  highlightRow?: Record<string, string>;
}

export interface SopStepDetail {
  label: string;
  value: string;
}

export interface SopStep {
  number: number;
  text: string;
  details: SopStepDetail[];
}

export interface SopDocument {
  id: string;
  code: string;
  title: string;
  sourceLabel: string;
  steps: SopStep[];
}
