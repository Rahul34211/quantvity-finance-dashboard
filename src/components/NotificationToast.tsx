import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';
import { clsx } from 'clsx';
import * as alertsService from '../services/alertsService';

export function NotificationToast() {
    const [notifications, setNotifications] = useState<alertsService.AlertNotification[]>([]);

    useEffect(() => {
        const interval = setInterval(() => {
            const latest = alertsService.getNotifications();
            // Show only the last 3 notifications
            setNotifications(latest.slice(-3).reverse());
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    if (notifications.length === 0) return null;

    return (
        <div className="fixed top-16 right-4 z-[9999] flex flex-col gap-2 w-80 pointer-events-none">
            {notifications.map((notif) => (
                <div
                    key={notif.id}
                    className="pointer-events-auto group relative overflow-hidden rounded-lg bg-[#161a29]/90 border border-slate-800 p-3 shadow-2xl backdrop-blur-md animate-in slide-in-from-right-full duration-300"
                >
                    <div className="flex gap-3">
                        <div className={clsx(
                            "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                            notif.alert.type === 'price' && notif.alert.condition === 'above' ? "bg-emerald-500/20 text-emerald-400" :
                                notif.alert.type === 'price' && notif.alert.condition === 'below' ? "bg-rose-500/20 text-rose-400" :
                                    "bg-indigo-500/20 text-indigo-400"
                        )}>
                            {notif.alert.type === 'price' ? (
                                notif.alert.condition === 'above' ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />
                            ) : <Activity className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-0.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Market Alert</span>
                                <span className="text-[10px] text-slate-600">{new Date(notif.timestamp).toLocaleTimeString()}</span>
                            </div>
                            <p className="text-xs font-medium text-slate-200 leading-tight">
                                {notif.message}
                            </p>
                        </div>
                    </div>
                    {/* Progress Bar/Timer Effect */}
                    <div className="absolute bottom-0 left-0 h-0.5 bg-primary/40 animate-out fade-out duration-[5000ms]" style={{ width: '100%' }} />
                </div>
            ))}
        </div>
    );
}
