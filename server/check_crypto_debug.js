const http = require('http');

const start = Date.now();

http.get('http://localhost:3001/api/crypto', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
        const duration = Date.now() - start;
        console.log(`Request took ${duration}ms`);
        try {
            const json = JSON.parse(data);
            if (Array.isArray(json) && json.length > 0) {
                console.log('Sample Data (First Item):', json[0]);
                console.log('Total Items:', json.length);
                // Check distinct sources
                const sources = [...new Set(json.map(i => i.source))];
                console.log('Data Sources:', sources);
            } else {
                console.log('Response is not a valid array or empty:', json);
            }
        } catch (e) {
            console.error('Failed to parse response:', data);
        }
    });
}).on('error', (e) => {
    console.error('Request Error:', e.message);
});
