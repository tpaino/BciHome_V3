import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ViewportProvider } from './context/ViewportContext';
import { MobileShell } from './components/layout/MobileShell';
import { WelcomeAndConnectScreen } from './components/onboarding/WelcomeAndConnectScreen';
import { MonthlySavingsSetupScreen } from './components/onboarding/MonthlySavingsSetupScreen';
import { HomeOverviewTab } from './components/home/HomeOverviewTab';
import { MyHomeTab } from './components/archetype/MyHomeTab';
import { RoadHomeTab } from './components/savings/RoadHomeTab';
import { HomeMarketTab } from './components/homemarket/HomeMarketTab';
import { DesignSystemPage } from './components/dev/DesignSystemPage';

function isDesignSystemQueryActive(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).get('design-system') === 'true'
  );
}

const AppRouter: React.FC = () => {
  const { isBciConnected, hasConfiguredMonthlySavings, activeTab } = useApp();

  const screenKey = !isBciConnected
    ? 'welcome'
    : !hasConfiguredMonthlySavings
    ? 'monthly-savings-setup'
    : `tab-${activeTab}`;

  const renderScreen = () => {
    if (!isBciConnected) {
      return <WelcomeAndConnectScreen />;
    }

    if (!hasConfiguredMonthlySavings) {
      return <MonthlySavingsSetupScreen />;
    }

    switch (activeTab) {
      case 'mi-casa':
        return <MyHomeTab />;
      case 'ahorro':
        return <RoadHomeTab />;
      case 'homemarket':
        return <HomeMarketTab />;
      case 'inicio':
        return <HomeOverviewTab />;
      default:
        return <MyHomeTab />;
    }
  };

  return (
    <div key={screenKey} className="h-full w-full bci-screen-enter">
      {renderScreen()}
    </div>
  );
};

export function App() {
  const [showDesignSystem, setShowDesignSystem] = useState<boolean>(
    isDesignSystemQueryActive
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setShowDesignSystem(isDesignSystemQueryActive());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleBackToApp = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('design-system');
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.pushState({}, '', nextUrl || '/');
    }
    setShowDesignSystem(false);
  };

  if (showDesignSystem) {
    return <DesignSystemPage onBackToApp={handleBackToApp} />;
  }

  return (
    <AppProvider>
      <ViewportProvider>
        <MobileShell>
          <AppRouter />
        </MobileShell>
      </ViewportProvider>
    </AppProvider>
  );
}

export default App;

