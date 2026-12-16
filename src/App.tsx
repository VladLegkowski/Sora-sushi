import { useEffect, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { DeliveryZoneMapCard } from './components/DeliveryZoneMapCard';
import { ActiveView, Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { OrderTrackerBanner } from './components/OrderTrackerBanner';
import { PinGate } from './components/PinGate';
import { useStoreState } from './store/useStoreState';

function clearHash() {
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

const ABOUT_PATHS = ['/about', '/behind-the-roll'];

export function App() {
  const [isKitchen, setIsKitchen] = useState(() => window.location.hash === '#kitchen');
  const [isAbout, setIsAbout] = useState(() => ABOUT_PATHS.includes(window.location.pathname));
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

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

  const {
    settings,
    orders,
    cart,
    menuItems,
    upsertMenuItem,
    deleteMenuItem,
    moveMenuItem,
    address,
    detectedZone,
    zone2MinEur,
    activeZoneMinEur,
    cartCount,
    cartTotalEur,
    cartTotalGbp,
    nextOrderRef,
    zoneSource,
    adminUnlocked,
    unlockAdmin,
    soundEnabled,
    toggleSound,
    newOrderAlertCount,
    newOrderAlertSummary,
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
    refreshTrackedOrder,
    clearTrackedOrder,
  } = useStoreState();

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <Header
        activeView={activeView}
        isAbout={isAbout}
        onChangeView={(view) => {
          if (view === 'storefront') exitKitchen();
        }}
        isOpen={settings.isOpen}
        cartCount={cartCount}
        onOpenCart={() => setCartDrawerOpen(true)}
      />

      {isKitchen ? (
        adminUnlocked ? (
          <main className="flex-1">
            <AdminPanel
              settings={settings}
              orders={orders}
              onToggleStoreOpen={toggleStoreOpen}
              onUpdateSettings={updateSettings}
              onSetOrderStatus={setOrderStatus}
              onMarkOrderPaid={markOrderPaid}
              onExitKitchen={exitKitchen}
              soundEnabled={soundEnabled}
              onToggleSound={toggleSound}
              newOrderAlertCount={newOrderAlertCount}
              newOrderAlertSummary={newOrderAlertSummary}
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
      ) : (
        <>
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-5 md:py-6 flex flex-col gap-8">
            {trackedOrderStatus && (
              <OrderTrackerBanner
                tracked={trackedOrderStatus}
                onRefresh={() => void refreshTrackedOrder()}
                onClear={clearTrackedOrder}
                onTrackOrder={(orderId) => void refreshTrackedOrder(orderId)}
              />
            )}

            <section
              id="zones"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            >
              <HeroSection isOpen={settings.isOpen} />
              <DeliveryZoneMapCard
                zoneSource={zoneSource}
                onSelectZone={selectZoneStreet}
                detectedZone={detectedZone}
                zone1MinEur={settings.zone1MinEur}
                zone2MinGbp={settings.zone2MinGbp}
                zone2MinEur={zone2MinEur}
                pausedTowns={settings.pausedTowns}
              />
            </section>

            <MenuSection
              isOpen={settings.isOpen}
              menuItems={menuItems}
              cart={cart}
              onAddToCart={addToCart}
            />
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
        isOpen={settings.isOpen}
        menuItems={menuItems}
        cart={cart}
        cartCount={cartCount}
        cartTotalEur={cartTotalEur}
        cartTotalGbp={cartTotalGbp}
        address={address}
        onChangeAddress={updateAddress}
        detectedZone={detectedZone}
        activeZoneMinEur={activeZoneMinEur}
        zone1MinEur={settings.zone1MinEur}
        zone2MinGbp={settings.zone2MinGbp}
        pausedTowns={settings.pausedTowns}
        nextOrderRef={nextOrderRef}
        onAdjustQty={adjustCartQty}
        onSubmitOrder={submitOrder}
      />
    </div>
  );
}

export default App;
