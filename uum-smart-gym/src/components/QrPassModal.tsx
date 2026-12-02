import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, X, Copy, Check } from 'lucide-react';
import type { Booking } from '../types/gym';
import { formatReadableDate, formatTime12h } from '../lib/gymUtils';

interface QrPassModalProps {
  booking: Booking | null;
  onClose: () => void;
}

export const QrPassModal: React.FC<QrPassModalProps> = ({ booking, onClose }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!booking) return;
    let active = true;
    QRCode.toDataURL(booking.qrCode, {
      width: 320,
      margin: 2,
      color: {
        dark: '#060D1A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [booking]);

  if (!booking) return null;

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `UUM-Gym-Pass-${booking.uumId}-${booking.slotDate}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(booking.qrCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040914]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-md w-full bg-[#0C192E] border border-blue-400/25 rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-blue-400/15 bg-[#091324]">
          <div>
            <p className="text-xs font-medium text-blue-300">UUM Smart Gym · Digital Entry Pass</p>
            <h3 className="font-display text-2xl font-bold text-white tracking-tight">
              Session Check-In Code
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-blue-500/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Pass Body */}
        <div className="p-6 text-center">
          <div className="inline-block bg-white p-4 rounded-xl shadow-lg mb-5">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Entry QR code for ${booking.userName}`}
                className="w-52 h-52 block"
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-slate-500 text-sm">
                Generating pass…
              </div>
            )}
          </div>

          <div className="bg-[#071121] border border-blue-400/15 rounded-xl p-4 text-left space-y-2.5 mb-5">
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-slate-400">Member</span>
              <span className="font-semibold text-white text-right">{booking.userName}</span>
            </div>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-slate-400">UUM ID</span>
              <span className="font-mono tabular-nums text-blue-300">{booking.uumId}</span>
            </div>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-slate-400">Training Zone</span>
              <span className="text-slate-200 text-right">{booking.zone}</span>
            </div>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-slate-400">Date & Time</span>
              <span className="font-mono tabular-nums text-white text-right">
                {formatReadableDate(booking.slotDate)} · {formatTime12h(booking.startTime)}
              </span>
            </div>
            <div className="pt-2 border-t border-blue-400/10 flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-400 truncate">{booking.qrCode}</span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400 mb-5">
            Present this code at the UUM Sports Complex gym reception within 30 minutes before session start.
          </p>

          <div className="no-print grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Save PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#12223E] hover:bg-[#193056] border border-blue-400/20 text-slate-100 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
