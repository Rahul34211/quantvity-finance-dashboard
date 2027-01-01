export function IPOAnalysisPanel() {
    return (
        <div className="h-full flex flex-col items-center justify-center gap-3 p-8 text-center">
            <h2 className="text-lg font-semibold text-slate-200">IPO data is unavailable</h2>
            <p className="max-w-lg text-sm text-slate-400">
                IPO and grey-market-premium analysis is disabled until an official, licensed and current data source is connected. Quantvity will not display sample IPO listings or estimated listing gains as live market data.
            </p>
        </div>
    );
}
