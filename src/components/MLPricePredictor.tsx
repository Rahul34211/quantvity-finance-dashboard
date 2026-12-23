import { useState, useEffect, useRef } from 'react';
import { createChart, ColorType, LineSeries, AreaSeries } from 'lightweight-charts';
import { Brain, TrendingUp, AlertCircle, Play, Loader2 } from 'lucide-react';
import { getStockHistory } from '../services/apiService';
import { MLService, type PredictionResult } from '../services/mlService';
import { clsx } from 'clsx';

interface MLPricePredictorProps {
    symbol: string;
}

export function MLPricePredictor({ symbol }: MLPricePredictorProps) {
    const [training, setTraining] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<PredictionResult | null>(null);
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<any>(null);

    const handleRunPrediction = async () => {
        setTraining(true);
        setError(null);
        try {
            // 1. Fetch data (2 years for better training)
            const history = await getStockHistory(symbol, '2y', '1d') as any;

            // 2. Train and Predict
            const prediction = await MLService.trainAndPredict(symbol, history);
            setResult(prediction);
        } catch (err: any) {
            setError(err.message || 'Failed to generate ML prediction');
        } finally {
            setTraining(false);
        }
    };

    // Chart Effect
    useEffect(() => {
        if (!result || !chartContainerRef.current) return;

        // Cleanup previous
        if (chartRef.current) {
            chartRef.current.remove();
        }

        const chart = createChart(chartContainerRef.current, {
            layout: {
                background: { type: ColorType.Solid, color: 'transparent' },
                textColor: '#94a3b8',
            },
            grid: {
                vertLines: { color: '#33415530' },
                horzLines: { color: '#33415530' },
            },
            width: chartContainerRef.current.clientWidth,
            height: 300,
            timeScale: {
                borderColor: '#334155',
            },
            rightPriceScale: {
                borderColor: '#334155',
            },
        });

        const historicalSeries = chart.addSeries(LineSeries, {
            color: '#3b82f6',
            lineWidth: 2,
        });

        const predictedSeries = chart.addSeries(LineSeries, {
            color: '#f59e0b',
            lineWidth: 2,
            lineStyle: 2, // Dashed
        });

        const confidenceArea = chart.addSeries(AreaSeries, {
            topColor: 'rgba(245, 158, 11, 0.2)',
            bottomColor: 'rgba(245, 158, 11, 0.05)',
            lineColor: 'transparent',
        });

        // Set data
        historicalSeries.setData(result.historical.map(h => ({
            time: h.time as any,
            value: h.price
        })));

        const lastHistorical = result.historical[result.historical.length - 1];
        const forecastData = [
            { time: lastHistorical.time as any, value: lastHistorical.price },
            ...result.predicted.map(p => ({
                time: p.time as any,
                value: p.price
            }))
        ];

        predictedSeries.setData(forecastData);

        // Confidence bands (simplified)
        confidenceArea.setData(forecastData.map((d, i) => ({
            time: d.time,
            value: d.value * (1 + (i * 0.01)) // Widening uncertainty
        })));

        chart.timeScale().fitContent();
        chartRef.current = chart;

        const handleResize = () => {
            if (chartContainerRef.current) {
                chart.applyOptions({ width: chartContainerRef.current.clientWidth });
            }
        };

        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            chart.remove();
        };
    }, [result]);

    return (
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden flex flex-col h-full">
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-amber-500/20 rounded-lg">
                        <Brain className="w-4 h-4 text-amber-500" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-200">AI Price Forecast</h3>
                        <p className="text-[10px] text-slate-500 uppercase font-semibold">Deep Learning LSTM Model</p>
                    </div>
                </div>
                {!result && !training && (
                    <button
                        onClick={handleRunPrediction}
                        className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 text-primary hover:bg-primary/30 transition-colors rounded-lg text-xs font-bold"
                    >
                        <Play className="w-3 h-3" />
                        Generate Forecast
                    </button>
                )}
            </div>

            {/* Content */}
            <div className="flex-1 p-4 relative min-h-[300px]">
                {training && (
                    <div className="absolute inset-0 z-10 bg-slate-900/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
                        <div className="relative">
                            <Loader2 className="w-12 h-12 text-primary animate-spin" />
                            <Brain className="w-6 h-6 text-amber-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                        </div>
                        <div className="text-center">
                            <p className="text-sm font-bold text-white">Training Neural Network...</p>
                            <p className="text-[10px] text-slate-400 mt-1 max-w-[200px]">Analyzing 500+ data points using proprietary LSTM architecture</p>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-red-500/5 rounded-lg border border-red-500/20">
                        <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
                        <p className="text-sm text-red-400 font-medium">{error}</p>
                        <button
                            onClick={handleRunPrediction}
                            className="mt-4 text-xs text-red-400 underline underline-offset-4 hover:text-red-300"
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {!result && !training && !error && (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-60">
                        <div className="p-4 bg-slate-800/50 rounded-full mb-4">
                            <TrendingUp className="w-10 h-10 text-slate-600" />
                        </div>
                        <h4 className="text-slate-400 font-medium mb-2">No Forecast Data</h4>
                        <p className="text-xs text-slate-500 max-w-[250px]">
                            Generated on-demand using browser-based training. Click "Generate Forecast" to begin.
                        </p>
                    </div>
                )}

                <div
                    ref={chartContainerRef}
                    className={clsx("w-full h-full", (!result || training || error) && "invisible")}
                />
            </div>

            {/* Footer Metrics */}
            {result && (
                <div className="px-4 py-3 bg-slate-950/50 border-t border-slate-800 grid grid-cols-3 gap-4">
                    <div className="flex flex-col">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Reliability</span>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-sm font-bold text-emerald-400">{(result.confidence * 100).toFixed(0)}%</span>
                        </div>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Model RMSE</span>
                        <span className="text-sm font-bold text-slate-200 mt-0.5">{result.rmse.toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Horizon</span>
                        <span className="text-sm font-bold text-amber-400 mt-0.5">7 Trading Days</span>
                    </div>
                </div>
            )}
        </div>
    );
}
