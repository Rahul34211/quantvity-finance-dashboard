
import * as RGLNamespace from 'react-grid-layout';
import RGLDefault from 'react-grid-layout';

console.log('Namespace keys:', Object.keys(RGLNamespace));
console.log('Default keys:', RGLDefault ? Object.keys(RGLDefault) : 'null');

try {
    console.log('RGLNamespace.WidthProvider:', !!RGLNamespace.WidthProvider);
} catch (e) { console.log('Error accessing RGLNamespace.WidthProvider'); }

try {
    console.log('RGLDefault.WidthProvider:', !!(RGLDefault && RGLDefault.WidthProvider));
} catch (e) { console.log('Error accessing RGLDefault.WidthProvider'); }
