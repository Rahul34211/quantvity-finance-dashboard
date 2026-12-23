
import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { IChartApi, ISeriesApi } from 'lightweight-charts';
import type { Drawing, DrawingType, Point } from '../types/chart';
import { clsx } from 'clsx';

interface ChartDrawingOverlayProps {
    chart: IChartApi | null;
    series: ISeriesApi<any> | null;
    drawings: Drawing[];
    activeTool: DrawingType | 'pointer';
    onDrawingComplete: (drawing: Drawing) => void;
}

export const ChartDrawingOverlay: React.FC<ChartDrawingOverlayProps> = ({
    chart,
    series,
    drawings,
    activeTool,
    onDrawingComplete,
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [tempDrawing, setTempDrawing] = useState<Drawing | null>(null);

    // Get time handles for a point relative to canvas pixels
    const getPointFromPixels = useCallback((x: number, y: number): Point | null => {
        if (!chart || !series) return null;

        const timeScale = chart.timeScale();
        const time = timeScale.coordinateToTime(x) as string | number | null;
        const price = series.coordinateToPrice(y);

        if (time === null || price === null) return null;
        return { time, price };
    }, [chart, series]);

    const getPixelsFromPoint = useCallback((point: Point): { x: number; y: number } | null => {
        if (!chart || !series) return null;

        const x = chart.timeScale().timeToCoordinate(point.time as any);
        const y = series.priceToCoordinate(point.price);

        if (x === null || y === null) return null;
        return { x, y };
    }, [chart, series]);

    const redraw = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas || !chart || !series) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const allDrawings = [...drawings, ...(tempDrawing ? [tempDrawing] : [])];

        allDrawings.forEach((drawing) => {
            ctx.beginPath();
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.setLineDash([]);

            if (drawing.type === 'trendline') {
                const start = getPixelsFromPoint(drawing.start);
                const end = getPixelsFromPoint(drawing.end);
                if (start && end) {
                    ctx.strokeStyle = '#3b82f6'; // Blue
                    ctx.moveTo(start.x, start.y);
                    ctx.lineTo(end.x, end.y);
                    ctx.stroke();

                    // Points
                    ctx.fillStyle = '#fff';
                    ctx.beginPath();
                    ctx.arc(start.x, start.y, 4, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(end.x, end.y, 4, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
            } else if (drawing.type === 'horizontal_line') {
                const y = series.priceToCoordinate(drawing.price);
                if (y !== null) {
                    ctx.strokeStyle = '#ef4444'; // Red
                    ctx.setLineDash([5, 5]);
                    ctx.moveTo(0, y);
                    ctx.lineTo(canvas.width, y);
                    ctx.stroke();

                    // Price Label
                    ctx.setLineDash([]);
                    ctx.fillStyle = '#ef4444';
                    ctx.font = '10px monospace';
                    ctx.fillText(`₹ ${drawing.price.toFixed(2)}`, 5, y - 5);
                }
            } else if (drawing.type === 'fibonacci') {
                const start = getPixelsFromPoint(drawing.start);
                const end = getPixelsFromPoint(drawing.end);
                if (start && end) {
                    const levels = [
                        { val: 0, color: '#94a3b8' },
                        { val: 0.236, color: '#f87171' },
                        { val: 0.382, color: '#fb923c' },
                        { val: 0.5, color: '#facc15' },
                        { val: 0.618, color: '#4ade80' },
                        { val: 0.786, color: '#2dd4bf' },
                        { val: 1, color: '#94a3b8' }
                    ];

                    const diff = end.y - start.y;
                    levels.forEach(level => {
                        const y = start.y + diff * level.val;
                        ctx.strokeStyle = level.color;
                        ctx.lineWidth = 1;
                        ctx.setLineDash(level.val === 0 || level.val === 1 ? [] : [4, 4]);
                        ctx.beginPath();
                        ctx.moveTo(start.x, y);
                        ctx.lineTo(end.x, y);
                        ctx.stroke();

                        ctx.fillStyle = level.color;
                        ctx.font = '9px sans-serif';
                        ctx.fillText(`${(level.val * 100).toFixed(1)}%`, end.x + 5, y + 3);
                    });
                }
            }
        });
    }, [drawings, tempDrawing, chart, series, getPixelsFromPoint]);

    // Handle mouse events
    const handleMouseDown = (e: React.MouseEvent) => {
        if (activeTool === 'pointer' || !chart || !series) return;

        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;

        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const point = getPointFromPixels(x, y);

        if (!point) return;

        setIsDrawing(true);
        const id = Math.random().toString(36).substring(7);

        if (activeTool === 'horizontal_line') {
            onDrawingComplete({
                id,
                type: 'horizontal_line',
                visible: true,
                price: point.price
            });
            setIsDrawing(false);
        } else if (activeTool === 'trendline' || activeTool === 'fibonacci') {
            setTempDrawing({
                id,
                type: activeTool,
                visible: true,
                start: point,
                end: point
            });
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDrawing || !tempDrawing || !chart || !series) return;

        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;

        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const point = getPointFromPixels(x, y);

        if (!point) return;

        setTempDrawing({
            ...tempDrawing,
            end: point
        } as Drawing);
    };

    const handleMouseUp = () => {
        if (isDrawing && tempDrawing) {
            onDrawingComplete(tempDrawing);
            setTempDrawing(null);
        }
        setIsDrawing(false);
    };

    // Keep canvas in sync with chart
    useEffect(() => {
        if (!chart) return;

        const handleUpdate = () => {
            requestAnimationFrame(redraw);
        };

        chart.timeScale().subscribeVisibleTimeRangeChange(handleUpdate);
        // lw-charts doesn't have an easy way to subscribe to Y-axis changes
        // but it redraws on crosshair move, and windows resize
        chart.subscribeCrosshairMove(handleUpdate);

        const resizeObserver = new ResizeObserver(() => {
            if (canvasRef.current && chart) {
                const container = canvasRef.current.parentElement;
                if (container) {
                    canvasRef.current.width = container.clientWidth;
                    canvasRef.current.height = container.clientHeight;
                    requestAnimationFrame(redraw);
                }
            }
        });

        if (canvasRef.current?.parentElement) {
            resizeObserver.observe(canvasRef.current.parentElement);
        }

        return () => {
            chart.timeScale().unsubscribeVisibleTimeRangeChange(handleUpdate);
            chart.unsubscribeCrosshairMove(handleUpdate);
            resizeObserver.disconnect();
        };
    }, [chart, redraw]);

    // Initial redraw when drawings change
    useEffect(() => {
        redraw();
    }, [redraw]);

    return (
        <canvas
            ref={canvasRef}
            className={clsx(
                "absolute inset-0 z-10",
                activeTool !== 'pointer' ? "cursor-crosshair" : "pointer-events-none"
            )}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
        />
    );
};
