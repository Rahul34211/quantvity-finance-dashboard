import { createRoot } from 'react-dom/client';

console.log("!!! ENTRY DEBUG REACT LOADING !!!");

const root = createRoot(document.getElementById('root')!);
root.render(
    <div style={{ color: 'cyan', fontSize: 30 }}>
        ENTRY POINT REACT WORKING
    </div>
);
