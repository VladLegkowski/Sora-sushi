import { useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { DeliveryZoneMapCard } from './components/DeliveryZoneMapCard';
import { ActiveView, Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { useStoreState } from './store/useStoreState';

export function App() {
  const [activeView, setActiveView] = useState<ActiveView>('storefront');
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  const {
    settings,
    orders,
    cart,
    address,
    detectedZone,
    zone2MinEur,
    activeZoneMinEur,
    cartCount,
    cartTotalEur,
    cartTotalGbp,
    nextOrderRef,
    updateSettings,
    toggleStoreOpen,
    updateAddress,
    addToCart,
    adjustCartQty,
    submitOrder,
    verifyOrder,
  } = useStoreState();

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        isOpen={settings.isOpen}
        onToggleStoreOpen={toggleStoreOpen}
        cartCount={cartCount}
        onOpenCart={() => setCartDrawerOpen(true)}
        pendingOrdersCount={pendingOrdersCount}
      />

      {activeView === 'storefront' ? (
        <>
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-5 md:py-6 flex flex-col gap-8">
            <section
              id="zones"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            >
              <HeroSection isOpen={settings.isOpen} />
              <DeliveryZoneMapCard
                address={address}
                onChangeAddress={updateAddress}
                detectedZone={detectedZone}
                zone1MinEur={settings.zone1MinEur}
                zone2MinGbp={settings.zone2MinGbp}
                zone2MinEur={zone2MinEur}
              />
            </section>

            <MenuSection
              isOpen={settings.isOpen}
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
      ) : (
        <main className="flex-1">
          <AdminPanel
            settings={settings}
            orders={orders}
            onToggleStoreOpen={toggleStoreOpen}
            onUpdateSettings={updateSettings}
            onVerifyOrder={verifyOrder}
          />
        </main>
      )}

      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        isOpen={settings.isOpen}
        cart={cart}
        cartCount={cartCount}
        cartTotalEur={cartTotalEur}
        cartTotalGbp={cartTotalGbp}
        address={address}
        detectedZone={detectedZone}
        activeZoneMinEur={activeZoneMinEur}
        zone1MinEur={settings.zone1MinEur}
        zone2MinGbp={settings.zone2MinGbp}
        nextOrderRef={nextOrderRef}
        onAdjustQty={adjustCartQty}
        onSubmitOrder={submitOrder}
        onGoToAdmin={() => setActiveView('admin')}
      />
    </div>
  );
}

export default App;
