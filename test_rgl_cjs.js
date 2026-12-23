
const RGL = require('react-grid-layout');
console.log('CJS keys:', Object.keys(RGL));
try {
    console.log('WidthProvider:', !!RGL.WidthProvider);
} catch (e) { console.log(e); }
