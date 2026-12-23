
import { BacktestingModule } from './BacktestingModule';
import { PriceAlerts } from './PriceAlerts';
import { ExportPanel } from './ExportPanel';
import { EarningsCalendar } from './EarningsCalendar';

export function ToolsTab() {
    return (
        <div className="h-full p-4 grid grid-cols-12 gap-4 overflow-hidden">
            {/* Left Column: Utilities */}
            <div className="col-span-3 flex flex-col gap-4">
                <div className="flex-1 overflow-hidden">
                    <PriceAlerts />
                </div>
                <div className="flex-1 overflow-hidden">
                    <ExportPanel />
                </div>
            </div>

            {/* Center Column: Backtesting Engine (The Star) */}
            <div className="col-span-6 overflow-hidden">
                <BacktestingModule />
            </div>

            {/* Right Column: Earnings & Analysis */}
            <div className="col-span-3 overflow-hidden">
                <EarningsCalendar />
            </div>
        </div>
    );
}
