const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

console.log('--- DEBUG START ---');
console.log('process.versions:', process.versions);
console.log('process.type:', process.type);
console.log('ELECTRON_RUN_AS_NODE:', process.env.ELECTRON_RUN_AS_NODE);
console.log('require("electron") type:', typeof require('electron'));
if (typeof require('electron') === 'string') {
    console.log('require("electron") string:', require('electron'));
}
console.log('--- DEBUG END ---');

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    win.loadURL('http://localhost:5173');
}

if (app) {
    app.whenReady().then(() => {
        createWindow();

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow();
            }
        });
    });

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') {
            app.quit();
        }
    });
} else {
    console.error("FATAL: 'app' is not defined in debug_main.js");
}
