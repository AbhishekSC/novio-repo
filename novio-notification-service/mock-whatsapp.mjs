/**
 * Local stand-in for InstaAlerts. Accepts the opt-in and RCM send calls the
 * WhatsappProvider makes, logs the request, and returns a success response.
 *
 *   node mock-whatsapp.mjs      # listens on :4545
 *
 * Then in .env:
 *   WHATSAPP_BASE_URL=http://localhost:4545
 *   WHATSAPP_OPTIN_BASE_URL=http://localhost:4545
 */
import { createServer } from 'node:http';

const PORT = 4545;

const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const ts = new Date().toISOString().slice(11, 19);
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = body;
    }
    console.log(`\n[${ts}] ${req.method} ${req.url}`);
    console.dir(parsed, { depth: 6 });

    res.setHeader('Content-Type', 'application/json');

    if (req.url === '/optin') {
      res.end(JSON.stringify({ status: 'success', action: 'optin', mobile: parsed?.mobile }));
      return;
    }
    if (req.url.startsWith('/services/rcm/sendMessage')) {
      res.end(JSON.stringify({ statusCode: '200', status: 'submitted', messageId: `mock-${Date.now()}` }));
      return;
    }
    // Kaleyra: POST /v1/{sid}/messages
    if (/\/v1\/[^/]+\/messages$/.test(req.url)) {
      res.end(JSON.stringify({ id: `mock-kaleyra-${Date.now()}`, status: 'success' }));
      return;
    }
    // MSG91: POST /api/v2/sendsms
    if (req.url.startsWith('/api/v2/sendsms')) {
      res.end(JSON.stringify({ type: 'success', message: `mock-msg91-${Date.now()}` }));
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'unknown endpoint' }));
  });
});

server.listen(PORT, () => console.log(`mock InstaAlerts listening on http://localhost:${PORT}`));
