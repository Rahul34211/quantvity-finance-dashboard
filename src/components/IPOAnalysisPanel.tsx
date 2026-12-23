import { getIPOs } from '../services/apiService';

// ... imports

export function IPOAnalysisPanel() {
    const [ipos, setIpos] = useState<IPO[]>([]);
    const [loading, setLoading] = useState(true);
    const { theme } = useTheme();

    useEffect(() => {
        const fetchIPOsData = async () => {
            try {
                const data = await getIPOs();
                setIpos(data as IPO[]);
            } catch (error) {
                console.error("Failed to fetch IPOs", error);
            } finally {
                setLoading(false);
            }
        };

        fetchIPOsData();
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'OPEN': return 'text-success bg-success/10 border-success/20';
            case 'UPCOMING': return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
            case 'CLOSED': return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
            default: return 'text-muted';
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-muted">Loading IPO Data...</div>;
    }

    return (
        <div className="h-full flex flex-col p-4 space-y-4 animate-in fade-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <Rocket className="text-orange-500" />
                        IPO Analysis & GMP Scanner
                    </h1>
                    <p className="text-muted text-sm mt-1">
                        Live Grey Market Premium (GMP) tracking and Listing Gain estimates
                    </p>
                </div>
                <div className="px-4 py-2 bg-surface/50 rounded-lg border border-slate-700/50 text-xs text-muted flex items-center gap-2">
                    <Info size={14} />
                    <span>Verdicts based on GMP & Subscription levels</span>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 overflow-y-auto pr-2 custom-scrollbar">
                {ipos.map((ipo) => (
                    <div
                        key={ipo.symbol}
                        className="bg-surface/40 border border-slate-700/40 rounded-xl p-4 hover:bg-surface/60 transition-colors"
                    >
                        <div className="flex flex-col md:flex-row gap-6">
                            {/* Header Section */}
                            <div className="flex-1">
                                <div className="flex items-start justify-between mb-2">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <h3 className="text-lg font-bold">{ipo.name}</h3>
                                            <span className={clsx("text-xs px-2 py-0.5 rounded border", getStatusColor(ipo.status))}>
                                                {ipo.status}
                                            </span>
                                        </div>
                                        <div className="text-sm text-muted flex items-center gap-4">
                                            <span className="flex items-center gap-1">
                                                <Calendar size={12} />
                                                {ipo.openDate} - {ipo.closeDate}
                                            </span>
                                            <span>Issue Size: {ipo.issueSize}</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-xs text-muted">Price Band</div>
                                        <div className="font-mono font-bold">₹{ipo.priceBand}</div>
                                        <div className="text-xs text-muted mt-1">Lot: {ipo.lotSize} Shares</div>
                                    </div>
                                </div>

                                {/* Subscription Stats */}
                                {ipo.subscription && (
                                    <div className="grid grid-cols-4 gap-2 mt-4 bg-black/20 p-2 rounded-lg text-xs">
                                        <div>
                                            <span className="text-muted block mb-0.5">QIB</span>
                                            <span className="font-mono text-blue-400">{ipo.subscription.qib}</span>
                                        </div>
                                        <div>
                                            <span className="text-muted block mb-0.5">NII</span>
                                            <span className="font-mono text-purple-400">{ipo.subscription.nii}</span>
                                        </div>
                                        <div>
                                            <span className="text-muted block mb-0.5">Retail</span>
                                            <span className="font-mono text-green-400">{ipo.subscription.retail}</span>
                                        </div>
                                        <div className="border-l border-slate-700 pl-2">
                                            <span className="text-muted block mb-0.5">Total</span>
                                            <span className="font-mono font-bold text-white">{ipo.subscription.total}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Analysis Section */}
                            <div className="w-full md:w-[280px] bg-black/20 rounded-lg p-3 border border-slate-700/30 flex flex-col justify-between">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="text-xs text-muted">Expected Listing</div>
                                        <div className={clsx(
                                            "text-sm font-bold flex items-center gap-1",
                                            parseFloat(ipo.listingGainPercent) > 0 ? "text-success" : "text-danger"
                                        )}>
                                            <TrendingUp size={14} />
                                            {ipo.listingGainPercent}%
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-baseline mb-3">
                                        <div className="text-2xl font-bold font-mono">₹{ipo.estListingPrice}</div>
                                        <div className="text-xs text-muted">GMP: <span className="text-success font-bold">+₹{ipo.gmp}</span></div>
                                    </div>
                                </div>

                                <div className={clsx(
                                    "p-2 rounded text-center font-bold text-sm border flex items-center justify-center gap-2",
                                    ipo.verdict === 'STRONG BUY' || ipo.verdict === 'BUY' ? "bg-success/20 text-success border-success/30" :
                                        ipo.verdict === 'AVOID' ? "bg-danger/20 text-danger border-danger/30" :
                                            "bg-slate-500/20 text-slate-300 border-slate-500/30"
                                )}>
                                    {ipo.verdict === 'STRONG BUY' && <Rocket size={16} />}
                                    {ipo.verdict === 'BUY' && <CheckCircle size={16} />}
                                    {ipo.verdict === 'AVOID' && <XCircle size={16} />}
                                    {ipo.verdict === 'NEUTRAL' && <AlertTriangle size={16} />}
                                    {ipo.verdict}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
