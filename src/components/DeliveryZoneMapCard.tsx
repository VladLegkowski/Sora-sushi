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
  const isCampamento = lower.includes('campamento') || lower.includes('san roque');
  const pinCoords = isCampamento
    ? { cx: 108, cy: 48, label: 'Campamento' }
    : detectedZone === 2
      ? { cx: 184, cy: 138, label: 'Gibraltar' }
      : { cx: 158, cy: 56, label: 'La Línea' };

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

      {/* Custom Embedded SVG Map of La Línea & Gibraltar */}
      <div className="rounded-xl overflow-hidden border border-outline-variant bg-surface-container-low h-44">
        <svg
          viewBox="0 0 360 200"
          className="w-full h-full"
          role="img"
          aria-label="Map of La Línea de la Concepción and Gibraltar delivery radius zones"
        >
          <rect width="360" height="200" fill="#E8EFEA" />
          <path
            d="M0,0 L360,0 L360,82 L245,88 L220,105 L205,142 L195,178 L178,185 L168,152 L175,112 L152,92 L95,102 L35,86 L0,94 Z"
            fill="#FAF9F6"
            stroke="#C7C6C4"
            strokeWidth="1.5"
          />
          <path
            d="M90,25 L260,25 M110,50 L250,50 M140,10 L140,85 M185,10 L185,95 M225,15 L225,80"
            stroke="#E3E2E0"
            strokeWidth="1"
          />
          <line
            x1="158"
            y1="96"
            x2="212"
            y2="96"
            stroke="#777775"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <circle
            cx="182"
            cy="72"
            r="88"
            fill="#E86A58"
            fillOpacity="0.14"
            stroke="#E86A58"
            strokeWidth="1.5"
            strokeDasharray="5 3"
          />
          <circle
            cx="182"
            cy="72"
            r="44"
            fill="#2D4739"
            fillOpacity="0.18"
            stroke="#2D4739"
            strokeWidth="2"
          />
          <circle cx="182" cy="72" r="6" fill="#2D4739" stroke="#FFFFFF" strokeWidth="2" />
          <text
            x="192"
            y="70"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="10"
            fontWeight="600"
            fill="#1A1A1A"
          >
            Sora Sushi Kitchen
          </text>
          <text
            x="192"
            y="82"
            fontFamily="Instrument Sans, sans-serif"
            fontSize="9"
            fill="#464745"
          >
            La Línea
          </text>

          {/* Dynamic User Location Pin */}
          <circle
            cx={pinCoords.cx}
            cy={pinCoords.cy}
            r="5.5"
            fill="#E86A58"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            className="transition-all duration-200"
          />
          <text
            x={pinCoords.cx + 9}
            y={pinCoords.cy + 4}
            fontFamily="Instrument Sans, sans-serif"
            fontSize="10"
            fontWeight="600"
            fill="#1A1A1A"
          >
            {pinCoords.label}
          </text>

          <text
            x="150"
            y="38"
            fontFamily="Red Hat Mono, monospace"
            fontSize="9"
            fontWeight="500"
            fill="#2D4739"
          >
            5 km
          </text>
          <text
            x="238"
            y="20"
            fontFamily="Red Hat Mono, monospace"
            fontSize="9"
            fontWeight="500"
            fill="#A6392C"
          >
            10 km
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
            Zone 2: Gibraltar &amp; Outer (10 km)
          </span>
          <span className="font-mono text-[12px] font-medium text-on-secondary-container tabular-nums">
            £{zone2MinGbp} / €{zone2MinEur} Min
          </span>
        </div>
      </div>
    </div>
  );
}
