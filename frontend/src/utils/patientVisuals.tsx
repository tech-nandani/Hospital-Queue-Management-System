import React, { useMemo } from 'react';
import QRCode from 'qrcode';

interface CareFlowQrCodeProps {
  seed: string;
  size?: number;
  ariaLabel?: string;
}

/**
 * Renders a crisp, ISO/IEC 18004 scannable QR Code SVG with a standard
 * 4-module white quiet zone and fused dark data modules.
 */
export const CareFlowQrCode: React.FC<CareFlowQrCodeProps> = ({
  seed,
  size = 144,
  ariaLabel,
}) => {
  const { total, pathData } = useMemo(() => {
    const content = (seed || 'CAREFLOW-OPD').trim();
    const qr = QRCode.create(content, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const pad = 4; // ISO standard 4-module quiet zone for fast smartphone scanning
    const chunks: string[] = [];

    for (let r = 0; r < count; r += 1) {
      let runStart = -1;
      for (let c = 0; c <= count; c += 1) {
        const dark = c < count && Boolean(qr.modules.get(r, c));
        if (dark && runStart === -1) {
          runStart = c;
        } else if (!dark && runStart !== -1) {
          chunks.push(`M${runStart + pad},${r + pad}h${c - runStart}v1h-${c - runStart}z`);
          runStart = -1;
        }
      }
    }

    return {
      total: count + pad * 2,
      pathData: chunks.join(''),
    };
  }, [seed]);

  return (
    <div className="relative inline-block overflow-hidden rounded-2xl bg-white p-2.5 shadow-[0_0_30px_rgba(34,211,238,0.28)]">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        shapeRendering="crispEdges"
        className="block"
        role="img"
        aria-label={ariaLabel || `QR Code for ${seed}`}
      >
        <rect width={total} height={total} fill="#ffffff" />
        <path d={pathData} fill="#050a16" />
      </svg>
    </div>
  );
};

export const KineticRightArrow: React.FC<{ className?: string }> = ({
  className = 'h-3.5 w-3.5',
}) => (
  <svg
    className={`k-arrow-right inline-block shrink-0 ${className}`}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line className="k-track" x1="3" y1="10" x2="15" y2="10" />
    <polyline className="k-tip" points="11 5.5 15.5 10 11 14.5" />
  </svg>
);

export const KineticDiagArrow: React.FC<{ className?: string }> = ({
  className = 'h-3.5 w-3.5',
}) => (
  <svg
    className={`k-arrow-diag inline-block shrink-0 ${className}`}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line className="k-stem" x1="5.5" y1="14.5" x2="14.5" y2="5.5" />
    <polyline className="k-head" points="7.5 5.5 14.5 5.5 14.5 12.5" />
  </svg>
);

export const CareFlowCrossLogo: React.FC<{ uid: string; className?: string }> = ({
  uid,
  className = 'h-8 w-8',
}) => (
  <svg
    className={`shrink-0 drop-shadow-[0_0_10px_rgba(34,211,238,0.65)] ${className}`}
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`cfCross_${uid}`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop stopColor="#67e8f9" />
        <stop offset="0.55" stopColor="#22d3ee" />
        <stop offset="1" stopColor="#6366f1" />
      </linearGradient>
    </defs>
    <path
      d="M15.5 6.5C15.5 4.84 16.84 3.5 18.5 3.5H21.5C23.16 3.5 24.5 4.84 24.5 6.5V15.5H33.5C35.16 15.5 36.5 16.84 36.5 18.5V21.5C36.5 23.16 35.16 24.5 33.5 24.5H24.5V33.5C24.5 35.16 23.16 36.5 21.5 36.5H18.5C16.84 36.5 15.5 35.16 15.5 33.5V24.5H6.5C4.84 24.5 3.5 23.16 3.5 21.5V18.5C3.5 16.84 4.84 15.5 6.5 15.5H15.5V6.5Z"
      fill="rgba(34,211,238,0.14)"
      stroke={`url(#cfCross_${uid})`}
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
  </svg>
);

export function derivePatientCode(email?: string | null): string {
  const clean = email || 'patient@careflow.org';
  let sum = 2048;
  for (let i = 0; i < clean.length; i += 1) {
    sum = ((sum + clean.charCodeAt(i) * (i + 3)) % 9000) + 1000;
  }
  return `CF-${sum}`;
}
