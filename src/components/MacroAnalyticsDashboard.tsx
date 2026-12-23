import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import EconomicCalendarPanel from './EconomicCalendarPanel';
import BondYieldCurve from './BondYieldCurve';
import CorrelationMatrix from './CorrelationMatrix';
import { GripVertical, GripHorizontal } from 'lucide-react';

export default function MacroAnalyticsDashboard() {
    return (
        <div className="h-full w-full bg-background overflow-hidden">
            <PanelGroup direction="horizontal">
                {/* Left Panel: Economic Calendar */}
                <Panel defaultSize={35} minSize={25}>
                    <div className="h-full border-r border-slate-800">
                        <EconomicCalendarPanel />
                    </div>
                </Panel>

                <PanelResizeHandle className="w-1 bg-slate-800 hover:bg-primary transition-colors flex items-center justify-center group focus:outline-none">
                    <GripVertical className="h-4 w-4 text-slate-600 group-hover:text-white" />
                </PanelResizeHandle>

                {/* Right Panel: Charts & Matrix */}
                <Panel minSize={40}>
                    <PanelGroup direction="vertical">
                        {/* Top: Bond Yields */}
                        <Panel defaultSize={50} minSize={30}>
                            <div className="h-full border-b border-slate-800">
                                <BondYieldCurve />
                            </div>
                        </Panel>

                        <PanelResizeHandle className="h-1 bg-slate-800 hover:bg-primary transition-colors flex items-center justify-center group focus:outline-none">
                            <GripHorizontal className="w-4 h-4 text-slate-600 group-hover:text-white" />
                        </PanelResizeHandle>

                        {/* Bottom: Correlations */}
                        <Panel minSize={30}>
                            <div className="h-full">
                                <CorrelationMatrix />
                            </div>
                        </Panel>
                    </PanelGroup>
                </Panel>
            </PanelGroup>
        </div>
    );
}
