// Alert Types and Service for price/technical alerts
export interface PriceAlert {
    id: string;
    symbol: string;
    condition: 'above' | 'below';
    targetPrice: number;
    type: 'price' | 'percent_change' | 'volume';
    createdAt: string;
    triggered: boolean;
    triggeredAt?: string;
}

export interface AlertNotification {
    id: string;
    alert: PriceAlert;
    currentPrice: number;
    message: string;
    timestamp: string;
}

const STORAGE_KEY_ALERTS = 'quantvity_alerts';
const STORAGE_KEY_NOTIFS = 'quantvity_notifications';

// Initialize from localStorage
let alerts: PriceAlert[] = JSON.parse(localStorage.getItem(STORAGE_KEY_ALERTS) || '[]');
let notifications: AlertNotification[] = JSON.parse(localStorage.getItem(STORAGE_KEY_NOTIFS) || '[]');

function saveToStorage() {
    localStorage.setItem(STORAGE_KEY_ALERTS, JSON.stringify(alerts));
    localStorage.setItem(STORAGE_KEY_NOTIFS, JSON.stringify(notifications));
}

export function getAlerts(): PriceAlert[] {
    return alerts;
}

export function addAlert(alert: Omit<PriceAlert, 'id' | 'createdAt' | 'triggered'>): PriceAlert {
    const newAlert: PriceAlert = {
        ...alert,
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
        triggered: false
    };
    alerts.push(newAlert);
    saveToStorage();
    return newAlert;
}

export function removeAlert(id: string): boolean {
    const index = alerts.findIndex(a => a.id === id);
    if (index > -1) {
        alerts.splice(index, 1);
        saveToStorage();
        return true;
    }
    return false;
}

export function checkAlerts(symbol: string, data: { price: number; volume?: number; changePercent?: number }): AlertNotification[] {
    const triggered: AlertNotification[] = [];
    const { price, volume, changePercent } = data;

    alerts
        .filter(a => a.symbol === symbol && !a.triggered)
        .forEach(alert => {
            let shouldTrigger = false;

            if (alert.type === 'price') {
                if (alert.condition === 'above' && price >= alert.targetPrice) {
                    shouldTrigger = true;
                } else if (alert.condition === 'below' && price <= alert.targetPrice) {
                    shouldTrigger = true;
                }
            } else if (alert.type === 'percent_change' && changePercent !== undefined) {
                const absChange = Math.abs(changePercent);
                if (absChange >= alert.targetPrice) {
                    shouldTrigger = true;
                }
            } else if (alert.type === 'volume' && volume !== undefined) {
                if (volume >= alert.targetPrice) {
                    shouldTrigger = true;
                }
            }

            if (shouldTrigger) {
                alert.triggered = true;
                alert.triggeredAt = new Date().toISOString();

                let triggerMsg = '';
                if (alert.type === 'price') triggerMsg = `${symbol} is ${alert.condition} ₹${alert.targetPrice} (Current: ₹${price.toFixed(2)})`;
                else if (alert.type === 'percent_change') triggerMsg = `${symbol} moved ${changePercent?.toFixed(2)}% (Target: ${alert.targetPrice}%)`;
                else if (alert.type === 'volume' && volume !== undefined) triggerMsg = `${symbol} volume hit ${volume.toLocaleString()} (Target: ${alert.targetPrice.toLocaleString()})`;

                const notification: AlertNotification = {
                    id: Date.now().toString(),
                    alert,
                    currentPrice: price,
                    message: triggerMsg,
                    timestamp: new Date().toISOString()
                };

                notifications.push(notification);
                triggered.push(notification);

                // Show desktop notification if supported
                showDesktopNotification(notification);
            }
        });

    if (triggered.length > 0) {
        saveToStorage();
    }

    return triggered;
}

export function getNotifications(): AlertNotification[] {
    return notifications;
}

export function clearNotifications(): void {
    notifications = [];
    saveToStorage();
}

// Desktop notification
function showDesktopNotification(notification: AlertNotification): void {
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('📊 Price Alert', {
            body: notification.message,
            icon: '/favicon.ico'
        });
    }
}

// Request notification permission
export async function requestNotificationPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
        console.log('Desktop notifications not supported');
        return false;
    }

    if (Notification.permission === 'granted') {
        return true;
    }

    if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        return permission === 'granted';
    }

    return false;
}

// Export/Import alerts for persistence
export function exportAlerts(): string {
    return JSON.stringify(alerts);
}

export function importAlerts(data: string): void {
    try {
        const imported = JSON.parse(data);
        if (Array.isArray(imported)) {
            alerts = imported;
        }
    } catch (e) {
        console.error('Failed to import alerts:', e);
    }
}
