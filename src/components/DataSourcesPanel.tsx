import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
    Activity, AlertTriangle, CheckCircle2, Database,
    FileSpreadsheet, RefreshCw, ShieldCheck, Upload, XCircle
} from 'lucide-react';
import {
    getIntegrationStatus, getNseResearchHistory, getNseResearchQuote, getNseResearchTools
} from '../services/apiService';

interface ScreenerPreviewRow {
    symbol: string;
    exchange: string;
    name: string;
    price: number | null;
    pe: number | null;
    roe: number | null;
    roce: number | null;
    debtToEquity: number | null;
    marketCap: number | null;
}

function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"') {
            if (quoted && text[i + 1] === '"') {
                cell += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (char === ',' && !quoted) {
            row.push(cell.trim());
            cell = '';
        } else if ((char === '\n' || char === '\r') && !quoted) {
            if (char === '\r' && text[i + 1] === '\n') i++;
            row.push(cell.trim());
            if (row.some(value => value !== '')) rows.push(row);
            row = [];
            cell = '';
        } else {
            cell += char;
        }
    }

    row.push(cell.trim());
    if (row.some(value => value !== '')) rows.push(row);
    return rows;
}

function normaliseHeader(header: string): string {
    return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseMetric(value?: string): number | null {
    if (!value) return null;
    const cleaned = value.replace(/[₹,%\s]/g, '').replace(/,/g, '').trim();
    if (!cleaned || cleaned === '-' || cleaned.toLowerCase() === 'na' || cleaned.toLowerCase() === 'n/a') return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
}

function findColumn(headers: string[], aliases: string[]): number {
    const normalized = headers.map(normaliseHeader);
    for (const alias of aliases) {
        const target = normaliseHeader(alias);
        const exact = normalized.indexOf(target);
        if (exact >= 0) return exact;
    }
    for (const alias of aliases) {
        const target = normaliseHeader(alias);
        const partial = normalized.findIndex(header => header.includes(target));
        if (partial >= 0) return partial;
    }
    return -1;
}

function mapScreenerCsv(text: string): ScreenerPreviewRow[] {
    const rows = parseCsv(text);
    if (rows.length < 2) throw new Error('The CSV has no data rows.');

    const headers = rows[0];
    const columns = {
        nse: findColumn(headers, ['NSE Code', 'NSE Symbol', 'NSE']),
        bse: findColumn(headers, ['BSE Code', 'BSE Symbol', 'BSE']),
        name: findColumn(headers, ['Name', 'Company Name', 'Company']),
        price: findColumn(headers, ['CMP Rs.', 'Current Price', 'Price', 'LTP']),
        pe: findColumn(headers, ['Stock P/E', 'P/E', 'PE Ratio']),
        roe: findColumn(headers, ['ROE', 'Return on Equity']),
        roce: findColumn(headers, ['ROCE', 'Return on Capital Employed']),
        debt: findColumn(headers, ['Debt to equity', 'Debt/Equity', 'D/E']),
        marketCap: findColumn(headers, ['Market Cap Rs.Cr.', 'Market Cap', 'Market Capitalization'])
    };

    const mapped = rows.slice(1, 5001).map(row => {
        const get = (index: number) => index >= 0 ? (row[index] || '').trim() : '';
        const nse = get(columns.nse);
        const bse = get(columns.bse);
        const symbol = nse || bse;
        return {
            symbol,
            exchange: nse ? 'NSE' : bse ? 'BSE' : 'N/A',
            name: get(columns.name) || symbol,
            price: parseMetric(get(columns.price)),
            pe: parseMetric(get(columns.pe)),
            roe: parseMetric(get(columns.roe)),
            roce: parseMetric(get(columns.roce)),
            debtToEquity: parseMetric(get(columns.debt)),
            marketCap: parseMetric(get(columns.marketCap))
        };
    }).filter(row => row.symbol || row.name);

    if (!mapped.length) {
        throw new Error('No company rows could be mapped. Include a Name, NSE Code or BSE Code column in the export.');
    }
    return mapped;
}

function formatNumber(value: number | null, digits = 2): string {
    return value === null ? 'N/A' : value.toLocaleString('en-IN', { maximumFractionDigits: digits });
}

export function DataSourcesPanel() {
    const [status, setStatus] = useState<any>(null);
    const [statusLoading, setStatusLoading] = useState(true);
    const [nseLoading, setNseLoading] = useState(false);
    const [nseTools, setNseTools] = useState<any[]>([]);
    const [symbol, setSymbol] = useState('RELIANCE');
    const [nseResult, setNseResult] = useState<any>(null);
    const [nseError, setNseError] = useState('');
    const [csvRows, setCsvRows] = useState<ScreenerPreviewRow[]>([]);
    const [csvName, setCsvName] = useState('');
    const [csvError, setCsvError] = useState('');
    const [csvLoading, setCsvLoading] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);

    const refreshStatus = async () => {
        setStatusLoading(true);
        try {
            setStatus(await getIntegrationStatus());
        } catch (error: any) {
            setStatus(null);
            setNseError(error?.message || 'Could not read integration status.');
        } finally {
            setStatusLoading(false);
        }
    };

    useEffect(() => { refreshStatus(); }, []);

    const nseEnabled = Boolean(status?.nse?.enabled);
    const nseToolCount = useMemo(() => nseTools.reduce((sum, server) => sum + (server.tools?.length || 0), 0), [nseTools]);

    const loadNseTools = async () => {
        setNseLoading(true);
        setNseError('');
        setNseResult(null);
        try {
            const result: any = await getNseResearchTools();
            const servers = result?.servers || {};
            setNseTools([
                { id: 'bhavcopy', label: 'NSE Bhavcopy (EOD)', ...servers.bhavcopy },
                { id: 'live', label: 'NSE CM Market (delayed)', ...servers.live }
            ]);
        } catch (error: any) {
            setNseError(error?.message || 'NSE MCP connection failed.');
            setNseTools([]);
        } finally {
            setNseLoading(false);
        }
    };

    const loadNseQuote = async () => {
        setNseLoading(true);
        setNseError('');
        setNseResult(null);
        try {
            setNseResult(await getNseResearchQuote(symbol.trim().toUpperCase()));
        } catch (error: any) {
            setNseError(error?.message || 'NSE quote lookup failed.');
        } finally {
            setNseLoading(false);
        }
    };

    const loadNseHistory = async () => {
        setNseLoading(true);
        setNseError('');
        setNseResult(null);
        try {
            setNseResult(await getNseResearchHistory(symbol.trim().toUpperCase(), 3));
        } catch (error: any) {
            setNseError(error?.message || 'NSE history lookup failed.');
        } finally {
            setNseLoading(false);
        }
    };

    const handleCsv = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        setCsvError('');
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.csv')) {
            setCsvError('Please choose a CSV exported from Screener.in.');
            event.target.value = '';
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setCsvError('Please keep the CSV below 5 MB.');
            event.target.value = '';
            return;
        }

        setCsvLoading(true);
        try {
            const text = await file.text();
            const rows = mapScreenerCsv(text);
            setCsvRows(rows);
            setCsvName(file.name);
        } catch (error: any) {
            setCsvRows([]);
            setCsvName('');
            setCsvError(error?.message || 'Could not parse this CSV.');
        } finally {
            setCsvLoading(false);
            event.target.value = '';
        }
    };

    return (
        <div className="h-full overflow-y-auto bg-[#090d16] text-white p-4 md:p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <Database className="w-5 h-5 text-primary" />
                        <h1 className="text-lg font-bold">Market Data Connections</h1>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                        Exchange feeds, research connectors and company fundamentals. Each source has a separate permission and freshness boundary.
                    </p>
                </div>
                <button onClick={refreshStatus} disabled={statusLoading}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50">
                    <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-sm">NSE Official MCP</h2>
                        <span className={`text-[9px] px-2 py-1 rounded border ${nseEnabled ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10' : 'border-slate-600 text-slate-400 bg-slate-800'}`}>
                            {nseEnabled ? 'LOCAL RESEARCH MODE' : 'DISABLED'}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                        Two official Streamable HTTP endpoints: daily end-of-day Bhavcopy and delayed CM market snapshots. No API key is required by NSE.
                    </p>
                    <div className="text-[10px] text-slate-500 space-y-1">
                        <div>Bhavcopy: mcp.nseindia.in/bhavcopy/cm/mcp</div>
                        <div>CM Market: mcp.nseindia.in/cmmkt/mcp</div>
                    </div>
                    {!nseEnabled && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[10px] leading-relaxed text-amber-200">
                            {status?.nse?.reason || 'Connector is off by default.'}
                            <div className="mt-2 font-mono text-[9px] text-amber-100">
                                NSE_MCP_ENABLED=true<br />
                                NSE_MCP_PERSONAL_RESEARCH_ONLY=true
                            </div>
                            Set these as process environment variables before starting the local dev server. See README for the PowerShell commands. The connector is always disabled when NODE_ENV=production.
                        </div>
                    )}
                    <button onClick={loadNseTools} disabled={!nseEnabled || nseLoading}
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-bold hover:bg-slate-700 disabled:opacity-40">
                        {nseLoading ? 'Connecting...' : 'Connect and list available tools'}
                    </button>
                    {nseTools.length > 0 && (
                        <div className="text-[10px] text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                            Connected: {nseToolCount} tools discovered
                            <div className="mt-2 grid grid-cols-2 gap-1 text-slate-400">
                                {nseTools.map(server => (
                                    <div key={server.id} className="rounded bg-slate-950/70 p-2">
                                        <div className="font-bold text-slate-200">{server.label}</div>
                                        <div>{server.tools?.length || 0} tools</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    <div className="border-t border-slate-800 pt-3 space-y-2">
                        <label className="text-[10px] text-slate-400 block" htmlFor="nse-symbol">NSE symbol for personal research</label>
                        <div className="flex gap-2">
                            <input id="nse-symbol" value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())}
                                className="min-w-0 flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono"
                                placeholder="RELIANCE" maxLength={30} />
                            <button onClick={loadNseQuote} disabled={!nseEnabled || nseLoading || !symbol.trim()}
                                className="rounded-lg bg-primary/20 border border-primary/40 px-3 py-2 text-xs font-bold text-primary disabled:opacity-40">
                                Quote
                            </button>
                            <button onClick={loadNseHistory} disabled={!nseEnabled || nseLoading || !symbol.trim()}
                                className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-bold disabled:opacity-40">
                                3M EOD
                            </button>
                        </div>
                    </div>
                </section>

                <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-sm">BSE Official Data Feed</h2>
                        <span className="text-[9px] px-2 py-1 rounded border border-amber-500/40 text-amber-300 bg-amber-500/10">
                            {status?.bse?.credentialsConfigured ? 'SCHEMA PENDING' : 'SUBSCRIPTION NOT CONFIGURED'}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                        No BSE subscription is configured yet. BSE is a licensed data feed, not an open MCP endpoint. Its portal advertises limited free-trial access for selected feeds, so request a trial and technical manual before paying.
                    </p>
                    <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3 text-[10px] text-slate-300 space-y-1">
                        <div><span className="text-slate-500">Subscription:</span> Not purchased / not configured</div>
                        <div><span className="text-slate-500">Credentials:</span> {status?.bse?.credentialsConfigured ? 'Present (values are hidden)' : 'Not configured'}</div>
                        <div><span className="text-slate-500">API:</span> Keep disabled until the plan-specific manual, schema and usage rights are confirmed.</div>
                    </div>
                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-[10px] space-y-2">
                        <div className="font-bold text-primary">Ask BSE about these first</div>
                        <div><span className="text-slate-300">1. Equity EOD + historical data</span><span className="text-slate-500"> — daily screening and validated backtests.</span></div>
                        <div><span className="text-slate-300">2. Corporate data</span><span className="text-slate-500"> — financial results, shareholding, announcements and corporate actions.</span></div>
                        <div><span className="text-slate-300">3. Delayed data</span><span className="text-slate-500"> — only if intraday monitoring is required.</span></div>
                    </div>
                    <ol className="list-decimal pl-4 text-[10px] text-slate-400 space-y-1">
                        <li>Register and complete KYC on BSE's Self Data Feed portal.</li>
                        <li>Request the selected-feed free trial and download the API/manual documents before payment.</li>
                        <li>Ask for a quote for equity EOD/history and corporate data; add delayed data only if needed.</li>
                        <li>Confirm in writing the rights for private research, derived metrics, backtesting/algorithm use, storage/retention and any public website display or redistribution.</li>
                        <li>After choosing the plan, obtain the API base URL, authentication method, response samples, limits and coverage details.</li>
                        <li>Only then configure credentials in the server secret manager. Never put secrets in React or GitHub.</li>
                    </ol>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                        <a href="https://marketdata.bseindia.com/" target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-2 text-xs text-primary hover:underline">
                            Open BSE portal / request trial
                        </a>
                        <a href="https://www.bseindia.com/downloads1/Information_Products_Pricing_Sheet.pdf"
                            target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-2 text-xs text-slate-400 hover:underline">
                            View BSE information-products tariff
                        </a>
                    </div>
                </section>

                <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-sm">Screener.in Fundamentals</h2>
                        <span className="text-[9px] px-2 py-1 rounded border border-blue-500/40 text-blue-300 bg-blue-500/10">MANUAL CSV</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                        Screener documents Premium CSV export for using screen results in spreadsheets and scripts; it does not publish a public developer API.
                    </p>
                    <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3 text-[10px] text-slate-400">
                        Export from Screener using Edit Columns → Export. Upload is user-triggered and parsed in this browser tab only. The CSV is not sent to Quantvity's backend or stored in the database.
                    </div>
                    <input ref={fileInput} type="file" accept=".csv,text/csv" onChange={handleCsv} className="hidden" />
                    <div className="flex gap-2">
                        <button onClick={() => fileInput.current?.click()} disabled={csvLoading}
                            className="inline-flex items-center gap-2 rounded-lg bg-primary/20 border border-primary/40 px-3 py-2 text-xs font-bold text-primary disabled:opacity-50">
                            <Upload className="w-3.5 h-3.5" />
                            {csvLoading ? 'Reading CSV...' : 'Import Screener CSV'}
                        </button>
                        {csvRows.length > 0 && (
                            <button onClick={() => { setCsvRows([]); setCsvName(''); setCsvError(''); }}
                                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">
                                <XCircle className="w-3.5 h-3.5" /> Clear
                            </button>
                        )}
                    </div>
                    {csvError && <div className="text-[10px] text-rose-300">{csvError}</div>}
                    {csvRows.length > 0 && (
                        <div className="text-[10px] text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                            Loaded {csvRows.length} rows from {csvName}. Preview only; nothing was uploaded.
                        </div>
                    )}
                    <div className="text-[9px] leading-relaxed text-slate-500">
                        Use only for your own permitted personal research. Do not republish, mirror, redistribute or use the CSV in a commercial service without written permission and appropriate data rights.
                    </div>
                    <a href="https://support.screener.in/article/28-export-screen-results" target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-2 text-xs text-primary hover:underline">
                        Screener export instructions
                    </a>
                </section>
            </div>

            {nseError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                    {nseError}
                </div>
            )}
            {nseResult && (
                <section className="rounded-xl border border-emerald-500/30 bg-slate-900/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 mb-2">
                        <Activity className="w-4 h-4" /> NSE provider response • research-only
                    </div>
                    <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-[10px] text-slate-300">
                        {JSON.stringify(nseResult, null, 2)}
                    </pre>
                </section>
            )}

            {csvRows.length > 0 && (
                <section className="rounded-xl border border-slate-700 bg-slate-900/70 overflow-hidden">
                    <div className="flex items-center justify-between gap-3 p-4 border-b border-slate-800">
                        <div>
                            <h2 className="text-sm font-bold">Screener CSV Preview</h2>
                            <p className="text-[10px] text-slate-500">In-memory preview • {csvRows.length} rows • not persisted</p>
                        </div>
                        <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-[10px] min-w-[850px]">
                            <thead className="bg-slate-950 text-slate-500 uppercase">
                                <tr>
                                    {['Company','Code','Exchange','CMP','P/E','ROE','ROCE','Debt/Equity','Market Cap'].map(label => (
                                        <th key={label} className="px-3 py-2 font-semibold">{label}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {csvRows.slice(0, 100).map((row, index) => (
                                    <tr key={`${row.symbol}-${index}`} className="border-t border-slate-800 text-slate-300">
                                        <td className="px-3 py-2 font-medium">{row.name}</td>
                                        <td className="px-3 py-2 font-mono">{row.symbol}</td>
                                        <td className="px-3 py-2">{row.exchange}</td>
                                        <td className="px-3 py-2">{formatNumber(row.price)}</td>
                                        <td className="px-3 py-2">{formatNumber(row.pe)}</td>
                                        <td className="px-3 py-2">{formatNumber(row.roe)}</td>
                                        <td className="px-3 py-2">{formatNumber(row.roce)}</td>
                                        <td className="px-3 py-2">{formatNumber(row.debtToEquity)}</td>
                                        <td className="px-3 py-2">{formatNumber(row.marketCap)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {csvRows.length > 100 && <p className="p-3 text-[10px] text-slate-500">Showing first 100 rows; {csvRows.length - 100} more remain in the in-memory preview.</p>}
                </section>
            )}

            <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" />
                    <div className="space-y-1">
                        <h3 className="text-xs font-bold text-amber-200">Data licensing and algorithm separation</h3>
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                            NSE's public MCP is for informational/learning research, has 1–3 minute delayed intraday snapshots, and is not licensed for commercial products, redistribution, trading advice or algorithm/model training. This connector is therefore local-only, no-cache and excluded from every Quantvity BUY/SELL score and backtest. Use a licensed BSE/NSE vendor feed for production.
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
