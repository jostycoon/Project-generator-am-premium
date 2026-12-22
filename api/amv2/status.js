// api/amv2/status.js
const { sendJson } = require('../../lib/response');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { status: false, message: 'Method tidak diizinkan.' });
  }

  // fetch bawaan Node.js 18+ — cukup cek typeof
  const ready = typeof fetch === 'function';

  return sendJson(res, 200, {
    status: true,
    provider: 'alight-motion-direct',
    providerConfigured: ready,
    sendConfigured: ready,
    verifyConfigured: ready,
    message: ready
      ? 'Backend aktivasi AM Premium siap digunakan.'
      : 'Runtime tidak mendukung fetch. Pastikan Node.js 18+.'
  });
};
