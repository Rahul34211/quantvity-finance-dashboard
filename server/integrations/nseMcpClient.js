const NSE_ENDPOINTS = Object.freeze({
    bhavcopy: 'https://mcp.nseindia.in/bhavcopy/cm/mcp',
    live: 'https://mcp.nseindia.in/cmmkt/mcp'
});

const MCP_PROTOCOL_VERSION = '2025-11-25';
const REQUEST_TIMEOUT_MS = 12000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

function parseSseEvent(eventText) {
    const dataLines = eventText
        .split(/\r?\n/)
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trim());
    if (!dataLines.length) return null;
    const data = dataLines.join('\n');
    if (!data || data === '[DONE]') return null;
    try { return JSON.parse(data); } catch { return null; }
}

async function readSseMessage(response, expectedId) {
    if (!response.body) throw new Error('NSE MCP returned an empty event stream.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let totalBytes = 0;

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            totalBytes += value?.byteLength || 0;
            if (totalBytes > MAX_RESPONSE_BYTES) {
                throw new Error('NSE MCP response exceeded the 2 MB safety limit.');
            }
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split(/\r?\n\r?\n/);
            buffer = events.pop() || '';
            for (const eventText of events) {
                const message = parseSseEvent(eventText);
                if (message && (expectedId === undefined || message.id === expectedId)) {
                    return message;
                }
            }
        }
        const finalMessage = parseSseEvent(buffer);
        if (finalMessage && (expectedId === undefined || finalMessage.id === expectedId)) {
            return finalMessage;
        }
        throw new Error('NSE MCP event stream ended without the expected JSON-RPC response.');
    } finally {
        try { await reader.cancel(); } catch { /* stream may already be closed */ }
        reader.releaseLock();
    }
}

async function readJsonRpcResponse(response, expectedId) {
    const contentType = response.headers.get('content-type') || '';
    if (response.status === 202) return null;

    if (contentType.includes('text/event-stream')) {
        return readSseMessage(response, expectedId);
    }

    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
        throw new Error('NSE MCP response exceeded the 2 MB safety limit.');
    }
    if (!text.trim()) return null;
    let message;
    try { message = JSON.parse(text); } catch {
        throw new Error('NSE MCP returned a non-JSON response.');
    }
    return message;
}

function extractToolPayload(result) {
    if (!result || typeof result !== 'object') return result;
    if (result.structuredContent !== undefined) return result.structuredContent;

    const textContent = Array.isArray(result.content)
        ? result.content.filter(item => item && item.type === 'text').map(item => item.text)
        : [];
    if (textContent.length === 1) {
        try { return JSON.parse(textContent[0]); } catch { return { text: textContent[0] }; }
    }
    if (textContent.length > 1) return { text: textContent };
    return result;
}

function createNseMcpClient(fetchImpl = globalThis.fetch) {
    if (typeof fetchImpl !== 'function') throw new Error('Fetch is not available in this Node.js runtime.');

    async function withSession(server, callback) {
        const endpoint = NSE_ENDPOINTS[server];
        if (!endpoint) throw new Error('Unknown NSE MCP server.');
        const session = { id: null, protocolVersion: null, initialized: false };
        let requestId = 0;

        async function send(message) {
            const headers = {
                Accept: 'application/json, text/event-stream',
                'Content-Type': 'application/json'
            };
            if (session.id) headers['Mcp-Session-Id'] = session.id;
            if (session.initialized && session.protocolVersion) {
                headers['MCP-Protocol-Version'] = session.protocolVersion;
            }

            const response = await fetchImpl(endpoint, {
                method: 'POST',
                headers,
                body: JSON.stringify(message),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
            });
            if (!response.ok) {
                const detail = (await response.text().catch(() => '')).slice(0, 300);
                throw new Error(`NSE MCP HTTP ${response.status}: ${detail || response.statusText}`);
            }
            const responseSessionId = response.headers.get('mcp-session-id');
            if (responseSessionId) session.id = responseSessionId;
            return readJsonRpcResponse(response, message.id);
        }

        const initializeId = ++requestId;
        const initialized = await send({
            jsonrpc: '2.0',
            id: initializeId,
            method: 'initialize',
            params: {
                protocolVersion: MCP_PROTOCOL_VERSION,
                capabilities: {},
                clientInfo: { name: 'quantvity-personal-research', version: '1.0.0' }
            }
        });

        if (initialized?.error) {
            throw new Error(initialized.error.message || 'NSE MCP initialization failed.');
        }
        if (!initialized?.result?.protocolVersion) {
            throw new Error('NSE MCP did not return a negotiated protocol version.');
        }
        session.protocolVersion = initialized.result.protocolVersion;
        session.id = initialized.result.sessionId || session.id || null;
        session.initialized = true;

        await send({
            jsonrpc: '2.0',
            method: 'notifications/initialized',
            params: {}
        });

        try {
            return await callback({
                request: async (method, params = {}) => {
                    const id = ++requestId;
                    const message = await send({
                        jsonrpc: '2.0',
                        id,
                        method,
                        params
                    });
                    if (message?.error) {
                        throw new Error(message.error.message || 'NSE MCP request failed.');
                    }
                    if (!message || message.id !== id) {
                        throw new Error('NSE MCP returned an unexpected JSON-RPC response.');
                    }
                    return message.result;
                }
            });
        } finally {
            // The public NSE servers may be stateless. If they create a session,
            // request a graceful close without allowing cleanup errors to mask results.
            if (session.id) {
                try {
                    await fetchImpl(endpoint, {
                        method: 'DELETE',
                        headers: {
                            'Mcp-Session-Id': session.id,
                            'MCP-Protocol-Version': session.protocolVersion
                        },
                        signal: AbortSignal.timeout(2500)
                    });
                } catch { /* best-effort cleanup */ }
            }
        }
    }

    return {
        listTools: server => withSession(server, ({ request }) => request('tools/list', {})),
        callTool: (server, name, args) => withSession(server, async ({ request }) => {
            const response = await request('tools/call', {
                name,
                arguments: args || {}
            });
            if (response?.isError) {
                throw new Error(extractToolPayload(response)?.text || 'NSE MCP tool returned an error.');
            }
            return extractToolPayload(response);
        })
    };
}

function getNseResearchPolicy(env = process.env) {
    const enabled = env.NODE_ENV !== 'production' &&
        env.NSE_MCP_ENABLED === 'true' &&
        env.NSE_MCP_PERSONAL_RESEARCH_ONLY === 'true';

    return {
        enabled,
        mode: enabled ? 'PERSONAL_NONCOMMERCIAL_RESEARCH_ONLY' : 'DISABLED',
        reason: enabled
            ? 'NSE MCP is enabled for local personal research only. Data is not cached, redistributed, used for model training, used in strategy scores, or used to generate buy/sell recommendations.'
            : 'Enable only for local, personal, non-commercial research after reviewing NSE terms. This connector is intentionally disabled in production.'
    };
}

module.exports = {
    NSE_ENDPOINTS,
    createNseMcpClient,
    getNseResearchPolicy,
    extractToolPayload,
    readJsonRpcResponse
};
