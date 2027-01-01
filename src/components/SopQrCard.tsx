import {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {FileText} from 'lucide-react';

interface SopQrCardProps {
  sopUrl: string;
  sopCount: number;
  onOpenSop: () => void;
  bottomOffsetClass?: string;
}

export function SopQrCard({
  sopUrl,
  sopCount,
  onOpenSop,
  bottomOffsetClass = 'bottom-[104px]',
}: SopQrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(sopUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 240,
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
  }, [sopUrl]);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpenSop();
      }}
      title="Klik untuk membuka & mencetak SOP, atau pindai QR dari HP"
      aria-label="Buka SOP Layanan dan Kode QR"
      className={`print-hide group fixed right-5 lg:right-8 ${bottomOffsetClass} z-20 hidden sm:flex flex-col items-center w-[156px] rounded-xl bg-white p-2.5 text-[#0B121C] shadow-2xl shadow-black/60 border-2 border-amber-400/90 hover:border-amber-300 hover:-translate-y-0.5 transition-all cursor-pointer`}
    >
      <div className="relative h-[128px] w-[128px] overflow-hidden rounded-md bg-slate-100 flex items-center justify-center">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="Kode QR SOP"
            className="h-full w-full object-contain"
          />
        ) : (
          <FileText className="h-8 w-8 text-slate-400" />
        )}
      </div>
      <div className="mt-2 w-full text-center leading-tight">
        <span className="block font-display text-base font-bold tracking-wide text-[#0B121C] uppercase">
          Pindai SOP
        </span>
        <span className="mt-0.5 block text-[10.5px] font-semibold text-amber-700 group-hover:text-amber-600">
          {sopCount} Prosedur · Klik Cetak
        </span>
      </div>
    </button>
  );
}
