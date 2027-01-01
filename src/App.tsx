import { useState, lazy, Suspense, useEffect } from 'react';
import { WorkspaceService } from './services/workspaceService';
import { DashboardLayout } from './components/DashboardLayout';
import { TopNav } from './components/TopNav';
import { ThemeProvider } from './context/ThemeContext';
import { MarketDataProvider, useMarketData } from './context/MarketDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Loader2 } from 'lucide-react';
import { CommandPalette, useCommandPalette } from './components/CommandPalette';
import { NotificationToast } from './components/NotificationToast';

// Lazy load views
const DeepResearchReport = lazy(() => import('./components/DeepResearchReport').then(m => ({ default: m.DeepResearchReport })));
const StockScreener = lazy(() => import('./components/StockScreener').then(m => ({ default: m.StockScreener })));
const InvestmentAdvisor = lazy(() => import('./components/InvestmentAdvisor').then(m => ({ default: m.InvestmentAdvisor })));
const PortfolioAnalyzer = lazy(() => import('./components/PortfolioAnalyzer').then(m => ({ default: m.PortfolioAnalyzer })));
const MainChartV2 = lazy(() => import('./components/MainChartV2').then(m => ({ default: m.MainChart })));
const RiskMetricsPanel = lazy(() => import('./components/RiskMetricsPanel').then(m => ({ default: m.RiskMetricsPanel })));
const MasterAnalysisPanel = lazy(() => import('./components/MasterAnalysisPanel').then(m => ({ default: m.MasterAnalysisPanel })));
const CryptoAnalysisPanel = lazy(() => import('./components/CryptoAnalysisPanel').then(m => ({ default: m.CryptoAnalysisPanel })));
const ToolsTab = lazy(() => import('./components/ToolsTab').then(m => ({ default: m.ToolsTab })));
const IntelligenceHub = lazy(() => import('./components/IntelligenceHub').then(m => ({ default: m.IntelligenceHub })));
const SectorStockAnalysis = lazy(() => import('./components/SectorStockAnalysis').then(m => ({ default: m.SectorStockAnalysis })));
const PortfolioUpload = lazy(() => import('./components/PortfolioUpload').then(m => ({ default: m.PortfolioUpload })));
const ZenModeLayout = lazy(() => import('./components/ZenModeLayout').then(m => ({ default: m.ZenModeLayout })));
const CapitalAllocator = lazy(() => import('./components/CapitalAllocator').then(m => ({ default: m.CapitalAllocator })));
const PeterLynchMode = lazy(() => import('./components/PeterLynchMode').then(m => ({ default: m.PeterLynchMode })));
const BigBullMode = lazy(() => import('./components/BigBullMode').then(m => ({ default: m.BigBullMode })));
const QuantMode = lazy(() => import('./components/QuantMode').then(m => ({ default: m.QuantMode })));
const SorosMode = lazy(() => import('./components/SorosMode').then(m => ({ default: m.SorosMode })));







// P1 Bloomberg-Grade Features
const AdvancedChartGrid = lazy(() => import('./components/AdvancedChartGrid'));
const MacroAnalyticsDashboard = lazy(() => import('./components/MacroAnalyticsDashboard'));
const RiskAnalyticsDashboard = lazy(() => import('./components/RiskAnalyticsDashboard'));
const PortfolioOptimizer = lazy(() => import('./components/PortfolioOptimizer'));
const OptionsChainPanel = lazy(() => import('./components/OptionsChainPanel'));
const MasterPredictionsTable = lazy(() => import('./components/MasterPredictionsTable'));
const SentimentDashboard = lazy(() => import('./components/SentimentDashboard'));
const DealsPanel = lazy(() => import('./components/DealsPanel').then(m => ({ default: m.DealsPanel })));
const IPODashboard = lazy(() => import('./components/IPODashboard').then(m => ({ default: m.IPODashboard })));
const FundManagerPanel = lazy(() => import('./components/FundManagerPanel').then(m => ({ default: m.FundManagerPanel })));
const RiskScanner = lazy(() => import('./components/RiskScanner').then(m => ({ default: m.RiskScanner })));
const DataSourcesPanel = lazy(() => import('./components/DataSourcesPanel').then(m => ({ default: m.DataSourcesPanel })));


function ViewSwitcher({ activeTab, setActiveTab }: { activeTab: string; setActiveTab: (tab: string) => void }) {
  const { getSelectedStock } = useMarketData();
  const stock = getSelectedStock();

  // Handler for navigating to research tab when stock is selected
  const handleStockSelect = (_symbol: string) => {
    setActiveTab('research');
  };

  switch (activeTab) {
    case 'dashboard':
      return <DashboardLayout />;
    case 'research':
      return <DeepResearchReport symbol={stock?.symbol || 'RELIANCE'} />;
    case 'screener':
      return (
        <div className="p-4 h-full overflow-hidden">
          <StockScreener onSelectStock={handleStockSelect} />
        </div>
      );
    case 'advisory':
      return (
        <div className="p-4 h-full overflow-hidden">
          <InvestmentAdvisor />
        </div>
      );
    case 'crypto':
      return (
        <div className="p-4 h-full overflow-hidden">
          <CryptoAnalysisPanel />
        </div>
      );
    case 'tools':
      return <ToolsTab />;
    case 'trading':
      return (
        <div className="p-4 h-full overflow-hidden flex flex-col gap-2">
          <div className="h-full bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
            <MainChartV2 />
          </div>
        </div>
      );
    case 'portfolio':
      return (
        <div className="p-4 h-full overflow-auto">
          <PortfolioAnalyzer />
        </div>
      );
    case 'risk-legacy': // Renamed to avoid conflict, effectively removing it from active use
      return (
        <div className="p-4 h-full overflow-auto">
          <RiskMetricsPanel />
        </div>
      );
    case 'master':
      return (
        <div className="p-4 h-full overflow-auto">
          <MasterAnalysisPanel stock={stock} />
        </div>
      );
    case 'intelligence':
      return (
        <div className="p-4 h-full overflow-hidden">
          <IntelligenceHub />
        </div>
      );
    case 'sectors':
      return (
        <div className="p-4 h-full overflow-hidden">
          <SectorStockAnalysis />
        </div>
      );
    case 'portfolio-import':
      return (
        <div className="p-4 h-full overflow-hidden">
          <PortfolioUpload />
        </div>
      );
    // P1 Bloomberg-Grade Features
    case 'charts':
      return <AdvancedChartGrid />;
    case 'calendar':
      return (
        <div className="h-full overflow-hidden">
          <MacroAnalyticsDashboard />
        </div>
      );
    case 'optimizer':
      return <PortfolioOptimizer />;
    case 'options':
      return (
        <div className="h-full overflow-hidden">
          <OptionsChainPanel />
        </div>
      );
    case 'risk-analytics':
      return <RiskAnalyticsDashboard />;
    case 'predictions':
      return <MasterPredictionsTable />;
    case 'sentiment':
      return <SentimentDashboard />;
    case 'deals':
      return (
        <div className="h-full overflow-hidden">
          <DealsPanel />
        </div>
      );
    case 'ipo':
      return (
        <div className="h-full overflow-hidden">
          <IPODashboard />
        </div>
      );
    case 'fund-manager':
      return (
        <div className="h-full overflow-hidden">
          <FundManagerPanel />
        </div>
      );
    case 'risk':
      return (
        <div className="h-full overflow-hidden">
          <RiskScanner />
        </div>
      );
    case 'data-sources':
      return <DataSourcesPanel />;
    case 'zen':
      return <ZenModeLayout />;
    case 'allocator':
      return <CapitalAllocator />;
    case 'lynch':
      return <PeterLynchMode />;
    case 'bull':
      return <BigBullMode />;
    case 'quant':
      return <QuantMode />;
    case 'soros':
      return <SorosMode />;




    default:
      return <DashboardLayout />;
  }
}

function AppContent() {
  const [activeTab, setActiveTab] = useState(WorkspaceService.getActiveWorkspace().activeTab);
  const commandPalette = useCommandPalette();
  const { selectStock } = useMarketData();

  // Persist tab change to active workspace
  useEffect(() => {
    WorkspaceService.updateActiveWorkspace({ activeTab });
  }, [activeTab]);

  // Global navigation listener for Sidebar/CommandPalette/Tables
  useEffect(() => {
    const handleNav = (e: any) => {
      if (e.detail) setActiveTab(e.detail);
    };
    const handleStockNav = (e: any) => {
      if (e.detail) {
        const sym = typeof e.detail === 'string' ? e.detail : e.detail.symbol;
        if (sym) selectStock(sym);
        setActiveTab('research');
      }
    };
    window.addEventListener('navigate-tab', handleNav);
    window.addEventListener('navigate-to-stock', handleStockNav);
    return () => {
      window.removeEventListener('navigate-tab', handleNav);
      window.removeEventListener('navigate-to-stock', handleStockNav);
    };
  }, [selectStock]);


  // Handle stock selection from command palette
  const handleSelectStock = (symbol: string) => {
    if (symbol) {
      selectStock(symbol);
    }
  };

  return (
    <div className="h-screen w-screen bg-background text-text flex flex-col transition-colors duration-300 overflow-hidden">
      <TopNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenCommandPalette={commandPalette.open}
      />
      <div className="flex-1 overflow-hidden">
        <Suspense fallback={
          <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <span className="text-xs text-muted font-bold uppercase tracking-widest">Loading Analytics...</span>
            </div>
          </div>
        }>
          <ViewSwitcher activeTab={activeTab} setActiveTab={setActiveTab} />
        </Suspense>
      </div>

      {/* Bloomberg-Style Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={commandPalette.isOpen}
        onClose={commandPalette.close}
        onNavigate={setActiveTab}
        onSelectStock={handleSelectStock}
      />
      {/* Notification System */}
      <NotificationToast />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary componentName="Application Root">
      <ThemeProvider>
        <MarketDataProvider>
          <AppContent />
        </MarketDataProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
