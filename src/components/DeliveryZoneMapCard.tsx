import { MapPin } from 'lucide-react';
import { QUICK_STREETS } from '../data/menuData';
import { DeliveryZoneId } from '../types';

interface DeliveryZoneMapCardProps {
  address: string;
  onChangeAddress: (next: string) => void;
  detectedZone: DeliveryZoneId;
  zone1MinEur: number;
  zone2MinGbp: number;
  zone2MinEur: number;
}

export function DeliveryZoneMapCard({
  address,
  onChangeAddress,
  detectedZone,
  zone1MinEur,
  zone2MinGbp,
  zone2MinEur,
}: DeliveryZoneMapCardProps) {
  const lower = address.toLowerCase();
  const pinCoords =
    detectedZone === 2
      ? lower.includes('sotogrande')
        ? { cx: 210, cy: 62 }
        : lower.includes('alcaidesa')
          ? { cx: 166, cy: 92 }
          : lower.includes('campamento') || lower.includes('san roque')
            ? { cx: 80, cy: 108 }
            : { cx: 126, cy: 168 }
      : { cx: 124, cy: 122 };

  return (
    <div className="lg:col-span-5 rounded-2xl bg-surface-container-lowest border border-outline-variant p-4 md:p-5 flex flex-col gap-3 justify-between">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-[18px] leading-[24px] text-on-surface">
            Delivery Zones
          </h2>
          <span
            className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold whitespace-nowrap ${
              detectedZone === 2
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-success-container text-on-success-container'
            }`}
          >
            {detectedZone === 2
              ? `Zone 2: £${zone2MinGbp} / €${zone2MinEur} Min`
              : `Zone 1: €${zone1MinEur} Min`}
          </span>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] font-semibold tracking-[0.2px] text-on-surface-variant">
            Check Your Street Address
          </span>
          <div className="relative flex items-center">
            <MapPin
              className="w-4 h-4 absolute left-3 text-primary pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={address}
              onChange={(e) => onChangeAddress(e.target.value)}
              placeholder="Type street (e.g. Calle Real or Main St, Gibraltar)"
              className="w-full rounded-[10px] bg-surface border border-outline-variant pl-9 pr-3 py-2 font-body text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </label>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_STREETS.map((street) => {
            const isSelected = address.toLowerCase() === street.full.toLowerCase();
            return (
              <button
                key={street.full}
                type="button"
                onClick={() => onChangeAddress(street.full)}
                className={`px-2.5 py-1 rounded-full border font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-primary-container border-primary/40 text-on-primary-container'
                    : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
                }`}
              >
                {street.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Embedded Map Centered on Campo de Gibraltar (Gibraltar to Sotogrande) */}
      <div className="rounded-xl overflow-hidden border border-outline-variant bg-surface-container-low h-48 md:h-52">
        <svg
          viewBox="0 0 360 220"
          className="w-full h-full"
          role="img"
          aria-label="Map of delivery zones from Gibraltar and La Línea through La Alcaidesa to Sotogrande"
        >
          {/* Bay of Algeciras & Mediterranean Sea */}
          <rect width="360" height="220" fill="#E8EFEA" />
          {/* Coastline Landmass (San Roque, La Línea, Gibraltar Peninsula, Alcaidesa, Sotogrande) */}
          <path
            d="M0,0 L360,0 L360,24 L298,36 L252,48 L212,64 L182,82 L164,96 L142,118 L134,138 L132,166 L128,192 L119,192 L118,164 L120,138 L104,122 L82,114 L52,126 L22,148 L0,162 Z"
            fill="#FAF9F6"
            stroke="#C7C6C4"
            strokeWidth="1.5"
          />
          {/* Subtle Coastal Road (A-7 / N-340 corridor) */}
          <path
            d="M18,118 Q68,94 114,116 Q152,96 210,60 Q268,36 336,16"
            fill="none"
            stroke="#E3E2E0"
            strokeWidth="1.5"
          />
          {/* Gibraltar Border Line */}
          <line
            x1="115"
            y1="143"
            x2="137"
            y2="143"
            stroke="#777775"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />

          {/* Outer Circle: Zone 2 (Gibraltar, Alcaidesa & Sotogrande) */}
          <circle
            cx="128"
            cy="126"
            r="108"
            fill="#E86A58"
            fillOpacity="0.12"
            stroke="#E86A58"
            strokeWidth="1.5"
            strokeDasharray="5 3"
          />
          {/* Inner Circle: Zone 1 (5 km radius - La Línea) */}
          <circle
            cx="128"
            cy="126"
            r="22"
            fill="#2D4739"
            fillOpacity="0.18"
            stroke="#2D4739"
            strokeWidth="2"
          />

          {/* Area Markers */}
          <circle cx="80" cy="108" r="2.5" fill="#777775" />
          <text
            x="26"
            y="102"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="8.5"
            fontWeight="500"
            fill="#464745"
          >
            San Roque
          </text>

          <circle cx="166" cy="92" r="3" fill="#E86A58" stroke="#FFFFFF" strokeWidth="1" />
          <text
            x="174"
            y="95"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="9"
            fontWeight="600"
            fill="#1A1A1A"
          >
            Alcaidesa
          </text>

          <circle cx="210" cy="62" r="3.5" fill="#E86A58" stroke="#FFFFFF" strokeWidth="1" />
          <text
            x="218"
            y="65"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="9.5"
            fontWeight="600"
            fill="#1A1A1A"
          >
            Sotogrande
          </text>

          {/* Kitchen Hub Pin (La Línea) */}
          <circle cx="128" cy="126" r="5.5" fill="#2D4739" stroke="#FFFFFF" strokeWidth="1.8" />
          <text
            x="137"
            y="123"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="9.5"
            fontWeight="600"
            fill="#1A1A1A"
          >
            Sora Sushi Kitchen
          </text>
          <text
            x="137"
            y="134"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="8.5"
            fill="#464745"
          >
            La Línea
          </text>

          {/* Gibraltar Base Label */}
          <text
            x="136"
            y="172"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="9.5"
            fontWeight="600"
            fill="#1A1A1A"
          >
            Gibraltar
          </text>

          {/* Active User Pin */}
          <circle
            cx={pinCoords.cx}
            cy={pinCoords.cy}
            r="5"
            fill="#E86A58"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            className="transition-all duration-200"
          />

          {/* Radius Labels */}
          <text
            x="96"
            y="100"
            fontFamily="Red Hat Mono, monospace"
            fontSize="8.5"
            fontWeight="500"
            fill="#2D4739"
          >
            5 km
          </text>
          <text
            x="164"
            y="34"
            fontFamily="Red Hat Mono, monospace"
            fontSize="8.5"
            fontWeight="500"
            fill="#A6392C"
          >
            Zone 2 · 18 km
          </text>
        </svg>
      </div>

      {/* Zone Legend */}
      <div className="grid grid-cols-1 gap-1.5">
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] bg-success-container border ${
            detectedZone === 1 ? 'border-primary/60' : 'border-primary/20'
          }`}
        >
          <span className="font-label text-[11px] font-semibold text-on-success-container">
            Zone 1: La Línea (5 km)
          </span>
          <span className="font-mono text-[12px] font-medium text-on-success-container tabular-nums">
            €{zone1MinEur} Min
          </span>
        </div>
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] bg-secondary-container border ${
            detectedZone === 2 ? 'border-secondary/80' : 'border-secondary/25'
          }`}
        >
          <span className="font-label text-[11px] font-semibold text-on-secondary-container">
            Zone 2: Gibraltar, Alcaidesa &amp; Sotogrande
          </span>
          <span className="font-mono text-[12px] font-medium text-on-secondary-container tabular-nums">
            £{zone2MinGbp} / €{zone2MinEur} Min
          </span>
        </div>
      </div>
    </div>
  );
}
