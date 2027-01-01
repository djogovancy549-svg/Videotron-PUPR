import {VideotronSettings} from '../types/videotron';

export const DEFAULT_SETTINGS: VideotronSettings = {
  title: 'Monitor Proyek Konstruksi',
  subtitle: 'Layar Informasi Real-Time dari Google Sheets',
  sources: [],
  slideDurationSec: 6,
  tickerSpeedSec: 90,
  tickerSpeedPxPerSec: 48,
  refreshMinutes: 5,
  backgroundMode: 'hybrid',
  backdropOpacity: 'vivid',
  kenBurns: true,
  showSopQr: true,
  customTicker: '',
  enabledSlides: {
    showcase: true,
    text: true,
    table: true,
    bar: true,
    area: true,
    donut: true,
  },
};

export const CSV_TEMPLATE_CONTENT = `Nama Item,Kategori,Target (%),Realisasi (%),Jumlah Pekerja,Nilai Anggaran,Status,Catatan
Nama Paket 1,Zona A,80,82.5,120,50.0,Berjalan,Isi catatan lapangan di sini
Nama Paket 2,Zona B,75,78.0,95,42.5,Berjalan,Isi catatan lapangan di sini
`;
