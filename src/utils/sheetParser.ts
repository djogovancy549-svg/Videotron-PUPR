import {
  ParsedSheetDataset,
  SheetSource,
  SopDocument,
  SopStep,
  TextAnnouncementItem,
  VideotronSettings,
  VideotronSlide,
} from '../types/videotron';

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let insideQuotes = false;

  const normalized = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (ch === '"') {
      if (insideQuotes && next === '"') {
        currentCell += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
      continue;
    }

    if (ch === ',' && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
      continue;
    }

    if (ch === '\n' && !insideQuotes) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
      continue;
    }

    currentCell += ch;
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  // Trim trailing all-empty columns often emitted by Google Visualization CSV
  let lastNonEmptyCol = -1;
  for (const row of rows) {
    for (let c = row.length - 1; c > lastNonEmptyCol; c--) {
      if (row[c] && row[c].trim().length > 0) {
        lastNonEmptyCol = c;
      }
    }
  }
  if (lastNonEmptyCol >= 0) {
    return rows.map((row) => row.slice(0, lastNonEmptyCol + 1));
  }

  return rows;
}

export function parseFlexibleNumber(raw: string | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw)
    .trim()
    .replace(/^rp\.?\s*/i, '')
    .replace(/%$/g, '')
    .replace(/\s+/g, '');

  if (!cleaned || !/^-?[\d.,]+$/.test(cleaned)) {
    return null;
  }

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  let standard = cleaned;

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      standard = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      standard = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      standard = cleaned.replace(',', '.');
    } else {
      standard = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      standard = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(standard);
  return Number.isFinite(num) ? num : null;
}

export function formatNumberId(value: number, maxDigits = 1): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxDigits,
  }).format(value);
}

export function extractSheetHeaders(csvText: string): string[] {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length === 0) return [];
  return rawRows[0].map((h, i) => (h.trim() ? h.trim() : `Kolom ${i + 1}`));
}

export function extractSampleRow(csvText: string): Record<string, string> {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2) return {};
  const headers = rawRows[0].map((h, i) => (h.trim() ? h.trim() : `Kolom ${i + 1}`));
  const sample: Record<string, string> = {};
  headers.forEach((h, i) => {
    sample[h] = rawRows[1]?.[i] ?? '';
  });
  return sample;
}

export function buildParsedDataset(
  csvText: string,
  sourceId: string,
  sourceLabel: string,
  selectedColumns?: string[],
  labelColumnOverride?: string,
  noteColumnOverride?: string,
): ParsedSheetDataset {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2) {
    throw new Error('Minimal harus memiliki 1 baris judul kolom dan 1 baris data.');
  }

  const rawHeaders = rawRows[0];
  const allHeaders = rawHeaders.map((h, i) => (h.trim() ? h.trim() : `Kolom ${i + 1}`));
  const bodyRows = rawRows.slice(1);

  const rows: Record<string, string>[] = bodyRows.map((cells) => {
    const record: Record<string, string> = {};
    allHeaders.forEach((header, idx) => {
      record[header] = cells[idx] ?? '';
    });
    return record;
  });

  // Preserve exact user-chosen column order!
  const activeHeaders =
    selectedColumns && selectedColumns.length > 0
      ? selectedColumns.filter((h) => allHeaders.includes(h))
      : allHeaders;
  const headers = activeHeaders.length > 0 ? activeHeaders : allHeaders;

  const numericColumns: string[] = [];
  headers.forEach((header) => {
    const sample = rows.map((r) => r[header]).filter((v) => v && v.trim() !== '');
    if (sample.length === 0) return;
    const numericCount = sample.filter((v) => parseFlexibleNumber(v) !== null).length;
    if (numericCount / sample.length >= 0.7) {
      numericColumns.push(header);
    }
  });

  const labelColumn =
    labelColumnOverride && allHeaders.includes(labelColumnOverride)
      ? labelColumnOverride
      : headers.find((h) => !numericColumns.includes(h)) || headers[0];

  const statusColumn =
    headers.find(
      (h) => /status|kondisi|ket|keterangan|state|fase/i.test(h) && !numericColumns.includes(h),
    ) || null;

  const noteColumn =
    noteColumnOverride && noteColumnOverride !== '__none__' && allHeaders.includes(noteColumnOverride)
      ? noteColumnOverride
      : noteColumnOverride === '__none__'
        ? null
        : headers.find((h) =>
            /catatan|deskripsi|uraian|detail|info|pesan|pengumuman|berita/i.test(h),
          ) || null;

  return {
    sourceId,
    headers,
    rows,
    rawRows,
    labelColumn,
    numericColumns,
    statusColumn,
    noteColumn,
    sourceLabel,
    fetchedAt: new Date().toISOString(),
  };
}

export function detectAutoRole(csvText: string): 'data' | 'text' | 'ticker' | 'sop' {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length === 0) return 'ticker';
  const maxCols = Math.max(...rawRows.map((r) => r.filter((c) => c.trim()).length));
  if (maxCols <= 1) return 'ticker';

  if (rawRows.length >= 2) {
    const firstHeader = (rawRows[0][0] || '').trim();
    if (/^(sop|nama\s*sop|layanan|jenis\s*layanan|nama\s*layanan)$/i.test(firstHeader) && maxCols >= 2) {
      return 'sop';
    }
    const headerLine = rawRows[0].join(' ');
    if (/teks\s*berjalan|ticker|marquee/i.test(headerLine) && maxCols <= 2) {
      return 'ticker';
    }
    const headers = rawRows[0];
    const body = rawRows.slice(1);
    let numericCols = 0;
    headers.forEach((_, colIdx) => {
      const vals = body.map((r) => r[colIdx] || '').filter(Boolean);
      if (vals.length === 0) return;
      const numHits = vals.filter((v) => parseFlexibleNumber(v) !== null).length;
      if (numHits / vals.length >= 0.7) numericCols++;
    });
    if (numericCols >= 1) return 'data';
    if (/judul|headline|pengumuman|berita|pesan|isi/i.test(headerLine)) {
      return 'text';
    }
  }
  return 'data';
}

export function isLikelySopCsv(csvText: string): boolean {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2 || rawRows[0].length < 2) return false;
  return /sop|layanan/i.test((rawRows[0][0] || '').trim());
}

export function parseSopDocumentsFromCsv(
  csvText: string,
  sourceLabel: string,
  selectedColumns?: string[],
): SopDocument[] {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2 || rawRows[0].length < 2) return [];

  const allHeaders = rawRows[0].map((h, i) => (h.trim() ? h.trim() : `Kolom ${i + 1}`));
  const selectedIndices =
    selectedColumns && selectedColumns.length >= 2
      ? selectedColumns.map((h) => allHeaders.indexOf(h)).filter((idx) => idx >= 0)
      : allHeaders.map((_, idx) => idx);
  const colIndices =
    selectedIndices.length >= 2 ? selectedIndices : allHeaders.map((_, idx) => idx);

  const grouped = new Map<string, SopStep[]>();
  let currentTitle = '';

  for (let rIdx = 1; rIdx < rawRows.length; rIdx++) {
    const row = rawRows[rIdx];
    const rawTitle = (row[colIndices[0]] ?? '').trim();
    const stepText = (row[colIndices[1]] ?? '').trim();
    if (rawTitle) {
      currentTitle = rawTitle;
    }
    if (!currentTitle || !stepText) continue;

    const details = colIndices
      .slice(2)
      .map((cIdx) => ({
        label: allHeaders[cIdx] || `Kolom ${cIdx + 1}`,
        value: (row[cIdx] ?? '').trim(),
      }))
      .filter((d) => d.value.length > 0);

    if (!grouped.has(currentTitle)) {
      grouped.set(currentTitle, []);
    }
    const list = grouped.get(currentTitle)!;
    list.push({
      number: list.length + 1,
      text: stepText,
      details,
    });
  }

  return Array.from(grouped.entries()).map(([title, steps], idx) => ({
    id: `sop-${idx + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
    code: `SOP-${String(idx + 1).padStart(2, '0')}`,
    title,
    sourceLabel,
    steps,
  }));
}

export function parseTextAnnouncementsFromCsv(
  csvText: string,
  sourceLabel: string,
  selectedColumns?: string[],
): TextAnnouncementItem[] {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length === 0) return [];

  const allHeaders = rawRows[0].map((h, i) => (h.trim() ? h.trim() : `Kolom ${i + 1}`));
  const hasHeader =
    rawRows.length > 1 &&
    ((selectedColumns && selectedColumns.length > 0) ||
      /judul|headline|kategori|isi|pesan|teks|pengumuman|body|title|catatan|nama/i.test(
        allHeaders.join(' '),
      ));

  const selectedIndices =
    hasHeader && selectedColumns && selectedColumns.length > 0
      ? selectedColumns
          .map((h) => allHeaders.indexOf(h))
          .filter((idx) => idx >= 0)
      : allHeaders.map((_, idx) => idx);

  const colIndices = selectedIndices.length > 0 ? selectedIndices : allHeaders.map((_, idx) => idx);
  const dataRows = hasHeader ? rawRows.slice(1) : rawRows;
  const parsed: TextAnnouncementItem[] = [];

  for (const row of dataRows) {
    const cells = colIndices.map((idx) => (row[idx] ?? '').trim());
    if (!cells.some((c) => c.length > 0)) continue;
    if (cells.length >= 3) {
      parsed.push({
        headline: cells[0] || sourceLabel,
        body: cells[1] || '',
        category: cells[2] || sourceLabel,
        metricValue: cells[3] || undefined,
        metricLabel: cells[4] || undefined,
        sourceLabel,
      });
    } else if (cells.length === 2) {
      parsed.push({
        headline: cells[0],
        body: cells[1],
        category: sourceLabel,
        sourceLabel,
      });
    } else {
      parsed.push({
        headline: cells[0],
        body: '',
        category: sourceLabel,
        sourceLabel,
      });
    }
  }

  return parsed;
}

export function parseTickerFromCsv(
  csvText: string,
  selectedColumns?: string[],
): string[] {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length === 0) return [];

  const allHeaders = rawRows[0].map((h, i) => (h.trim() ? h.trim() : `Kolom ${i + 1}`));
  const firstRowJoined = allHeaders.join(' ');
  const skipHeader =
    rawRows.length > 1 &&
    ((selectedColumns && selectedColumns.length > 0) ||
      /teks|ticker|pesan|pengumuman|berita|info|running|judul|catatan|nama|item|keterangan/i.test(
        firstRowJoined,
      ));

  const selectedIndices =
    skipHeader && selectedColumns && selectedColumns.length > 0
      ? selectedColumns
          .map((h) => allHeaders.indexOf(h))
          .filter((idx) => idx >= 0)
      : allHeaders.map((_, idx) => idx);

  const colIndices = selectedIndices.length > 0 ? selectedIndices : allHeaders.map((_, idx) => idx);

  const items: string[] = [];
  const start = skipHeader ? 1 : 0;

  for (let i = start; i < rawRows.length; i++) {
    const line = colIndices
      .map((idx) => (rawRows[i][idx] ?? '').trim())
      .filter(Boolean)
      .join(' — ');
    if (line) items.push(line);
  }
  return items;
}

export function deriveTextSlideFromDataset(
  dataset: ParsedSheetDataset,
): TextAnnouncementItem | null {
  const primaryNumeric =
    dataset.numericColumns.find((c) => /realisasi|progres|progress|capaian|%/i.test(c)) ||
    dataset.numericColumns[0];

  if (primaryNumeric) {
    const vals = dataset.rows
      .map((r) => parseFlexibleNumber(r[primaryNumeric]))
      .filter((v): v is number => v !== null);
    if (vals.length > 0) {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const isPercent = /%|persen|progres|realisasi|target/i.test(primaryNumeric);
      const firstNote = dataset.noteColumn
        ? dataset.rows.find((r) => r[dataset.noteColumn!]?.trim())?.[dataset.noteColumn!]
        : '';
      return {
        category: dataset.sourceLabel,
        headline: `Rata-rata ${primaryNumeric}: ${formatNumberId(avg)}${isPercent ? '%' : ''}`,
        body:
          firstNote ||
          `Menampilkan ${dataset.rows.length} baris data aktif dari worksheet ${dataset.sourceLabel}.`,
        metricValue: `${formatNumberId(avg)}${isPercent ? '%' : ''}`,
        metricLabel: primaryNumeric,
        sourceLabel: dataset.sourceLabel,
      };
    }
  }

  return null;
}

function buildDirectBrowserGvizUrl(source: SheetSource): string | null {
  try {
    const parsed = new URL(source.sheetUrl.trim());
    if (parsed.hostname.toLowerCase() !== 'docs.google.com') return null;
    const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match || !match[1]) return null;
    const sheetId = match[1];
    const gviz = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`);
    gviz.searchParams.set('tqx', 'out:csv');
    const gid =
      source.worksheetGid.trim() ||
      parsed.searchParams.get('gid') ||
      parsed.hash.match(/gid=(\d+)/)?.[1] ||
      '';
    if (gid && /^\d+$/.test(gid)) {
      gviz.searchParams.set('gid', gid);
    } else if (source.worksheetName.trim()) {
      gviz.searchParams.set('sheet', source.worksheetName.trim());
    }
    return gviz.toString();
  } catch {
    return null;
  }
}

export async function fetchSheetSourceCsv(
  source: SheetSource,
): Promise<{csv: string; resolvedUrl: string}> {
  const params = new URLSearchParams();
  params.set('url', source.sheetUrl.trim());
  if (source.worksheetGid.trim()) {
    params.set('gid', source.worksheetGid.trim());
  }
  if (source.worksheetName.trim()) {
    params.set('sheet', source.worksheetName.trim());
  }

  let proxyError: string | null = null;

  try {
    const response = await fetch(`/api/sheet?${params.toString()}`);
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = (await response.json()) as {
        ok: boolean;
        csv?: string;
        resolvedUrl?: string;
        error?: string;
      };

      if (response.ok && data.ok && typeof data.csv === 'string' && data.csv.trim()) {
        return {
          csv: data.csv,
          resolvedUrl: data.resolvedUrl || source.sheetUrl,
        };
      }

      if (data.error) {
        // Explicit diagnostic from server proxy (e.g. 403 login required, 404 tab missing, 422 empty)
        throw new Error(data.error);
      }

      if (response.ok && data.ok && (!data.csv || !data.csv.trim())) {
        throw new Error(
          'Worksheet ditemukan tetapi isinya kosong (0 baris). Pastikan GID Tab / Nama Worksheet mengarah ke tab yang berisi data.',
        );
      }

      proxyError = `Server proxy mengembalikan status ${response.status}.`;
    } else {
      proxyError = `Server proxy tidak mengembalikan JSON (status ${response.status}).`;
    }
  } catch (err) {
    // Re-throw explicit Indonesian validation/permission errors directly
    const msg = err instanceof Error ? err.message : '';
    if (
      msg &&
      /403|404|login|izin berbagi|kosong|tidak valid|batas waktu|melebihi batas/i.test(msg)
    ) {
      throw err;
    }
    proxyError = msg || 'Tidak dapat menghubungi proxy server.';
  }

  // Fallback: direct browser fetch via Google Sheets public gviz CSV endpoint
  const directUrl = buildDirectBrowserGvizUrl(source);
  if (directUrl) {
    try {
      const directRes = await fetch(directUrl);
      if (directRes.ok) {
        const text = (await directRes.text()).replace(/^\uFEFF/, '').trim();
        const lowerStart = text.slice(0, 200).toLowerCase();
        if (lowerStart.startsWith('<!doctype html') || lowerStart.startsWith('<html')) {
          throw new Error(
            'Google Sheets meminta login. Ubah izin berbagi menjadi "Siapa saja yang memiliki link (Pelihat)".',
          );
        }
        if (!text) {
          throw new Error('Worksheet ditemukan tetapi isinya kosong (0 baris).');
        }
        return {csv: text, resolvedUrl: directUrl};
      }
    } catch (directErr) {
      const msg = directErr instanceof Error ? directErr.message : '';
      if (msg && /login|kosong/i.test(msg)) {
        throw directErr;
      }
    }
  }

  throw new Error(
    proxyError ||
      'Gagal memuat data CSV dari Google Sheets. Pastikan tautan benar dan akses berbagi publik ("Siapa saja yang memiliki link").',
  );
}

export function buildMultiSourceSlides(
  datasets: ParsedSheetDataset[],
  announcements: TextAnnouncementItem[],
  settings: VideotronSettings,
): VideotronSlide[] {
  const slides: VideotronSlide[] = [];
  const rowsPerPage = 6;

  // Empty state (NO dummy data): crisp full-bleed showcase slide prompting real Sheet setup
  if (datasets.length === 0 && announcements.length === 0) {
    return [
      {
        id: 'empty-showcase-0',
        kind: 'showcase',
        kicker: 'Siap Dihubungkan',
        title: settings.title || 'Videotron Konstruksi',
        subtitle:
          'Belum ada data Google Sheets yang aktif. Buka Pengaturan (tekan S) untuk menambahkan satu atau beberapa spreadsheet dan worksheet.',
        sourceLabel: 'Menunggu Sumber Data',
      },
    ];
  }

  let textCursor = 0;

  // Build slides for each loaded data worksheet
  datasets.forEach((ds, dsIdx) => {
    const derivedText = deriveTextSlideFromDataset(ds);

    if (settings.enabledSlides.showcase) {
      const featureRow = ds.rows[0];
      const ann = announcements[textCursor] || derivedText || undefined;
      slides.push({
        id: `${ds.sourceId}-showcase`,
        kind: 'showcase',
        kicker: ds.sourceLabel,
        title:
          (featureRow && featureRow[ds.labelColumn]) || ann?.headline || ds.sourceLabel,
        subtitle:
          (ds.noteColumn && featureRow?.[ds.noteColumn]) ||
          ann?.body ||
          `Menampilkan ${ds.rows.length} baris dari ${ds.sourceLabel}.`,
        sourceLabel: ds.sourceLabel,
        dataset: ds,
        announcement: ann,
        highlightRow: featureRow,
      });
    }

    if (settings.enabledSlides.text && derivedText) {
      slides.push({
        id: `${ds.sourceId}-text-kpi`,
        kind: 'text',
        kicker: ds.sourceLabel,
        title: derivedText.headline,
        subtitle: 'Ringkasan Worksheet',
        sourceLabel: ds.sourceLabel,
        dataset: ds,
        announcement: derivedText,
      });
    }

    if (settings.enabledSlides.table && ds.rows.length > 0) {
      const totalPages = Math.max(1, Math.ceil(ds.rows.length / rowsPerPage));
      for (let page = 0; page < totalPages; page++) {
        const slice = ds.rows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
        slides.push({
          id: `${ds.sourceId}-table-${page}`,
          kind: 'table',
          kicker:
            totalPages > 1
              ? `${ds.sourceLabel} · Hal ${page + 1}/${totalPages}`
              : `${ds.sourceLabel} · Tabel Data`,
          title: `Daftar ${ds.labelColumn}`,
          subtitle: `${ds.rows.length} baris`,
          sourceLabel: ds.sourceLabel,
          dataset: ds,
          pageIndex: page + 1,
          totalPages,
          rows: slice,
          highlightRow: slice[0],
        });
      }
    }

    if (settings.enabledSlides.bar && ds.numericColumns.length >= 1) {
      slides.push({
        id: `${ds.sourceId}-bar`,
        kind: 'bar',
        kicker: `${ds.sourceLabel} · Grafik Batang`,
        title: ds.numericColumns.slice(0, 2).join(' vs '),
        subtitle: `Berdasarkan ${ds.labelColumn}`,
        sourceLabel: ds.sourceLabel,
        dataset: ds,
      });
    }

    if (settings.enabledSlides.area && ds.numericColumns.length >= 1) {
      slides.push({
        id: `${ds.sourceId}-area`,
        kind: 'area',
        kicker: `${ds.sourceLabel} · Grafik Tren`,
        title: `Kurva ${ds.numericColumns[Math.min(1, ds.numericColumns.length - 1)]}`,
        subtitle: `${ds.rows.length} item data`,
        sourceLabel: ds.sourceLabel,
        dataset: ds,
      });
    }

    if (settings.enabledSlides.donut && (ds.statusColumn || ds.numericColumns.length >= 1)) {
      slides.push({
        id: `${ds.sourceId}-donut`,
        kind: 'donut',
        kicker: `${ds.sourceLabel} · Proporsi`,
        title: ds.statusColumn
          ? `Komposisi ${ds.statusColumn}`
          : `Distribusi ${ds.numericColumns[0]}`,
        subtitle: 'Komposisi seluruh baris',
        sourceLabel: ds.sourceLabel,
        dataset: ds,
      });
    }

    // Interleave an explicit announcement slide from text worksheets between spreadsheets
    if (settings.enabledSlides.text && textCursor < announcements.length) {
      const ann = announcements[textCursor];
      textCursor++;
      slides.push({
        id: `announcement-${dsIdx}-${textCursor}`,
        kind: 'text',
        kicker: ann.category,
        title: ann.headline,
        subtitle: ann.sourceLabel || 'Pengumuman',
        sourceLabel: ann.sourceLabel || 'Pengumuman',
        dataset: ds,
        announcement: ann,
      });
    }
  });

  // Append any remaining announcement slides from dedicated text worksheets
  while (textCursor < announcements.length) {
    const ann = announcements[textCursor];
    const isShowcaseSlot = settings.enabledSlides.showcase && textCursor % 2 === 0;
    slides.push({
      id: `announcement-only-${textCursor}`,
      kind: isShowcaseSlot ? 'showcase' : 'text',
      kicker: ann.category,
      title: ann.headline,
      subtitle: ann.body || ann.sourceLabel || 'Informasi',
      sourceLabel: ann.sourceLabel || 'Informasi',
      announcement: ann,
    });
    textCursor++;
  }

  if (slides.length === 0) {
    return [
      {
        id: 'empty-filtered',
        kind: 'showcase',
        kicker: 'Aktifkan Slide',
        title: settings.title || 'Videotron Konstruksi',
        subtitle:
          'Aktifkan minimal satu jenis slide di menu Pengaturan → Tampilan agar data dapat ditampilkan.',
        sourceLabel: datasets[0]?.sourceLabel || 'Pengaturan Tampilan',
      },
    ];
  }

  return slides;
}
