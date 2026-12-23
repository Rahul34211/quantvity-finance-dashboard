const http = require('http');
['/api/stocks/sector-analysis', '/api/screener?limit=5'].forEach(path => {
    console.log('Testing ' + path);
    http.get('http://localhost:3001' + path, (res) => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => console.log('SUCCESS ' + path + ': ' + res.statusCode + ' ' + data.substring(0, 150)));
    }).on('error', e => console.log('ERROR ' + path + ': ' + e.message));
});
