import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AboutPage } from './components/AboutPage';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { DeliveryZoneMapCard } from './components/DeliveryZoneMapCard';
import { ActiveView, Header } from './components/Header';
import { EventsPage } from './components/EventsPage';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { OrderTrackerDrawer } from './components/OrderTrackerDrawer';
import { PinGate } from './components/PinGate';
import { useStoreState } from './store/useStoreState';

function clearHash() {
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

const ABOUT_PATHS = ['/about', '/behind-the-roll'];
const EVENTS_PATHS = ['/events'];

const STOREFRONT_TITLE = 'Secret Sushi Kitchen — Artisan Sushi Delivery in La Línea, Gibraltar & Sotogrande';
const EVENTS_TITLE = 'Private Sushi Chef & Events | Secret Sushi Kitchen';
const ABOUT_TITLE = 'Behind the Roll — Our Story & Ingredients | Secret Sushi Kitchen';

export function App() {
  const [isKitchen, setIsKitchen] = useState(() => window.location.hash === '#kitchen');
  const [isAbout, setIsAbout] = useState(() => ABOUT_PATHS.includes(window.location.pathname));
  const [isEvents, setIsEvents] = useState(() => EVENTS_PATHS.includes(window.location.pathname));
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);

  useEffect(() => {
    document.title = isEvents ? EVENTS_TITLE : isAbout ? ABOUT_TITLE : STOREFRONT_TITLE;
  }, [isAbout, isEvents]);

  useEffect(() => {
    const scrollToMenu = () => {
      if (window.location.hash !== '#menu') return;
      let attempts = 0;
      const tryScroll = () => {
        const menu = document.getElementById('menu');
        if (menu) {
          // Re-scroll on each pass to compensate for late-loading menu data
          // that shifts the section's position after the first scroll.
          menu.scrollIntoView({ behavior: attempts === 0 ? 'smooth' : 'auto' });
        }
        if (attempts++ < 12) {
          window.setTimeout(tryScroll, 100);
        }
      };
      tryScroll();
    };
    const handleHashChange = () => {
      setIsKitchen(window.location.hash === '#kitchen');
      scrollToMenu();
    };
    const handlePopState = () => {
      setIsAbout(ABOUT_PATHS.includes(window.location.pathname));
      setIsEvents(EVENTS_PATHS.includes(window.location.pathname));
    };
    scrollToMenu();
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const activeView: ActiveView = isKitchen ? 'admin' : 'storefront';

  const exitKitchen = () => {
    setIsKitchen(false);
    clearHash();
  };

  // From /events or /behind-the-roll there is no menu section to scroll to,
  // so a full navigation to the storefront with the #menu hash is needed;
  // App's hash-change handling scrolls to the menu after the load. On the
  // storefront the drawer simply closes and scrolls, like the header links.
  const browseMenuFromCart = () => {
    setCartDrawerOpen(false);
    if (isAbout || isEvents) {
      window.location.href = '/#menu';
      return;
    }
    // Wait for the drawer's body scroll lock to release before scrolling:
    // scrollIntoView is a no-op while the body is pinned by useBodyScrollLock.
    window.setTimeout(() => {
      document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
    }, 0);
  };

  const {
    settings,
    settingsLoaded,
    orders,
    cart,
    menuItems,
    upsertMenuItem,
    deleteMenuItem,
    moveMenuItem,
    address,
    detectedZone,
    activeZoneMinEur,
    cartCount,
    cartTotalEur,
    nextOrderRef,
    zoneSource,
    adminUnlocked,
    verifiedPin,
    unlockAdmin,
    soundEnabled,
    toggleSound,
    newOrderAlertCount,
    newOrderAlertSummaries,
    dismissNewOrderAlert,
    updateSettings,
    toggleStoreOpen,
    updateAddress,
    selectZoneStreet,
    addToCart,
    adjustCartQty,
    submitOrder,
    setOrderStatus,
    markOrderPaid,
    trackedOrderStatus,
    trackedOrderSnapshot,
    refreshTrackedOrder,
    clearTrackedOrder,
    eventInquiries,
    submitEventInquiry,
    setEventInquiryStatus,
  } = useStoreState();

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <Header
        activeView={activeView}
        isAbout={isAbout}
        isEvents={isEvents}
        onChangeView={(view) => {
          if (view === 'storefront') exitKitchen();
        }}
        cartCount={cartCount}
        onOpenCart={() => setCartDrawerOpen(true)}
        trackedOrderStatus={trackedOrderStatus}
        onOpenTracker={() => setTrackerOpen(true)}
      />

      {isKitchen ? (
        adminUnlocked ? (
          <main className="flex-1">
            <AdminPanel
              settings={settings}
              settingsLoaded={settingsLoaded}
              orders={orders}
              eventInquiries={eventInquiries}
              onSetEventInquiryStatus={setEventInquiryStatus}
              onToggleStoreOpen={toggleStoreOpen}
              onUpdateSettings={updateSettings}
              onSetOrderStatus={setOrderStatus}
              onMarkOrderPaid={markOrderPaid}
              onExitKitchen={exitKitchen}
              verifiedPin={verifiedPin}
              soundEnabled={soundEnabled}
              onToggleSound={toggleSound}
              newOrderAlertCount={newOrderAlertCount}
              newOrderAlertSummaries={newOrderAlertSummaries}
              onDismissNewOrderAlert={dismissNewOrderAlert}
              menuItems={menuItems}
              onUpsertMenuItem={upsertMenuItem}
              onDeleteMenuItem={deleteMenuItem}
              onMoveMenuItem={moveMenuItem}
            />
          </main>
        ) : (
          <PinGate onBack={exitKitchen} onSubmitPin={unlockAdmin} />
        )
      ) : isAbout ? (
        <div className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 flex flex-col">
          <AboutPage />
        </div>
      ) : isEvents ? (
        <div className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 flex flex-col">
          <EventsPage onSubmitInquiry={submitEventInquiry} />
        </div>
      ) : (
        <>
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-5 md:py-6 flex flex-col gap-8">
            <HeroSection isOpen={settings.isOpen} statusLoaded={settingsLoaded} />

            <DeliveryZoneMapCard
              zoneSource={zoneSource}
              onSelectZone={selectZoneStreet}
              detectedZone={detectedZone}
              zone1MinEur={settings.zone1MinEur}
              zone2MinEur={settings.zone2MinEur}
              pausedTowns={settings.pausedTowns}
            />

            <MenuSection
              isOpen={settings.isOpen}
              menuItems={menuItems}
              cart={cart}
              onAddToCart={addToCart}
              onAdjustQty={adjustCartQty}
            />

            {/* Mobile navigation shortcut to Private Events */}
            <a
              href="/events"
              className="md:hidden rounded-2xl bg-primary-container text-on-primary-container border border-primary/40 p-5 flex items-center justify-between gap-3"
            >
              <span className="flex flex-col gap-1">
                <span className="font-headline text-[17px] leading-snug">
                  Host a Private Sushi Night
                </span>
                <span className="font-body text-[13px] leading-[20px] text-on-primary-container/85">
                  Omakase, catering &amp; workshops at your table
                </span>
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
            </a>
          </main>

          {/* Mobile Sticky Cart Bar */}
          <div className="md:hidden sticky bottom-0 z-20 px-4 py-2.5 bg-surface border-t border-outline-variant">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="w-full rounded-[10px] bg-secondary text-on-secondary px-4 py-2.5 flex items-center justify-between font-label text-[14px] font-semibold hover:opacity-90 transition-opacity"
            >
              <span>View Cart &amp; Checkout ({cartCount})</span>
              <span className="font-mono text-[14px] font-medium tabular-nums">
                €{cartTotalEur.toFixed(2)}
              </span>
            </button>
          </div>
        </>
      )}

      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        onBrowseMenu={browseMenuFromCart}
        isOpen={settings.isOpen}
        menuItems={menuItems}
        cart={cart}
        cartCount={cartCount}
        cartTotalEur={cartTotalEur}
        address={address}
        onChangeAddress={updateAddress}
        detectedZone={detectedZone}
        activeZoneMinEur={activeZoneMinEur}
        zone1MinEur={settings.zone1MinEur}
        pausedTowns={settings.pausedTowns}
        nextOrderRef={nextOrderRef}
        onAdjustQty={adjustCartQty}
        onSubmitOrder={submitOrder}
      />

      <OrderTrackerDrawer
        open={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        tracked={trackedOrderStatus}
        snapshot={trackedOrderSnapshot}
        onRefresh={() => void refreshTrackedOrder()}
        onClear={clearTrackedOrder}
        onTrackOrder={(orderId) => refreshTrackedOrder(orderId)}
      />
    </div>
  );
}

export default App;
