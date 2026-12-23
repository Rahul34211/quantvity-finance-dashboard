const electron = require('electron');
console.log("Electron keys:", Object.keys(electron));
console.log("App defined?", !!electron.app);
console.log("IpcMain defined?", !!electron.ipcMain);
process.exit(0);
