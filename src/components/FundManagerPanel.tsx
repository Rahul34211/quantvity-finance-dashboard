import { AlertTriangle, Briefcase } from 'lucide-react';

export function FundManagerPanel() {
    return (
        <div className="h-full flex items-center justify-center p-6 bg-slate-950/50">
            <div className="max-w-2xl w-full rounded-2xl border border-slate-700 bg-slate-900/60 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                        <Briefcase className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-white">Fund Manager Holdings</h2>
                        <p className="text-xs text-slate-500">Institutional portfolio disclosures</p>
                    </div>
                </div>
                <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-amber-300" />
                    <div className="text-xs leading-relaxed text-amber-200">
                        Current, source-verified portfolio holdings and assets under management are not connected. Previously displayed investor and fund holdings were hard-coded examples and have been removed. This panel will remain unavailable until official dated disclosures are integrated.
                    </div>
                </div>
                <p className="mt-4 text-[10px] text-slate-500">
                    For institutional research, holdings need a reporting date, filing or factsheet source, security identifier, position size and any relevant reporting delay.
                </p>
            </div>
        </div>
    );
}
