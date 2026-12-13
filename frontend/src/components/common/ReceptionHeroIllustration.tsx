import React from 'react';

interface ReceptionHeroIllustrationProps {
  pulsedIds: Set<string>;
}

/**
 * Custom layered SVG illustration showing the CareFlow doctor, receptionist at the
 * curved glowing front desk, standing patient with mobile check-in pass, and floor rings.
 */
export const ReceptionHeroIllustration: React.FC<ReceptionHeroIllustrationProps> = ({
  pulsedIds,
}) => {
  const pulseClass = (id: string) => (pulsedIds.has(id) ? 'pulse-focus' : '');

  return (
    <div className="relative w-full pt-2 pb-2 select-none sm:pt-20 sm:pb-6">
      <svg
        className="mx-auto block h-auto max-h-[285px] w-full overflow-visible xl:max-h-[340px]"
        viewBox="0 0 760 360"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Futuristic hospital reception desk with doctor, receptionist, and patient"
      >
        <defs>
          <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.58" />
            <stop offset="48%" stopColor="#3b82f6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#050a16" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="stageBackdropGlow" cx="50%" cy="58%" r="48%">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#0e7490" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#050a16" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="deskTopGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="25%" stopColor="#e0f2fe" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="75%" stopColor="#c7d2fe" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>
          <linearGradient id="deskBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e40af" />
            <stop offset="45%" stopColor="#1d4ed8" />
            <stop offset="80%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
          <linearGradient id="deskRimBottom" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#a5f3fc" stopOpacity="1" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0.9" />
          </linearGradient>

          <linearGradient id="coatGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="65%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>

          <linearGradient id="leafGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0f766e" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>

          <filter id="neonCross" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background Soft Halo & Orbital Guide Arcs */}
        <ellipse cx="380" cy="215" rx="285" ry="155" fill="url(#stageBackdropGlow)" />
        <circle
          cx="380"
          cy="215"
          r="185"
          fill="none"
          stroke="rgba(56,189,248,0.16)"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
        <path
          d="M 165 250 A 215 215 0 0 1 595 250"
          fill="none"
          stroke="rgba(99,102,241,0.18)"
          strokeWidth="1"
        />

        {/* Connector Lines linking Floating Cards to Scene */}
        <g className="hidden sm:inline" stroke="rgba(56,189,248,0.38)" strokeWidth="1.2" fill="none">
          <path d="M 92 -10 L 92 75 L 138 112" strokeDasharray="3 4" />
          <circle cx="138" cy="112" r="3" fill="#38bdf8" />
          <path d="M 548 16 L 548 135 L 485 182" strokeDasharray="3 4" />
          <circle cx="485" cy="182" r="3" fill="#34d399" />
        </g>

        {/* Floor Neon Elliptical Light Pool */}
        <ellipse cx="378" cy="308" rx="285" ry="44" fill="url(#floorGlow)" />
        <ellipse
          cx="378"
          cy="306"
          rx="255"
          ry="26"
          fill="none"
          stroke="rgba(103,232,249,0.45)"
          strokeWidth="1.4"
        />
        <ellipse
          cx="378"
          cy="306"
          rx="188"
          ry="15"
          fill="none"
          stroke="rgba(165,243,252,0.28)"
          strokeWidth="1"
        />

        {/* Potted Indoor Plant */}
        <g transform="translate(88, 198)" opacity="0.92">
          <path d="M28 65 C10 42, -2 22, 6 2 C22 14, 30 38, 32 65 Z" fill="url(#leafGrad)" opacity="0.88" />
          <path d="M32 65 C30 35, 36 12, 52 0 C54 22, 46 44, 36 65 Z" fill="url(#leafGrad)" opacity="0.72" />
          <path d="M26 68 C4 54, -8 40, -6 24 C10 32, 20 48, 29 68 Z" fill="#0891b2" opacity="0.7" />
          <path d="M36 68 C52 52, 64 38, 62 22 C48 30, 40 48, 34 68 Z" fill="#0e7490" opacity="0.78" />
          <path
            d="M12 65 L52 65 L45 104 C44 108 20 108 19 104 Z"
            fill="#1e293b"
            stroke="rgba(56,189,248,0.35)"
            strokeWidth="1"
          />
          <ellipse
            cx="32"
            cy="65"
            rx="20"
            ry="4.5"
            fill="#0f172a"
            stroke="#38bdf8"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
        </g>

        {/* Standing Male Doctor */}
        <g id="sceneDoctor" className={pulseClass('sceneDoctor')} transform="translate(154, 102)">
          <ellipse cx="42" cy="204" rx="34" ry="8" fill="rgba(2,6,23,0.68)" />
          <rect x="26" y="132" width="13" height="62" rx="5" fill="#0f172a" />
          <rect x="44" y="132" width="13" height="62" rx="5" fill="#1e293b" />
          <path d="M24 191 H40 V199 C40 201 38 202 35 202 H20 C18 202 18 196 24 191 Z" fill="#020617" />
          <path d="M44 191 H60 C66 196 66 202 64 202 H49 C46 202 44 201 44 199 Z" fill="#020617" />
          <path d="M31 54 L53 54 L51 118 L33 118 Z" fill="#0284c7" />
          <polygon points="42,57 46,66 42,96 38,66" fill="#0f172a" opacity="0.85" />
          <path
            d="M18 62 C18 54 26 50 34 50 L42 74 L50 50 C58 50 66 54 66 62 L71 144 C71 148 67 151 62 151 H45 L42 98 L39 151 H22 C17 151 14 148 14 144 Z"
            fill="url(#coatGrad)"
            stroke="#bae6fd"
            strokeWidth="1.2"
          />
          <polygon points="34,50 42,74 30,82 26,64" fill="#f8fafc" />
          <polygon points="50,50 42,74 54,82 58,64" fill="#e2e8f0" />
          <path
            d="M30 52 C26 68 28 84 37 86 C46 88 56 80 54 52"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="33" cy="96" r="4" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.2" />
          <path d="M37 86 L33 92" stroke="#38bdf8" strokeWidth="2" />
          <path
            d="M18 61 C10 74 8 92 10 108 L22 108 C22 94 24 80 27 68 Z"
            fill="#e2e8f0"
            stroke="#bae6fd"
            strokeWidth="0.9"
          />
          <path d="M12 108 L36 106 L37 115 L14 117 C10 117 9 112 12 108 Z" fill="#e2e8f0" />
          <circle cx="38" cy="110" r="5" fill="#fed7aa" />
          <path d="M64 62 C72 74 74 90 71 104 L59 102 C60 90 59 78 56 68 Z" fill="#cbd5e1" />
          <rect
            x="46"
            y="84"
            width="28"
            height="36"
            rx="4"
            transform="rotate(8 60 102)"
            fill="#0f172a"
            stroke="#38bdf8"
            strokeWidth="1.2"
          />
          <line x1="53" y1="95" x2="67" y2="97" stroke="#38bdf8" strokeWidth="1.2" opacity="0.6" />
          <line x1="52" y1="101" x2="64" y2="103" stroke="#34d399" strokeWidth="1.2" opacity="0.6" />
          <rect x="37" y="42" width="10" height="10" rx="3" fill="#fdba74" />
          <ellipse cx="42" cy="28" rx="14" ry="16" fill="#fed7aa" />
          <path
            d="M27 25 C26 11 36 5 47 7 C55 9 58 17 56 26 C53 19 48 16 40 17 C33 17 29 20 27 25 Z"
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="0.6"
          />
          <circle cx="37" cy="28" r="4.2" fill="rgba(56,189,248,0.18)" stroke="#0f172a" strokeWidth="1.4" />
          <circle cx="48" cy="28" r="4.2" fill="rgba(56,189,248,0.18)" stroke="#0f172a" strokeWidth="1.4" />
          <line x1="41.2" y1="28" x2="43.8" y2="28" stroke="#0f172a" strokeWidth="1.3" />
          <path d="M39 36 Q42.5 39 46 36" fill="none" stroke="#9a3412" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* Friendly Female Receptionist */}
        <g id="sceneReceptionist" className={pulseClass('sceneReceptionist')} transform="translate(332, 92)">
          <circle cx="38" cy="14" r="10" fill="#1e1b4b" stroke="#6366f1" strokeOpacity="0.45" strokeWidth="0.9" />
          <ellipse cx="38" cy="34" rx="15" ry="16" fill="#1e1b4b" />
          <ellipse cx="40" cy="36" rx="12.5" ry="14" fill="#fed7aa" />
          <path d="M27 33 C28 21 42 18 52 27 C45 26 36 27 27 33 Z" fill="#1e1b4b" />
          <circle cx="36" cy="35" r="1.4" fill="#0f172a" />
          <circle cx="45" cy="35" r="1.4" fill="#0f172a" />
          <path d="M37 42 Q40.5 45 44.5 42" fill="none" stroke="#9a3412" strokeWidth="1.2" strokeLinecap="round" />
          <rect x="35.5" y="48" width="9" height="9" rx="3" fill="#fdba74" />
          <path
            d="M18 65 C19 56 28 54 40 54 C52 54 61 56 62 65 L66 122 H14 Z"
            fill="#1d4ed8"
            stroke="#60a5fa"
            strokeWidth="0.9"
          />
          <polygon points="34,54 46,54 40,76" fill="#e0f2fe" />
          <path d="M35 55 L40 82 L45 55" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="35.5" y="81" width="9" height="12" rx="1.5" fill="#f8fafc" stroke="#38bdf8" strokeWidth="0.8" />
          <rect x="37.5" y="84" width="5" height="3" fill="#0284c7" />
          <path d="M20 63 C11 76 9 94 12 114 L22 114 C21 98 23 84 27 72 Z" fill="#1e40af" />
          <path
            d="M58 63 L78 86 L97 80 L99 88 L76 96 C72 97 68 95 66 92 L52 75 Z"
            fill="#2563eb"
            stroke="#60a5fa"
            strokeWidth="0.7"
          />
          <path d="M97 81 L110 77 C112 77 113 79 111 81 L100 87 Z" fill="#fed7aa" />
        </g>

        {/* Standing Male Patient */}
        <g id="scenePatient" className={pulseClass('scenePatient')} transform="translate(474, 106)">
          <ellipse cx="42" cy="200" rx="30" ry="7.5" fill="rgba(2,6,23,0.68)" />
          <rect x="28" y="130" width="12" height="60" rx="5" fill="#0f172a" />
          <rect x="43" y="130" width="12" height="60" rx="5" fill="#1e293b" />
          <path d="M22 189 H41 V197 C41 199 39 200 36 200 H18 C16 200 16 194 22 189 Z" fill="#020617" />
          <path d="M39 189 H56 V197 C56 199 54 200 51 200 H35 C33 200 33 194 39 189 Z" fill="#020617" />
          <path
            d="M22 60 C23 51 32 48 42 48 C52 48 61 52 62 62 L61 136 H24 Z"
            fill="#172554"
            stroke="#3b82f6"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <polygon points="28,51 35,51 31,74" fill="#cbd5e1" opacity="0.85" />
          <path d="M28 62 L14 86 L4 80 L0 88 L14 97 C18 99 22 97 24 93 L37 72 Z" fill="#1e3a8a" />
          <g transform="translate(-14, 62) rotate(-14)">
            <rect
              x="0"
              y="0"
              width="15"
              height="24"
              rx="3"
              fill="#0f172a"
              stroke="#5eead4"
              strokeWidth="1.3"
              filter="url(#softGlow)"
            />
            <rect x="2" y="3" width="11" height="17" rx="1.5" fill="#2dd4bf" />
            <rect x="4.5" y="6.5" width="2.5" height="2.5" fill="#042f2e" />
            <rect x="8.2" y="6.5" width="2.5" height="2.5" fill="#042f2e" />
            <rect x="4.5" y="10.2" width="2.5" height="2.5" fill="#042f2e" />
            <rect x="8.2" y="10.2" width="2.5" height="2.5" fill="#042f2e" />
          </g>
          <rect x="35" y="40" width="9" height="10" rx="3" fill="#fdba74" />
          <ellipse cx="38" cy="27" rx="12.5" ry="14.5" fill="#fed7aa" />
          <path
            d="M26 22 C26 10 38 6 48 11 C54 15 54 27 49 35 C46 31 46 24 41 20 C35 17 29 19 26 22 Z"
            fill="#0f172a"
            stroke="#475569"
            strokeWidth="0.6"
          />
        </g>

        {/* Curved Futuristic Reception Desk */}
        <g id="sceneDesk" className={pulseClass('sceneDesk')}>
          <g transform="translate(278, 160)">
            <rect
              x="0"
              y="0"
              width="54"
              height="36"
              rx="4"
              fill="#0f172a"
              stroke="#38bdf8"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <rect x="22" y="36" width="10" height="14" fill="#1e293b" />
            <rect x="12" y="48" width="30" height="4" rx="2" fill="#334155" />
          </g>
          <g transform="translate(432, 174)">
            <polygon
              points="0,34 14,4 22,4 16,34"
              fill="#0f172a"
              stroke="#818cf8"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <rect x="-8" y="32" width="28" height="4" rx="2" fill="#334155" />
          </g>
          <path
            d="M 222 212 C 305 200, 455 200, 538 212 L 534 298 C 452 312, 308 312, 226 298 Z"
            fill="url(#deskBodyGrad)"
            stroke="rgba(125,211,252,0.45)"
            strokeWidth="1.2"
          />
          <path d="M 278 208 L 280 304" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <path d="M 482 208 L 480 304" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <path
            d="M 218 210 C 304 196, 456 196, 542 210 C 544 214, 542 218, 538 219 C 455 206, 305 206, 222 219 C 218 218, 216 214, 218 210 Z"
            fill="url(#deskTopGrad)"
            filter="url(#softGlow)"
          />
          <path
            d="M 226 297 C 308 311, 452 311, 534 297"
            fill="none"
            stroke="url(#deskRimBottom)"
            strokeWidth="2.5"
            filter="url(#softGlow)"
          />
          <g transform="translate(362, 227)" filter="url(#neonCross)">
            <path
              d="M13 3C13 1.34315 14.3431 0 16 0H20C21.6569 0 23 1.34315 23 3V13H33C34.6569 13 36 14.3431 36 16V20C36 21.6569 34.6569 23 33 23H23V33C23 34.6569 21.6569 36 20 36H16C14.3431 36 13 34.6569 13 33V23H3C1.34315 23 0 21.6569 0 20V16C0 14.3431 1.34315 13 3 13H13V3Z"
              fill="rgba(224,242,254,0.22)"
              stroke="#e0f2fe"
              strokeWidth="2.8"
            />
          </g>
          <text
            x="380"
            y="281"
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="11.5"
            fontWeight="800"
            letterSpacing="1.6"
            fontFamily="'Plus Jakarta Sans', Inter, sans-serif"
          >
            RECEPTION &amp; APPOINTMENTS
          </text>
        </g>
      </svg>
    </div>
  );
};
