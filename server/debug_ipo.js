const http = require('http');

http.get('http://localhost:3001/api/ipo', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
        try {
            const json = JSON.parse(data);
            console.log('IPO Count:', json.length);
            console.log('Symbols found:', json.map(i => i.symbol));
            const fractal = json.find(i => i.symbol === 'FRACTAL');
            if (fractal) {
                console.log('✅ Fractal Found:', fractal);
            } else {
                console.log('❌ Fractal NOT Found');
            }
        } catch (e) {
            console.error('Parse Error:', e.message);
        }
    });
}).on('error', (e) => {
    console.error('Request Error:', e.message);
});
