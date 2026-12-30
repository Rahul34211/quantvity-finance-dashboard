const test = require('node:test');
const assert = require('node:assert/strict');

const {
    createNseMcpClient,
    getNseResearchPolicy,
    extractToolPayload
} = require('../integrations/nseMcpClient');
const { getBseProviderStatus } = require('../integrations/bseProvider');

function jsonRpcResponse(body, sessionId = 'nse-test-session') {
    return new Response(JSON.stringify(body), {
        status: 200,
        headers: {
            'content-type': 'application/json',
            ...(sessionId ? { 'mcp-session-id': sessionId } : {})
        }
    });
}

test('NSE MCP is disabled by default and always disabled in production', () => {
    assert.equal(getNseResearchPolicy({}).enabled, false);
    assert.equal(getNseResearchPolicy({
        NODE_ENV: 'production',
        NSE_MCP_ENABLED: 'true',
        NSE_MCP_PERSONAL_RESEARCH_ONLY: 'true'
    }).enabled, false);
    assert.equal(getNseResearchPolicy({
        NODE_ENV: 'development',
        NSE_MCP_ENABLED: 'true',
        NSE_MCP_PERSONAL_RESEARCH_ONLY: 'true'
    }).enabled, true);
});

test('NSE MCP client initializes, discovers tools and closes the returned session', async () => {
    const calls = [];
    const fakeFetch = async (url, options = {}) => {
        calls.push({ url, options });
        if (options.method === 'DELETE') return new Response(null, { status: 200 });
        const message = JSON.parse(options.body);
        if (message.method === 'initialize') {
            return jsonRpcResponse({
                jsonrpc: '2.0', id: message.id,
                result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'test-nse' } }
            });
        }
        if (message.method === 'notifications/initialized') {
            return new Response(null, { status: 202 });
        }
        if (message.method === 'tools/list') {
            return jsonRpcResponse({
                jsonrpc: '2.0', id: message.id,
                result: { tools: [{ name: 'get_stock_history', description: 'History', inputSchema: { type: 'object' } }] }
            });
        }
        throw new Error(`Unexpected method ${message.method}`);
    };

    const client = createNseMcpClient(fakeFetch);
    const result = await client.listTools('bhavcopy');
    assert.equal(result.tools[0].name, 'get_stock_history');
    assert.equal(calls[0].url, 'https://mcp.nseindia.in/bhavcopy/cm/mcp');
    assert.equal(calls[1].options.headers['Mcp-Session-Id'], 'nse-test-session');
    assert.equal(calls.at(-1).options.method, 'DELETE');
});

test('NSE MCP client calls only the requested read-only tool through JSON-RPC', async () => {
    const methods = [];
    const fakeFetch = async (url, options = {}) => {
        if (options.method === 'DELETE') return new Response(null, { status: 200 });
        const message = JSON.parse(options.body);
        methods.push(message.method);
        if (message.method === 'initialize') {
            return jsonRpcResponse({
                jsonrpc: '2.0', id: message.id,
                result: { protocolVersion: '2025-11-25', capabilities: {}, serverInfo: { name: 'test-nse' } }
            });
        }
        if (message.method === 'notifications/initialized') return new Response(null, { status: 202 });
        if (message.method === 'tools/call') {
            assert.equal(message.params.name, 'cm_get_stock_quote');
            assert.deepEqual(message.params.arguments, { symbol: 'RELIANCE' });
            return jsonRpcResponse({
                jsonrpc: '2.0', id: message.id,
                result: { content: [{ type: 'text', text: JSON.stringify({ symbol: 'RELIANCE', ltp: 1234 }) }] }
            });
        }
        throw new Error(`Unexpected method ${message.method}`);
    };

    const client = createNseMcpClient(fakeFetch);
    const result = await client.callTool('live', 'cm_get_stock_quote', { symbol: 'RELIANCE' });
    assert.deepEqual(result, { symbol: 'RELIANCE', ltp: 1234 });
    assert.deepEqual(methods, ['initialize', 'notifications/initialized', 'tools/call']);
});

test('BSE adapter reports unconfigured status without inventing API endpoints', () => {
    const status = getBseProviderStatus({});
    assert.equal(status.enabled, false);
    assert.equal(status.status, 'WAITING_FOR_SUBSCRIPTION');
    assert.ok(status.message.includes('technical details'));
});

test('BSE adapter keeps credentials out of the public status object', () => {
    const status = getBseProviderStatus({
        BSE_MARKET_DATA_ENABLED: 'true',
        BSE_MARKET_DATA_API_BASE_URL: 'https://bse-provider.example',
        BSE_MARKET_DATA_API_KEY: 'must-not-be-returned'
    });
    assert.equal(status.status, 'CREDENTIALS_CONFIGURED_SCHEMA_PENDING');
    assert.equal(JSON.stringify(status).includes('must-not-be-returned'), false);
});

test('MCP text content is parsed as structured JSON when possible', () => {
    const value = extractToolPayload({
        content: [{ type: 'text', text: '{"symbol":"TCS","close":4000}' }]
    });
    assert.deepEqual(value, { symbol: 'TCS', close: 4000 });
});
