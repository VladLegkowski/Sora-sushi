import { useEffect, useRef, useState } from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Ban,
  Banknote,
  Check,
  Copy,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  PauseCircle,
  Plus,
  ShoppingBag,
  Smartphone,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { PAYMENT_METHODS, DELIVERY_TOWNS } from '../data/menuData';
import {
  BIZUM_PHONE,
  PAYPAL_EMAIL,
  REVOLUT_HANDLE,
  buildPayPalMeUrl,
  buildRevolutPayUrl,
} from '../utils/whatsapp';
import {
  CartItem,
  DeliveryTownId,
  MenuItem,
  Order,
  PaymentMethodId,
} from '../types';
import { detectTownFromAddress } from '../store/useStoreState';
import {
  ALLOWED_POSTCODES,
  AddressSuggestion,
  buildGoogleMapsPinUrl,
  extractAddressAndPin,
  isPostcodePaused,
  postcodeToTown,
  reverseGeocodeCoords,
  searchLocalAddresses,
} from '../utils/geocoding';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onBrowseMenu: () => void;
  isOpen: boolean;
  menuItems: MenuItem[];
  cart: CartItem[];
  cartCount: number;
  cartTotalEur: number;
  cartTotalGbp: number;
  address: string;
  onChangeAddress: (next: string) => void;
  detectedZone: number;
  activeZoneMinEur: number;
  zone1MinEur: number;
  zone2MinGbp: number;
  pausedTowns: DeliveryTownId[];
  nextOrderRef: string;
  onAdjustQty: (itemId: string, delta: number) => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerPhone?: string;
    paymentMethod: PaymentMethodId;
    orderRef: string;
    cutleryCount: number;
    pinUrl?: string;
  }) => Promise<Order | null>;
}

// Derived from ALLOWED_POSTCODES (which derives from DELIVERY_TOWNS) so the
// message can never drift from the actual delivery area.
const OUT_OF_AREA_MESSAGE = `Sorry, we only deliver to postcodes ${ALLOWED_POSTCODES.filter(
  (pc) => pc !== 'GX11 1AA'
).join(', ')} & Gibraltar.`;

const ALLOWED_POSTCODE_SET = new Set<string>(ALLOWED_POSTCODES);
// Any 5-digit Spanish postcode typed into the address is checked against the
// allowed set — so Algeciras 11407 warns just like a bad 113xx.
const FIVE_DIGIT_POSTCODE_RE = /\b(\d{5})\b/;
const GIBRALTAR_POSTCODE_RE = /gx\s*11\s*1\s*aa/i;

function townLabel(townId: DeliveryTownId): string {
  return DELIVERY_TOWNS.find((t) => t.id === townId)?.label ?? townId;
}

const PAYMENT_ICON_MAP: Record<PaymentMethodId, typeof Smartphone> = {
  bizum: Smartphone,
  revolut: ArrowLeftRight,
  paypal: Wallet,
  cash: Banknote,
};

function StepHeader({
  step,
  title,
  done,
  className = '',
}: {
  step: number;
  title: string;
  done: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span
        aria-hidden="true"
        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 font-label text-[11px] font-bold ${
          done
            ? 'bg-primary text-on-primary'
            : 'bg-surface-container text-on-surface-variant border border-outline-variant'
        }`}
      >
        {done ? <Check className="w-3 h-3" /> : step}
      </span>
      <h3 className="font-label text-sm font-medium tracking-wide uppercase text-on-surface">
        {title}
      </h3>
    </div>
  );
}

function TransferRow({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center gap-2 px-3.5 py-2.5">
      <span className="font-label text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant w-24 shrink-0">
        {label}
      </span>
      <span className="flex-1 min-w-0 font-mono text-[13px] font-medium text-on-surface tabular-nums truncate">
        {value}
      </span>
      <CopyChip label="Copy" done={copied} onClick={onCopy} />
    </div>
  );
}

function CopyChip({ label, done, onClick }: { label: string; done: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-surface-container-low text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container shrink-0 transition-colors"
    >
      {done ? (
        <>
          <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

// Compares two address texts ignoring all digits, so a GPS-captured street
// like "Avenida del Estrecho 114-128, La Línea de la Concepción, 11315" is
// still recognized when the customer edits just the door number ("…118, …").
function sameStreetIgnoringNumbers(a: string, b: string): boolean {
  const norm = (s: string) =>
    s.toLowerCase().replace(/\d+/g, '').replace(/\s+/g, ' ').trim();
  const normalized = norm(a);
  return normalized !== '' && normalized === norm(b);
}

export function CartDrawer({
  open,
  onClose,
  onBrowseMenu,
  isOpen,
  menuItems,
  cart,
  cartCount,
  cartTotalEur,
  cartTotalGbp,
  address,
  onChangeAddress,
  detectedZone,
  activeZoneMinEur,
  zone1MinEur,
  zone2MinGbp,
  pausedTowns,
  nextOrderRef,
  onAdjustQty,
  onSubmitOrder,
}: CartDrawerProps) {
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethodId>('bizum');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'amount' | 'handle' | 'ref' | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [closedNotice, setClosedNotice] = useState(false);
  const [soldOutNotice, setSoldOutNotice] = useState<string | null>(null);
  const soldOutTimerRef = useRef<number | null>(null);
  // Nominatim address autocomplete state.
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<AddressSuggestion | null>(null);
  const debounceRef = useRef<number | null>(null);
  const suggestBoxRef = useRef<HTMLDivElement | null>(null);
  // Sequence guard for queued Nominatim lookups (see the debounced search).
  const searchSeqRef = useRef(0);
  // "Use GPS": browser geolocation + reverse geocode. The captured pin lives
  // in selectedSuggestion (lat, lon, postcode, isAllowed) so it survives the
  // customer appending a flat/door number to the address text.
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  // Raw device coordinates captured by "Use GPS". Kept separately from
  // selectedSuggestion so the exact pin survives the customer correcting the
  // street label afterwards (reverse geocoding can return an urbanization
  // lane instead of the nearby street, per OSM data).
  const [gpsPin, setGpsPin] = useState<AddressSuggestion | null>(null);
  // True while a queued Nominatim lookup for the typed address is in flight.
  const [searchingAddress, setSearchingAddress] = useState(false);
  // True when the last lookup failed (throttled/offline) — the customer gets
  // a visible "unavailable" line instead of a silently empty dropdown.
  const [searchUnavailable, setSearchUnavailable] = useState(false);
  // True when a lookup succeeded but found nothing — Nominatim has no
  // partial street-name matching, so an incomplete name like "Avenida del"
  // legitimately returns nothing until enough of the street is typed.
  const [noMatches, setNoMatches] = useState(false);
  // Free chopsticks & cutlery sets ("how many people?"), clamped 0–12.
  const [cutleryCount, setCutleryCount] = useState(2);
  const clampCutlery = (next: number) => Math.max(0, Math.min(12, next));
  const adjustCutlery = (delta: number) =>
    setCutleryCount((prev) => clampCutlery(prev + delta));

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  // Prevent the page behind the drawer from scrolling while it is open.
  useBodyScrollLock(open);

  // iOS Safari: reset the drawer body's scroll to the top whenever the drawer
  // opens or transitions to the order-confirmation view, so the header is
  // always reachable and visible.
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) {
      bodyScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [open, confirmedOrder]);

  // If an item in the cart was 86'd (or deleted) while the drawer was open,
  // drop it from the cart and show a brief notice.
  useEffect(() => {
    if (!open) {
      setSoldOutNotice(null);
      return;
    }
    const soldOut = cart.filter((c) => {
      const menuItem = menuItems.find((m) => m.id === c.itemId);
      return menuItem ? !menuItem.isAvailable : false;
    });
    if (soldOut.length === 0) return;
    soldOut.forEach((c) => onAdjustQty(c.itemId, -c.qty));
    setSoldOutNotice(soldOut.map((c) => c.name).join(', '));
    if (soldOutTimerRef.current) window.clearTimeout(soldOutTimerRef.current);
    soldOutTimerRef.current = window.setTimeout(() => setSoldOutNotice(null), 5000);
  }, [open, menuItems, cart, onAdjustQty]);

  useEffect(() => {
    return () => {
      if (soldOutTimerRef.current) window.clearTimeout(soldOutTimerRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setCopiedKey(null);
  }, [selectedPayment]);

  useEffect(() => {
    setPaymentConfirmed(false);
  }, [selectedPayment, cartTotalEur]);

  useEffect(() => {
    if (open) setClosedNotice(false);
  }, [open]);

  // Close the suggestions dropdown on outside clicks / Escape.
  useEffect(() => {
    if (!open) return;
    const handlePointer = (e: MouseEvent) => {
      if (suggestBoxRef.current && !suggestBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    window.addEventListener('mousedown', handlePointer);
    return () => window.removeEventListener('mousedown', handlePointer);
  }, [open]);

  // Debounced Nominatim search: fire 400ms after typing pauses (min 3 chars).
  // Skipped when the current text IS the selected suggestion's label, so
  // picking a suggestion doesn't immediately re-search and re-open the list.
  // Door-number edits of the captured street still re-search: the typed
  // number is spliced into the suggestion labels by searchLocalAddresses.
  useEffect(() => {
    if (!open) {
      setSuggestions([]);
      setShowSuggestions(false);
      setSearchingAddress(false);
      setSearchUnavailable(false);
      setNoMatches(false);
      return;
    }
    const trimmed = address.trim();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (
      trimmed.length < 3 ||
      (selectedSuggestion !== null && trimmed === selectedSuggestion.displayLabel)
    ) {
      setSuggestions([]);
      setShowSuggestions(false);
      setSearchingAddress(false);
      setSearchUnavailable(false);
      setNoMatches(false);
      return;
    }
    const seq = ++searchSeqRef.current;
    setSearchingAddress(true);
    setSearchUnavailable(false);
    setNoMatches(false);
    debounceRef.current = window.setTimeout(() => {
      searchLocalAddresses(trimmed).then(
        (results) => {
          // The shared request queue can resolve older searches late (they
          // are spaced ≥1.1s apart); only the newest query may render rows.
          if (searchSeqRef.current !== seq) return;
          setSearchingAddress(false);
          setNoMatches(results.length === 0);
          setSuggestions(results);
          // Always show the dropdown whenever there is at least one match —
          // even a single exact match, so the customer can tap the validated
          // suggestion to capture its map pin.
          setShowSuggestions(results.length > 0);
        },
        () => {
          // Service unreachable/throttled: never cache, never block typing.
          if (searchSeqRef.current !== seq) return;
          setSearchingAddress(false);
          setSuggestions([]);
          setShowSuggestions(false);
          setSearchUnavailable(true);
        }
      );
    }, 400);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [open, address, selectedSuggestion]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSelectSuggestion = (suggestion: AddressSuggestion) => {
    // Defensive: paused / out-of-area rows render disabled and can't be
    // picked, but never let one through if it somehow fires.
    if (!suggestion.isAllowed) return;
    if (suggestion.townId !== null && pausedTowns.includes(suggestion.townId)) return;
    // The picked suggestion's street-level coords take over from any
    // previously captured device pin.
    setGpsPin(null);
    setSelectedSuggestion(suggestion);
    onChangeAddress(suggestion.displayLabel);
    setSuggestions([]);
    setShowSuggestions(false);
    setSearchingAddress(false);
    setSearchUnavailable(false);
  };

  // "Use GPS": ask the browser for coordinates, reverse-geocode them into a
  // street + postcode suggestion, and capture the exact pin. An out-of-area
  // result still fills the address — the outOfArea guard then blocks
  // checkout and shows the delivery-area banner, same as manual typing.
  const handleUseGps = () => {
    if (locatingGps) return;
    if (!navigator.geolocation) {
      setGpsNotice('Your browser does not support GPS location — please type your address.');
      return;
    }
    setLocatingGps(true);
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        void reverseGeocodeCoords(latitude, longitude).then((suggestion) => {
          setLocatingGps(false);
          if (!suggestion) {
            setGpsNotice('Could not resolve your street from GPS — please type your address.');
            return;
          }
          setSuggestions([]);
          setShowSuggestions(false);
          setGpsPin(suggestion);
          setSelectedSuggestion(suggestion);
          onChangeAddress(suggestion.displayLabel);
        });
      },
      (error) => {
        setLocatingGps(false);
        setGpsNotice(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission denied — please type your address instead.'
            : 'Could not read your location — please type your address instead.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  // Keep the captured pin while the customer appends a flat/door number to
  // the selected street; drop it when they clear or rewrite the address.
  const handleAddressChange = (next: string) => {
    const trimmed = next.trim();
    if (
      selectedSuggestion === null ||
      trimmed === '' ||
      (!next.startsWith(selectedSuggestion.displayLabel) &&
        !sameStreetIgnoringNumbers(next, selectedSuggestion.displayLabel))
    ) {
      setSelectedSuggestion(null);
    }
    if (trimmed === '') {
      setGpsPin(null);
    } else if (gpsPin !== null) {
      // The device pin represents where the customer physically is, so it
      // survives street-name corrections (GPS labels can lag reality when
      // OSM names an urbanization lane). It is only dropped when the typed
      // postcode/town clearly disagrees with the captured location.
      const typedPostcode = next.match(FIVE_DIGIT_POSTCODE_RE)?.[1];
      if (typedPostcode !== undefined && typedPostcode !== gpsPin.postcode) {
        setGpsPin(null);
      }
    }
    onChangeAddress(next);
  };

  // Slide animation: the drawer stays mounted while closed — the panel is
  // translated off-screen with a transform transition, and `inert` blocks
  // focus/clicks while it is hidden (respects prefers-reduced-motion via CSS).
  const drawerClosed = !open;

  const pct = activeZoneMinEur > 0 ? Math.min(100, Math.round((cartTotalEur / activeZoneMinEur) * 100)) : 100;
  const diff = Math.max(0, activeZoneMinEur - cartTotalEur);
  const selectedPaymentMeta = PAYMENT_METHODS.find((m) => m.id === selectedPayment)!;
  const hasSoldOutItem = cart.some((c) =>
    menuItems.some((m) => m.id === c.itemId && !m.isAvailable)
  );
  // Town-level enforcement: fall back to La Línea / Zone 1 when the customer
  // typed a local street without naming their town.
  const detectedTown: DeliveryTownId = detectTownFromAddress(address) ?? 'la-linea';
  const detectedTownLabel =
    DELIVERY_TOWNS.find((t) => t.id === detectedTown)?.label ?? 'La Línea';
  const isSelectedTownOpen = !pausedTowns.includes(detectedTown);

  // Out-of-area guard: a selected out-of-area suggestion, or a manually typed
  // 5-digit postcode outside the allowed set (Gibraltar is always allowed).
  const typedPostcodeMatch = address.match(FIVE_DIGIT_POSTCODE_RE);
  const typedIsGibraltar = GIBRALTAR_POSTCODE_RE.test(address);
  const typedDisallowedPostcode =
    typedPostcodeMatch !== null &&
    !typedIsGibraltar &&
    !ALLOWED_POSTCODE_SET.has(typedPostcodeMatch[1]);
  const outOfArea =
    (selectedSuggestion !== null && !selectedSuggestion.isAllowed) ||
    typedDisallowedPostcode;

  // Paused-town guard via postcode: detectTownFromAddress resolves a typed
  // postcode (e.g. "Calle Real 42, 11313") to its town, and a selected
  // suggestion carries its townId — either way a paused town blocks checkout.
  const typedPostcode =
    typedPostcodeMatch?.[1] ??
    (typedIsGibraltar ? 'GX11 1AA' : null);
  const typedPausedPostcode =
    typedPostcode !== null && isPostcodePaused(typedPostcode, pausedTowns)
      ? typedPostcode
      : null;
  const selectedPausedPostcode =
    selectedSuggestion !== null &&
    selectedSuggestion.townId !== null &&
    pausedTowns.includes(selectedSuggestion.townId)
      ? selectedSuggestion.postcode
      : null;
  const pausedTownPostcode = typedPausedPostcode ?? selectedPausedPostcode;
  const pausedTownBlockMessage =
    pausedTownPostcode !== null
      ? `Busy night in the kitchen — deliveries to ${townLabel(
          postcodeToTown(pausedTownPostcode) ?? detectedTown
        )} (${pausedTownPostcode}) are paused tonight.`
      : null;
  // The paused notice renders exactly once (above the confirm button):
  // postcode-specific when a paused postcode is involved, otherwise the
  // generic keyword-detected message.
  const pausedAlertMessage =
    pausedTownBlockMessage ??
    (!isSelectedTownOpen
      ? `Busy night in the kitchen — deliveries to ${detectedTownLabel} are paused tonight.`
      : null);

  const transferSelected = selectedPayment !== 'cash';
  const step1Done = cart.length > 0 && cartTotalEur >= activeZoneMinEur;
  const step2Done =
    customerName.trim() !== '' &&
    customerPhone.trim() !== '' &&
    address.trim() !== '' &&
    !outOfArea;
  const step3Done = !transferSelected || paymentConfirmed;
  const payCurrency: 'EUR' | 'GBP' = detectedZone === 2 ? 'GBP' : 'EUR';
  const payAmount = payCurrency === 'GBP' ? cartTotalGbp : cartTotalEur;
  const revolutPayUrl = buildRevolutPayUrl(payAmount, payCurrency, nextOrderRef);
  const payPalMeUrl = buildPayPalMeUrl(cartTotalEur);
  const isPaypal = selectedPayment === 'paypal';
  const sendToValue =
    selectedPayment === 'revolut'
      ? `@${REVOLUT_HANDLE}`
      : isPaypal
        ? PAYPAL_EMAIL
        : (selectedPaymentMeta.handle ?? '');
  const isBizum = selectedPayment === 'bizum';
  const amountValue =
    isBizum || isPaypal
      ? `€${cartTotalEur.toFixed(2)}`
      : `€${cartTotalEur.toFixed(2)} / £${cartTotalGbp.toFixed(2)}`;
  const amountCopyValue =
    isBizum || isPaypal ? cartTotalEur.toFixed(2) : `€${cartTotalEur.toFixed(2)}`;
  const payeeLabel = isBizum ? 'Bizum number' : 'Send to';
  const payeeValue = isBizum ? BIZUM_PHONE : sendToValue;
  const payeeCopyValue = isBizum ? BIZUM_PHONE.replace(/\s+/g, '') : sendToValue;
  const transferHelper = isBizum
    ? 'Open your bank app → Bizum, paste the details above, then tick the box below.'
    : 'Complete the transfer in your app, then tick the box below.';

  // Why is "Confirm Order" disabled? Shown as a hint line in the footer.
  // Reasons already surfaced elsewhere (kitchen closed, sold-out, out-of-area,
  // paused alert) return null so we never say the same thing twice.
  const confirmDisabledReason = (() => {
    if (!isOpen || hasSoldOutItem || outOfArea || pausedAlertMessage !== null) return null;
    if (cart.length === 0) return 'Your batch is empty — add something tasty from tonight\'s menu first.';
    if (cartTotalEur < activeZoneMinEur) {
      return `Add €${(activeZoneMinEur - cartTotalEur).toFixed(2)} more to reach the Zone ${detectedZone} minimum (€${activeZoneMinEur.toFixed(2)}).`;
    }
    if (customerName.trim() === '') return 'Add your name so we know who to hand the order to.';
    if (address.trim() === '') return 'Enter your delivery address to continue.';
    if (customerPhone.trim() === '') return 'Add your mobile / WhatsApp number so we can reach you.';
    if (transferSelected && !paymentConfirmed) {
      return 'Tick the confirmation box above once your transfer is sent.';
    }
    return null;
  })();

  const submitDisabled =
    !isOpen ||
    hasSoldOutItem ||
    !isSelectedTownOpen ||
    outOfArea ||
    pausedTownBlockMessage !== null ||
    cart.length === 0 ||
    cartTotalEur < activeZoneMinEur ||
    customerName.trim() === '' ||
    address.trim() === '' ||
    customerPhone.trim() === '' ||
    (transferSelected && !paymentConfirmed) ||
    submitting;

  const submitLabel = (() => {
    if (!isOpen) return 'Kitchen Paused — Back Soon';
    if (hasSoldOutItem) return 'Sold Out Item in Batch';
    if (pausedTownBlockMessage !== null) {
      return `${townLabel(postcodeToTown(pausedTownPostcode!) ?? detectedTown)} Paused Tonight`;
    }
    if (!isSelectedTownOpen) return `${detectedTownLabel} Paused Tonight`;
    if (submitting) return 'Sending Order…';
    if (cart.length === 0) return 'Add items to start your batch';
    if (cartTotalEur < activeZoneMinEur) {
      return `Add €${diff.toFixed(2)} more for Zone ${detectedZone}`;
    }
    if (
      outOfArea ||
      customerName.trim() === '' ||
      address.trim() === '' ||
      customerPhone.trim() === ''
    ) {
      return 'Complete delivery details';
    }
    if (transferSelected && !paymentConfirmed) return 'Tick the box above after paying';
    return transferSelected ? "I've Paid — Notify Kitchen" : 'Place Cash Order';
  })();

  const copyText = (key: 'amount' | 'handle' | 'ref', text: string) => {
    if (text !== '' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleConfirm = async () => {
    if (
      !isOpen ||
      cart.length === 0 ||
      hasSoldOutItem ||
      customerName.trim() === '' ||
      address.trim() === '' ||
      customerPhone.trim() === '' ||
      submitting ||
      !isSelectedTownOpen ||
      outOfArea ||
      pausedTownBlockMessage !== null ||
      cartTotalEur < activeZoneMinEur ||
      (transferSelected && !paymentConfirmed)
    ) {
      return;
    }
    setSubmitting(true);
    setClosedNotice(false);
    // Pin precedence: a picked/typed-matching street suggestion (street-level
    // coords) wins; otherwise fall back to the raw device pin from GPS.
    const pinSource =
      selectedSuggestion !== null &&
      Number.isFinite(selectedSuggestion.lat) &&
      Number.isFinite(selectedSuggestion.lon)
        ? selectedSuggestion
        : gpsPin !== null &&
            Number.isFinite(gpsPin.lat) &&
            Number.isFinite(gpsPin.lon)
          ? gpsPin
          : null;
    const order = await onSubmitOrder({
      customerName: customerName.trim() || 'Guest Customer',
      customerPhone: customerPhone.trim() || undefined,
      paymentMethod: selectedPayment,
      orderRef: nextOrderRef,
      cutleryCount,
      pinUrl:
        pinSource !== null
          ? buildGoogleMapsPinUrl(pinSource.lat, pinSource.lon)
          : undefined,
    });
    setSubmitting(false);
    if (!order) {
      // Insert rejected server-side (e.g. store just closed): settings have
      // been re-synced by the hook, so show the inline notice instead of the
      // confirmation screen.
      setClosedNotice(true);
      return;
    }
    setConfirmedOrder(order);
    // Reset the checkout form for the next order.
    setCustomerName('');
    setCustomerPhone('');
    setSelectedPayment('bizum');
    setPaymentConfirmed(false);
    setCopiedKey(null);
    setSelectedSuggestion(null);
    setGpsPin(null);
    setCutleryCount(2);
    setGpsNotice(null);
    onChangeAddress('');
  };

  const handleClose = () => {
    setConfirmedOrder(null);
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end ${drawerClosed ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Your Order"
      aria-hidden={drawerClosed || undefined}
      inert={drawerClosed}
    >
      <div
        className={`absolute inset-0 bg-deep-charcoal/50 touch-none transition-opacity duration-300 ease-out ${
          drawerClosed ? 'opacity-0' : 'opacity-100'
        }`}
        onClick={handleClose}
      />

      <aside
        className={`relative z-10 w-full max-w-[33.6rem] bg-surface flex flex-col border-l border-outline-variant h-[100dvh] max-h-[100dvh] overflow-hidden shadow-xl transition-transform duration-300 ease-out ${
          drawerClosed ? 'translate-x-full' : 'translate-x-0'
        }`}
      >
        {/* Drawer Header — pinned; top padding keeps content below the notch */}
        <header className="shrink-0 z-20 bg-surface border-b border-outline-variant px-4 h-[calc(60px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="font-headline text-[18px] leading-[24px] text-on-surface">
              Your Order
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-mono text-[12px] text-on-surface tabular-nums">
              {confirmedOrder ? 'Sent' : `${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cart"
            className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {confirmedOrder ? (
          <div
            ref={bodyScrollRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain"
          >
            <div className="p-5 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="rounded-xl bg-success-container border border-primary/25 p-5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium text-on-success-container">
                    Ref: #{confirmedOrder.id}
                  </span>
                  <span className="font-label text-[11px] font-semibold text-on-success-container">
                    Pending Payment Check
                  </span>
                </div>
                <h3 className="font-headline text-[22px] leading-[28px] text-on-success-container">
                  Order Sent to Secret Sushi Kitchen
                </h3>
                <p className="font-body text-[14px] leading-[20px] text-on-success-container/90">
                  Our kitchen has received your order. Once your transfer is verified by our kitchen, we will begin rolling your batch.
                </p>
              </div>

              <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-on-surface-variant">Customer</span>
                  <span className="font-semibold text-on-surface">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-on-surface-variant shrink-0">Delivery Address</span>
                  <span className="font-medium text-on-surface text-right max-w-[210px] truncate">
                    {extractAddressAndPin(confirmedOrder.address).address}
                  </span>
                </div>
                {extractAddressAndPin(confirmedOrder.address).pinUrl && (
                  <a
                    href={extractAddressAndPin(confirmedOrder.address).pinUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 self-end font-label text-[12px] font-semibold text-primary hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Map Pin
                  </a>
                )}
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-on-surface-variant">Zone</span>
                  <span className="font-mono text-on-surface">Zone {confirmedOrder.zone}</span>
                </div>
                <div className="pt-2 border-t border-outline-variant flex flex-col gap-1">
                  <span className="text-[12px] text-on-surface-variant">Items</span>
                  <p className="text-[13px] font-medium text-on-surface">{confirmedOrder.itemsSummary}</p>
                </div>
                <div className="pt-2 border-t border-outline-variant flex items-center justify-between">
                  <span className="text-[13px] text-on-surface-variant">Total</span>
                  <span className="font-mono text-[14px] font-semibold text-on-surface tabular-nums">
                    €{confirmedOrder.totalEur.toFixed(2)} / £{confirmedOrder.totalGbp.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-[10px] bg-primary text-on-primary px-4 py-3 font-label text-[14px] font-semibold hover:opacity-90 transition-opacity"
              >
                Back to Storefront
              </button>
            </div>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={bodyScrollRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain"
            >
              <main className="p-4 flex flex-col gap-5">
              {/* Step 1 — batch contents & zone minimum progress */}
              <section
                aria-label="Step 1: Your batch and minimum"
                className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant flex flex-col gap-2"
              >
                <StepHeader
                  step={1}
                  title="Your Batch"
                  done={step1Done}
                  className="border-b border-outline-variant pb-3 mb-3"
                />
                <div className="border-b border-outline-variant pb-4 mb-2 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[12px] font-semibold text-on-surface">
                      {diff > 0
                        ? `Add €${diff.toFixed(2)} more to reach Zone ${detectedZone} minimum`
                        : `Zone ${detectedZone} minimum reached — ready to roll!`}
                    </span>
                    <span className="font-mono text-[12px] font-medium text-primary tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="font-body text-[12px] text-on-surface-variant truncate">
                    {detectedZone === 1
                      ? `Zone 1: La Línea (€${zone1MinEur.toFixed(2)} min)`
                      : `Zone 2: Gibraltar, Alcaidesa & Sotogrande (€${activeZoneMinEur.toFixed(2)} / £${zone2MinGbp} min)`}{' '}
                    · {address.trim() || 'Enter your address below'}
                  </p>
                </div>

                {cart.length === 0 ? (
                  <div className="rounded-xl bg-surface-container-lowest p-6 text-center flex flex-col items-center gap-2">
                    <p className="font-title text-[15px] font-semibold text-on-surface">
                      Your batch is empty
                    </p>
                    <p className="font-body text-[13px] text-on-surface-variant">
                      Add fresh maki, nigiri, or signature rolls from tonight&apos;s menu.
                    </p>
                    <button
                      type="button"
                      onClick={onBrowseMenu}
                      className="mt-2 px-4 py-2 rounded-[8px] bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-90"
                    >
                      Browse Menu
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-surface-container-lowest divide-y divide-outline-variant">
                    {cart.map((item) => (
                      <div
                        key={item.itemId}
                        className="p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <p className="font-title text-[15px] leading-[20px] font-semibold text-on-surface truncate">
                            {item.name}
                          </p>
                          <p className="font-body text-[12px] text-on-surface-variant tabular-nums">
                            {item.pieces} pcs · €{item.priceEur.toFixed(2)} / £{item.priceGbp.toFixed(2)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAdjustQty(item.itemId, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container"
                          >
                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <span className="font-mono text-[14px] font-medium tabular-nums min-w-[18px] text-center">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAdjustQty(item.itemId, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Free cutlery stepper — final row inside the batch card */}
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <p className="font-title text-[14px] font-semibold text-on-surface">
                          Chopsticks, Soy &amp; Wasabi
                        </p>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          {cutleryCount === 0
                            ? 'No cutlery needed'
                            : `Free · For ${cutleryCount} ${cutleryCount === 1 ? 'person' : 'people'}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustCutlery(-1)}
                          disabled={cutleryCount === 0}
                          aria-label="Remove one cutlery set"
                          className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="font-mono text-[14px] font-medium tabular-nums min-w-[18px] text-center">
                          {cutleryCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCutlery(1)}
                          disabled={cutleryCount === 12}
                          aria-label="Add one cutlery set"
                          className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                  <div className="flex items-center justify-between border-t border-outline-variant pt-3 mt-3">
                  <span className="font-body text-[14px] text-on-surface-variant">
                    Batch Subtotal
                  </span>
                  <span className="font-mono text-[14px] font-medium text-on-surface tabular-nums">
                    €{cartTotalEur.toFixed(2)} / £{cartTotalGbp.toFixed(2)}
                  </span>
                </div>
              </section>

              {/* Customer Contact */}
              <section
                aria-label="Step 2: Delivery details"
                className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant flex flex-col gap-2"
              >
                <StepHeader step={2} title="Delivery Details" done={step2Done} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name (e.g. Sofia Morales)"
                    aria-label="Customer name"
                    className="w-full rounded-[8px] bg-surface-container-lowest border border-outline-variant px-3 py-2 font-body text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="WhatsApp (e.g. 600 123 456)"
                    aria-label="Mobile phone number"
                    className="w-full rounded-[8px] bg-surface-container-lowest border border-outline-variant px-3 py-2 font-body text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div ref={suggestBoxRef} className="relative">
                  {/* Input row has its own positioning context so the GPS
                      button and spinner stay pinned to the input even when
                      notice text below grows the outer container. */}
                  <div className="relative">
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => handleAddressChange(e.target.value)}
                      aria-label="Delivery street address"
                      aria-expanded={showSuggestions}
                      role="combobox"
                      aria-controls="address-suggestions"
                      aria-autocomplete="list"
                      placeholder="Address (e.g. Calle Real 42)"
                      autoComplete="off"
                      required
                      className="w-full rounded-[8px] bg-surface-container-lowest border border-outline-variant pl-3 pr-14 py-2 font-body text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                    {searchingAddress && (
                      <Loader2
                        className="absolute right-11 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-on-surface-variant"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleUseGps}
                      disabled={locatingGps}
                      aria-label="Use my current location"
                      title="Fill my address from my current location"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-[6px] bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
                    >
                      <LocateFixed
                        className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {showSuggestions && suggestions.length > 0 && (
                    <ul
                      id="address-suggestions"
                      role="listbox"
                      aria-label="Address suggestions"
                      className="absolute z-30 left-0 right-0 top-full mt-1 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-lg overflow-hidden max-h-64 overflow-y-auto"
                    >
                      {suggestions.map((suggestion, idx) => {
                        const isPausedTown =
                          suggestion.townId !== null &&
                          pausedTowns.includes(suggestion.townId);
                        // Paused towns are not selectable — same treatment as
                        // out-of-area rows.
                        const selectable = suggestion.isAllowed && !isPausedTown;
                        return (
                          <li key={`${suggestion.lat}-${suggestion.lon}-${idx}`}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={false}
                              aria-disabled={!selectable}
                              disabled={!selectable}
                              title={
                                selectable
                                  ? undefined
                                  : isPausedTown
                                    ? `Deliveries to ${townLabel(suggestion.townId!)} are paused tonight.`
                                    : `We don't deliver to ${
                                        suggestion.postcode || 'this area'
                                      } — we only cover postcodes ${ALLOWED_POSTCODES.join(', ')}.`
                              }
                              onClick={() => handleSelectSuggestion(suggestion)}
                              className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left border-b border-outline-variant last:border-b-0 transition-colors ${
                                selectable
                                  ? 'hover:bg-surface-container'
                                  : 'opacity-55 cursor-not-allowed'
                              }`}
                            >
                              <span className="font-body text-[13px] text-on-surface min-w-0 truncate">
                                {suggestion.displayLabel}
                              </span>
                              <span className="shrink-0 flex items-center gap-1.5">
                                {suggestion.townId !== null && (
                                  <span
                                    className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-[10px] font-semibold"
                                    title={`Delivery town: ${townLabel(suggestion.townId)}`}
                                  >
                                    {townLabel(suggestion.townId)}
                                  </span>
                                )}
                                {!selectable && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label text-[10px] font-semibold"
                                    title={`We don't deliver to ${
                                      suggestion.postcode || 'this area'
                                    } — we only cover postcodes ${ALLOWED_POSTCODES.join(', ')}.`}
                                  >
                                    <Ban className="w-3 h-3" aria-hidden="true" />
                                    Not delivering
                                  </span>
                                )}
                                {isPausedTown && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label text-[10px] font-semibold"
                                    title={`Deliveries to ${townLabel(
                                      suggestion.townId!
                                    )} are paused tonight.`}
                                  >
                                    <PauseCircle className="w-3 h-3" aria-hidden="true" />
                                    Paused tonight
                                  </span>
                                )}
                                {suggestion.postcode && (
                                  <span className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-mono text-[11px] font-medium text-on-surface-variant tabular-nums">
                                    {suggestion.postcode}
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                      </ul>
                    )}
                  </div>
                  {searchUnavailable && (
                    <p
                      role="status"
                      className="mt-1.5 px-1 font-body text-[12px] leading-[16px] text-on-surface-variant"
                    >
                      Address search is unavailable right now — you can still type your full address with postcode.
                    </p>
                  )}
                  {!searchUnavailable && noMatches && (
                    <p
                      role="status"
                      className="mt-1.5 px-1 font-body text-[12px] leading-[16px] text-on-surface-variant"
                    >
                      No matches yet — keep typing your street name and we&apos;ll suggest it.
                    </p>
                  )}
                  {gpsNotice && (
                    <div
                      role="status"
                      className="mt-1.5 rounded-[8px] bg-surface-container-low border border-outline-variant px-3 py-2 font-label text-[12px] font-semibold leading-[16px] text-on-surface-variant"
                    >
                      {gpsNotice}
                    </div>
                  )}
                  {outOfArea && (
                    <div
                      role="alert"
                      className="mt-1.5 rounded-[8px] bg-error-container text-on-error-container px-3 py-2 font-label text-[12px] font-semibold leading-[16px]"
                    >
                      {OUT_OF_AREA_MESSAGE}
                    </div>
                  )}
                </div>
              </section>

              {/* Manual Peer-to-Peer Payment Selector */}
              <section
                aria-label="Step 3: Pay and submit"
                className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant flex flex-col gap-2"
              >
                <StepHeader step={3} title="Payment & Confirm" done={step3Done} />

                <div
                  className="grid grid-cols-2 gap-2"
                  role="radiogroup"
                  aria-label="Select payment method"
                >
                  {PAYMENT_METHODS.map((method) => {
                    const active = selectedPayment === method.id;
                    const Icon = PAYMENT_ICON_MAP[method.id];
                    return (
                      <button
                        key={method.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedPayment(method.id)}
                        className={`rounded-xl bg-surface-container-lowest p-3 flex items-center gap-2.5 text-left transition-colors ${
                          active
                            ? 'border-2 border-primary'
                            : 'border border-outline-variant hover:bg-surface-container-low/60'
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 shrink-0 ${
                            active ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-label text-[13px] font-semibold text-on-surface leading-tight">
                            {method.name}
                          </p>
                          <p className="font-body text-[11px] text-on-surface-variant truncate">
                            {method.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Digital Transfer Instruction Box */}
                {transferSelected ? (
                  <div className="rounded-xl bg-surface-container-low border border-outline-variant flex flex-col overflow-hidden">
                    {(selectedPayment === 'revolut' || isPaypal) && (
                      <a
                        href={selectedPayment === 'revolut' ? revolutPayUrl : payPalMeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 px-3.5 py-3 bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-90 transition-opacity"
                      >
                        {selectedPayment === 'revolut'
                          ? 'Pay ' +
                            (payCurrency === 'GBP' ? '£' : '€') +
                            payAmount.toFixed(2) +
                            ' in Revolut'
                          : 'Pay €' + cartTotalEur.toFixed(2) + ' via PayPal'}
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    )}
                    <div className="divide-y divide-outline-variant">
                      <TransferRow
                        label="Amount"
                        value={amountValue}
                        copied={copiedKey === 'amount'}
                        onCopy={() => copyText('amount', amountCopyValue)}
                      />
                      <TransferRow
                        label={payeeLabel}
                        value={payeeValue}
                        copied={copiedKey === 'handle'}
                        onCopy={() => copyText('handle', payeeCopyValue)}
                      />
                      <TransferRow
                        label="Reference"
                        value={`#${nextOrderRef}`}
                        copied={copiedKey === 'ref'}
                        onCopy={() => copyText('ref', nextOrderRef)}
                      />
                    </div>
                    <p className="px-3.5 py-2.5 font-body text-[12px] leading-[16px] text-on-surface-variant">
                      {transferHelper}
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant">
                    <p className="font-body text-[12px] leading-[16px] text-on-surface-variant">
                      Pay in EUR or GBP cash directly to your courier upon delivery. Reference:{' '}
                      <span className="font-mono text-on-surface">#{nextOrderRef}</span>.
                    </p>
                  </div>
                )}

                {transferSelected && (
                  <label className="flex items-start gap-2.5 cursor-pointer select-none border-t border-outline-variant pt-3 mt-3">
                    <input
                      type="checkbox"
                      checked={paymentConfirmed}
                      onChange={(e) => setPaymentConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-primary shrink-0 cursor-pointer"
                    />
                    <span className="font-body text-[13px] leading-[18px] text-on-surface">
                      I've sent the transfer (€{cartTotalEur.toFixed(2)}) with ref{' '}
                      <span className="font-mono font-medium">#{nextOrderRef}</span>
                    </span>
                  </label>
                )}
              </section>
              </main>
            </div>

            {/* Pinned Checkout Action */}
            <footer className="shrink-0 z-20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-surface border-t border-outline-variant flex flex-col gap-2">
              {closedNotice && (
                <div
                  role="alert"
                  className="rounded-[8px] bg-error-container text-on-error-container px-3 py-2.5 flex items-center gap-2 font-label text-[12px] font-semibold"
                >
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sorry, tonight&apos;s batch just closed for new orders.</span>
                </div>
              )}
              {soldOutNotice && (
                <div
                  role="alert"
                  className="rounded-[8px] bg-error-container text-on-error-container px-3 py-2.5 flex items-center gap-2 font-label text-[12px] font-semibold"
                >
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sold out just now — removed from your order: {soldOutNotice}</span>
                </div>
              )}
              {pausedAlertMessage !== null && (
                <div
                  role="alert"
                  className="rounded-[8px] bg-error-container text-on-error-container px-3 py-2.5 flex items-center gap-2 font-label text-[12px] font-semibold"
                >
                  <button
                    type="button"
                    aria-label="Clear delivery address"
                    title="Clear the delivery address"
                    onClick={() => {
                      setSelectedSuggestion(null);
                      setGpsPin(null);
                      onChangeAddress('');
                    }}
                    className="shrink-0 rounded-full p-1 hover:bg-error/20 transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="min-w-0 flex-1">{pausedAlertMessage}</span>
                </div>
              )}
              {confirmDisabledReason !== null && (
                <p className="font-body text-[12px] leading-[16px] text-on-surface-variant px-1">
                  {confirmDisabledReason}
                </p>
              )}
              <button
                type="button"
                disabled={submitDisabled}
                onClick={handleConfirm}
                className={`w-full rounded-[10px] px-4 py-3 flex items-center justify-center gap-2 font-label text-[14px] font-semibold transition-all duration-150 ${
                  submitDisabled
                    ? 'bg-surface-container text-on-surface-variant cursor-not-allowed'
                    : 'bg-secondary text-on-secondary hover:opacity-90 active:scale-[0.99]'
                }`}
              >
                <Utensils className="w-4 h-4" aria-hidden="true" />
                <span>{submitLabel}</span>
              </button>
              <p className="font-body text-[12px] leading-[16px] text-on-surface-variant text-center px-1">
                Once submitted, we'll verify your payment, confirm it in the tracker, and start rolling.
              </p>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
