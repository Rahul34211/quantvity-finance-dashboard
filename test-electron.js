const electron = require('electron');
console.log('Resolved electron path:', require.resolve('electron'));
console.log('Process versions:', process.versions);
if (process.versions.electron) {
    console.log('Running in Electron version:', process.versions.electron);
    const { app } = electron;
    console.log('App is:', app);
} else {
    console.log('Running in Node.js (NOT Electron)');
}
