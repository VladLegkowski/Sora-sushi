import { useEffect, useRef, useState } from 'react';
import { DELIVERY_TOWNS } from '../data/menuData';
import { DeliveryTownId, DeliveryZoneId } from '../types';
import { detectTownFromAddress } from '../store/useStoreState';

const ZONE2_TOWN_IDS: DeliveryTownId[] = DELIVERY_TOWNS
  .filter((t) => t.zone === 2)
  .map((t) => t.id);

function townPausedNotice(label: string): string {
  return `Busy night in the kitchen! We've temporarily paused deliveries to ${label} tonight.`;
}

interface DeliveryZoneMapCardProps {
  /** Text used for zone detection: the selected quick street, or the typed address. */
  zoneSource: string;
  onSelectZone: (street: string | null) => void;
  detectedZone: DeliveryZoneId;
  zone1MinEur: number;
  zone2MinGbp: number;
  zone2MinEur: number;
  pausedTowns: DeliveryTownId[];
}

// Map coordinates (marker dot + label block) for each town on the SVG map.
const TOWN_MAP_COORDS: Record<
  DeliveryTownId,
  {
    dot: { cx: number; cy: number };
    label: { x: number; y: number; text: string; size: number };
  }
> = {
  'la-linea': {
    dot: { cx: 128, cy: 126 },
    label: { x: 137, y: 123, text: 'Secret Sushi Kitchen', size: 9.5 },
  },
  gibraltar: {
    dot: { cx: 126, cy: 168 },
    label: { x: 136, y: 172, text: 'Gibraltar', size: 9.5 },
  },
  'san-roque': {
    dot: { cx: 80, cy: 108 },
    label: { x: 26, y: 102, text: 'San Roque', size: 8.5 },
  },
  alcaidesa: {
    dot: { cx: 166, cy: 92 },
    label: { x: 174, y: 95, text: 'Alcaidesa / San Roque Club', size: 9 },
  },
  sotogrande: {
    dot: { cx: 210, cy: 62 },
    label: { x: 218, y: 65, text: 'Sotogrande', size: 9.5 },
  },
};

function townLabel(townId: DeliveryTownId): string {
  return DELIVERY_TOWNS.find((t) => t.id === townId)?.label ?? townId;
}

function townPostcodes(townId: DeliveryTownId): readonly string[] {
  return DELIVERY_TOWNS.find((t) => t.id === townId)?.postcodes ?? [];
}

// Paused-town map marker: error-tinted backing circle with a crisp red ✕.
function TownCross({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="6" fill="#FFDAD6" stroke="#BA1A1A" strokeWidth="1.2" />
      <line
        x1={cx - 3}
        y1={cy - 3}
        x2={cx + 3}
        y2={cy + 3}
        stroke="#BA1A1A"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1={cx + 3}
        y1={cy - 3}
        x2={cx - 3}
        y2={cy + 3}
        stroke="#BA1A1A"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
  );
}

export function DeliveryZoneMapCard({
  zoneSource,
  onSelectZone,
  detectedZone,
  zone1MinEur,
  zone2MinGbp,
  zone2MinEur,
  pausedTowns,
}: DeliveryZoneMapCardProps) {
  const [tooltipTown, setTooltipTown] = useState<DeliveryTownId | null>(null);
  // Town marker hovered/tapped on the SVG map — drives the postcode badge.
  const [hoveredMapTown, setHoveredMapTown] = useState<DeliveryTownId | null>(null);
  // Paused-town pill tooltip appears after a 500ms hover delay (tap shows it
  // instantly); the timer is cancelled when the pointer/focus leaves.
  const tooltipDelayRef = useRef<number | null>(null);
  const clearTooltipTimer = () => {
    if (tooltipDelayRef.current !== null) {
      window.clearTimeout(tooltipDelayRef.current);
      tooltipDelayRef.current = null;
    }
  };
  useEffect(() => clearTooltipTimer, []);
  const lower = zoneSource.toLowerCase();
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

  const zona1Paused = pausedTowns.includes('la-linea');
  const zone2Paused = ZONE2_TOWN_IDS.every((id) => pausedTowns.includes(id));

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
              ? `Zone 2: €${zone2MinEur} / £${zone2MinGbp} Min`
              : `Zone 1: €${zone1MinEur} Min`}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DELIVERY_TOWNS.map((town) => {
            const isSelected = zoneSource.toLowerCase() === town.full.toLowerCase();
            const isTownPaused = pausedTowns.includes(town.id);
            const notice = townPausedNotice(town.label);
            const showTooltip = isTownPaused && tooltipTown === town.id;
            return (
              <button
                key={town.id}
                type="button"
                onClick={() => {
                  clearTooltipTimer();
                  if (isTownPaused) {
                    // Tap / click: show (or keep) the paused explanation bubble.
                    setTooltipTown(town.id);
                    return;
                  }
                  setTooltipTown(null);
                  onSelectZone(isSelected ? null : town.full);
                }}
                onMouseEnter={() => {
                  if (isTownPaused) {
                    clearTooltipTimer();
                    tooltipDelayRef.current = window.setTimeout(
                      () => setTooltipTown(town.id),
                      500
                    );
                  }
                }}
                onMouseLeave={() => {
                  clearTooltipTimer();
                  if (tooltipTown === town.id) setTooltipTown(null);
                }}
                onFocus={() => {
                  if (isTownPaused) {
                    clearTooltipTimer();
                    tooltipDelayRef.current = window.setTimeout(
                      () => setTooltipTown(town.id),
                      500
                    );
                  }
                }}
                onBlur={() => {
                  clearTooltipTimer();
                  if (tooltipTown === town.id) setTooltipTown(null);
                }}
                aria-pressed={isSelected}
                aria-describedby={showTooltip ? `paused-town-tooltip-${town.id}` : undefined}
                className={`relative px-2.5 py-1 rounded-full border font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  isTownPaused
                    ? 'bg-surface-container-low border-outline-variant text-on-surface-variant cursor-not-allowed'
                    : isSelected
                      ? 'bg-primary-container border-primary/40 text-on-primary-container'
                      : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className={isTownPaused ? 'opacity-60' : undefined}>
                  {town.label}
                  {isTownPaused && (
                    <span className="ml-1.5 font-label text-[9px] font-bold uppercase tracking-wider text-error">
                      Paused
                    </span>
                  )}
                </span>
                {showTooltip && (
                  <span
                    id={`paused-town-tooltip-${town.id}`}
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-64 sm:w-72 -translate-x-1/2 rounded-lg border border-outline-variant bg-on-surface px-3 py-2 font-body text-[12px] font-medium leading-[17px] text-surface shadow-xl normal-case whitespace-normal text-left"
                  >
                    {notice}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Embedded Map Centered on Campo de Gibraltar (Gibraltar to Sotogrande) */}
      <div className="relative rounded-xl overflow-hidden border border-outline-variant bg-surface-container-low h-48 md:h-52">
        {/* Floating postcode badge for the hovered/tapped map marker, positioned
            above the marker as a percentage of the 360×220 viewBox so text
            never clips at the SVG edges. */}
        {hoveredMapTown !== null && (() => {
          const coords = TOWN_MAP_COORDS[hoveredMapTown];
          const pctX = (coords.dot.cx / 360) * 100;
          // Long labels wrap instead of stretching; markers near the card's
          // left/right edge anchor to that edge so the badge never clips.
          const align =
            pctX < 32
              ? { transform: 'translate(-15%, calc(-100% - 12px))', textAlign: 'left' as const }
              : pctX > 70
                ? { transform: 'translate(-85%, calc(-100% - 12px))', textAlign: 'right' as const }
                : { transform: 'translate(-50%, calc(-100% - 12px))', textAlign: 'center' as const };
          return (
            <div
              className="pointer-events-none absolute z-50 max-w-[240px] whitespace-normal rounded-lg border border-outline-variant bg-on-surface px-2.5 py-1.5 font-body text-[11px] font-medium leading-[15px] text-surface shadow-xl"
              style={{
                left: `${pctX}%`,
                top: `${(coords.dot.cy / 220) * 100}%`,
                transform: align.transform,
                textAlign: align.textAlign,
              }}
            >
              {pausedTowns.includes(hoveredMapTown)
                ? `${townLabel(hoveredMapTown)} (${townPostcodes(hoveredMapTown).join(', ')}) — Paused tonight`
                : `${townLabel(hoveredMapTown)} · ${townPostcodes(hoveredMapTown).join(', ')}`}
            </div>
          );
        })()}
        <svg
          viewBox="0 0 360 220"
          className="w-full h-full"
          role="img"
          aria-label="Map of delivery zones from Gibraltar and La Línea through La Alcaidesa to Sotogrande"
          onClick={() => setHoveredMapTown(null)}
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
            fillOpacity={zone2Paused ? 0.04 : 0.12}
            stroke="#E86A58"
            strokeWidth={zone2Paused ? 0.75 : 1.5}
            strokeDasharray="5 3"
            opacity={zone2Paused ? 0.3 : 1}
          />
          {/* Inner Circle: Zone 1 (5 km radius - La Línea) */}
          <circle
            cx="128"
            cy="126"
            r="22"
            fill="#2D4739"
            fillOpacity={zona1Paused ? 0.06 : 0.18}
            stroke="#2D4739"
            strokeWidth={zona1Paused ? 0.75 : 2}
            opacity={zona1Paused ? 0.35 : 1}
          />

          {/* Area Markers — paused towns show a red ✕ instead of a dot.
              Each has an invisible hit-target that shows the postcode badge
              on hover / focus / tap. */}
          {(['san-roque', 'alcaidesa', 'sotogrande', 'gibraltar'] as DeliveryTownId[]).map(
            (townId) => {
              const coords = TOWN_MAP_COORDS[townId];
              const isPaused = pausedTowns.includes(townId);
              return (
                <g key={townId}>
                  {isPaused ? (
                    <TownCross cx={coords.dot.cx} cy={coords.dot.cy} />
                  ) : (
                    <circle
                      cx={coords.dot.cx}
                      cy={coords.dot.cy}
                      r="3.5"
                      fill="#777775"
                      stroke="#FFFFFF"
                      strokeWidth="1"
                    />
                  )}
                  <text
                    x={coords.label.x}
                    y={coords.label.y}
                    fontFamily="Instrument Sans, sans-serif"
                    fontSize={coords.label.size}
                    fontWeight="600"
                    fill="#1A1A1A"
                    opacity={isPaused ? 0.55 : 1}
                  >
                    {coords.label.text}
                  </text>
                  <title>
                    {`${townLabel(townId)} · Postcodes: ${townPostcodes(townId).join(', ')}${
                      isPaused ? ' (Paused tonight)' : ''
                    }`}
                  </title>
                  {/* Invisible hit-target for hover / focus / tap */}
                  <circle
                    cx={coords.dot.cx}
                    cy={coords.dot.cy}
                    r="12"
                    fill="transparent"
                    tabIndex={0}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setHoveredMapTown(townId)}
                    onMouseLeave={() =>
                      setHoveredMapTown((prev) => (prev === townId ? null : prev))
                    }
                    onFocus={() => setHoveredMapTown(townId)}
                    onBlur={() =>
                      setHoveredMapTown((prev) => (prev === townId ? null : prev))
                    }
                    onClick={(e) => {
                      // Tap on mobile toggles; stop bubbling so the map
                      // background's clear-on-click doesn't swallow it.
                      e.stopPropagation();
                      setHoveredMapTown((prev) => (prev === townId ? null : townId));
                    }}
                  />
                </g>
              );
            }
          )}

          {/* Kitchen Hub Pin (La Línea) — red ✕ when La Línea is paused */}
          <g>
            {zona1Paused ? (
              <TownCross cx={128} cy={126} />
            ) : (
              <circle cx="128" cy="126" r="5.5" fill="#2D4739" stroke="#FFFFFF" strokeWidth="1.8" />
            )}
            <text
              x="137"
              y="123"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="9.5"
              fontWeight="600"
              fill="#1A1A1A"
              opacity={zona1Paused ? 0.55 : 1}
            >
              Secret Sushi Kitchen
            </text>
            <text
              x="137"
              y="134"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="8.5"
              fill="#464745"
              opacity={zona1Paused ? 0.55 : 1}
            >
              La Línea
            </text>
            <title>
              {`${townLabel('la-linea')} · Postcodes: ${townPostcodes('la-linea').join(', ')}${
                zona1Paused ? ' (Paused tonight)' : ''
              }`}
            </title>
            <circle
              cx={TOWN_MAP_COORDS['la-linea'].dot.cx}
              cy={TOWN_MAP_COORDS['la-linea'].dot.cy}
              r="12"
              fill="transparent"
              tabIndex={0}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={() => setHoveredMapTown('la-linea')}
              onMouseLeave={() =>
                setHoveredMapTown((prev) => (prev === 'la-linea' ? null : prev))
              }
              onFocus={() => setHoveredMapTown('la-linea')}
              onBlur={() =>
                setHoveredMapTown((prev) => (prev === 'la-linea' ? null : prev))
              }
              onClick={(e) => {
                e.stopPropagation();
                setHoveredMapTown((prev) => (prev === 'la-linea' ? null : 'la-linea'));
              }}
            />
          </g>

          {/* Active User Pin */}
          <circle
            cx={pinCoords.cx}
            cy={pinCoords.cy}
            r="5.5"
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
            opacity={zone2Paused ? 0.35 : 1}
          >
            Zone 2 · 18 km
          </text>
        </svg>
      </div>

      {/* Zone Legend */}
      <div className="grid grid-cols-1 gap-1.5">
        <div
          title={
            !zona1Paused
              ? `Zone 1: La Línea — €${zone1MinEur} minimum`
              : `Zone 1 is paused tonight. ${townPausedNotice('La Línea')}`
          }
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] border ${
            zona1Paused
              ? 'bg-surface-container-low border-outline-variant opacity-60'
              : detectedZone === 1
                ? 'bg-success-container border-primary/60'
                : 'bg-success-container border-primary/20'
          }`}
        >
          <span
            className={`font-label text-[11px] font-semibold ${
              zona1Paused ? 'text-on-surface-variant' : 'text-on-success-container'
            }`}
          >
            Zone 1: La Línea (5 km)
            {zona1Paused && (
              <span className="ml-1.5 font-label text-[9px] font-bold uppercase tracking-wider text-error">
                Paused
              </span>
            )}
          </span>
          <span
            className={`font-mono text-[12px] font-medium tabular-nums ${
              zona1Paused ? 'text-on-surface-variant line-through' : 'text-on-success-container'
            }`}
          >
            €{zone1MinEur} Min
          </span>
        </div>
        <div
          title={
            !zone2Paused
              ? `Zone 2: Gibraltar, Alcaidesa & Sotogrande — €${zone2MinEur} / £${zone2MinGbp} minimum`
              : `Zone 2 is paused tonight. ${townPausedNotice('Gibraltar')}`
          }
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] border ${
            zone2Paused
              ? 'bg-surface-container-low border-outline-variant opacity-60'
              : detectedZone === 2
                ? 'bg-secondary-container border-secondary/80'
                : 'bg-secondary-container border-secondary/25'
          }`}
        >
          <span
            className={`font-label text-[11px] font-semibold ${
              zone2Paused ? 'text-on-surface-variant' : 'text-on-secondary-container'
            }`}
          >
            Zone 2: Gibraltar, Alcaidesa / San Roque &amp; Soto
            {zone2Paused && (
              <span className="ml-1.5 font-label text-[9px] font-bold uppercase tracking-wider text-error">
                Paused
              </span>
            )}
          </span>
          <span
            className={`font-mono text-[12px] font-medium tabular-nums ${
              zone2Paused ? 'text-on-surface-variant line-through' : 'text-on-secondary-container'
            }`}
          >
            €{zone2MinEur} / £{zone2MinGbp} Min
          </span>
        </div>
      </div>
    </div>
  );
}
