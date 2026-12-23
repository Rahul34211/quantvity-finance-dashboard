import { useState } from 'react';
import { Bell, Plus, Trash2, TrendingUp, TrendingDown, AlertTriangle, Check } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';

export function PriceAlerts() {
    const { alerts, addAlert, removeAlert, notificationsEnabled, enableNotifications } = useMarketData();
    const [showAddForm, setShowAddForm] = useState(false);
    const [newAlert, setNewAlert] = useState({
        symbol: '',
        condition: 'above' as 'above' | 'below',
        targetPrice: '',
        type: 'price' as 'price' | 'percent_change' | 'volume'
    });
    const [loading, setLoading] = useState(false);

    const handleAddAlert = async () => {
        if (!newAlert.symbol || !newAlert.targetPrice) return;
        setLoading(true);
        try {
            await addAlert({
                symbol: newAlert.symbol.toUpperCase(),
                condition: newAlert.condition,
                targetPrice: parseFloat(newAlert.targetPrice),
                type: newAlert.type
            });
            setNewAlert({ symbol: '', condition: 'above', targetPrice: '', type: 'price' });
            setShowAddForm(false);
        } catch (error) {
            console.error('Error creating alert:', error);
        }
        setLoading(false);
    };

    const handleDeleteAlert = async (id: string) => {
        setLoading(true);
        try {
            await removeAlert(id);
        } catch (error) {
            console.error('Error deleting alert:', error);
        }
        setLoading(false);
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Bell className="w-4 h-4" />
                    Price Alerts
                </h2>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setShowAddForm(!showAddForm)}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    >
                        <Plus className="w-4 h-4 text-muted" />
                    </button>
                </div>
            </div>

            {/* Notification Permission Banner */}
            {!notificationsEnabled && (
                <div className="p-2 bg-warning/10 border-b border-warning/30 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs text-warning">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Enable notifications</span>
                    </div>
                    <button
                        onClick={enableNotifications}
                        className="px-2 py-1 bg-warning text-black rounded text-xs font-medium"
                    >
                        Enable
                    </button>
                </div>
            )}

            {/* Add Alert Form */}
            {showAddForm && (
                <div className="p-3 border-b border-slate-700/50 bg-slate-800/30 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                        <input
                            type="text"
                            placeholder="Symbol"
                            value={newAlert.symbol}
                            onChange={(e) => setNewAlert({ ...newAlert, symbol: e.target.value })}
                            className="px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs focus:outline-none focus:border-primary"
                        />
                        <select
                            value={newAlert.type}
                            onChange={(e) => setNewAlert({ ...newAlert, type: e.target.value as any })}
                            className="px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs"
                        >
                            <option value="price">Price</option>
                            <option value="percent_change">% Change</option>
                            <option value="volume">Volume</option>
                        </select>
                        {newAlert.type === 'price' ? (
                            <select
                                value={newAlert.condition}
                                onChange={(e) => setNewAlert({ ...newAlert, condition: e.target.value as 'above' | 'below' })}
                                className="px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs"
                            >
                                <option value="above">Above</option>
                                <option value="below">Below</option>
                            </select>
                        ) : (
                            <div className="px-2 py-1.5 text-xs text-slate-500 bg-slate-900/50 border border-slate-800 rounded flex items-center">
                                Trigger
                            </div>
                        )}
                        <input
                            type="number"
                            placeholder={newAlert.type === 'percent_change' ? 'Target %' : 'Value'}
                            value={newAlert.targetPrice}
                            onChange={(e) => setNewAlert({ ...newAlert, targetPrice: e.target.value })}
                            className="col-span-3 px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs focus:outline-none focus:border-primary"
                        />
                    </div>
                    <button
                        onClick={handleAddAlert}
                        disabled={loading}
                        className="w-full py-1.5 bg-primary text-white rounded text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
                    >
                        {loading ? 'Creating...' : 'Create Alert'}
                    </button>
                </div>
            )}

            {/* Alerts List */}
            <div className="flex-1 overflow-auto">
                {alerts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 text-muted">
                        <Bell className="w-8 h-8 mb-2 opacity-50" />
                        <p className="text-sm">No price alerts</p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-700/30">
                        {alerts.map((alert: any) => (
                            <div
                                key={alert.id}
                                className={clsx(
                                    "p-3 transition-colors",
                                    alert.triggered ? "bg-success/10" : "hover:bg-slate-700/20"
                                )}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        {alert.triggered ? (
                                            <Check className="w-4 h-4 text-success" />
                                        ) : alert.condition === 'above' ? (
                                            <TrendingUp className="w-4 h-4 text-success" />
                                        ) : (
                                            <TrendingDown className="w-4 h-4 text-danger" />
                                        )}
                                        <div>
                                            <div className="text-sm font-medium">{alert.symbol}</div>
                                            <div className="text-[10px] text-muted capitalize">
                                                {alert.type === 'price' ? (alert.condition === 'above' ? 'Above' : 'Below') : alert.type === 'volume' ? 'Volume >' : 'Move >'}
                                                {alert.type === 'price' ? ` ₹${alert.targetPrice.toLocaleString()}` : alert.type === 'volume' ? ` ${alert.targetPrice.toLocaleString()}` : ` ${alert.targetPrice}%`}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {alert.triggered && (
                                            <span className="text-[10px] px-1.5 py-0.5 bg-success/20 text-success rounded">
                                                Triggered
                                            </span>
                                        )}
                                        <button
                                            onClick={() => handleDeleteAlert(alert.id)}
                                            className="p-1 hover:bg-slate-700/50 rounded transition-colors text-muted hover:text-danger"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-3 py-2 border-t border-slate-700/50 text-[10px] text-muted flex items-center justify-between">
                <span>{alerts.length} alerts</span>
                <span className={clsx(
                    "flex items-center gap-1",
                    notificationsEnabled ? "text-success" : "text-muted"
                )}>
                    <Bell className="w-3 h-3" />
                    {notificationsEnabled ? 'On' : 'Off'}
                </span>
            </div>
        </div>
    );
}
