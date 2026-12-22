// api/amv2/status.js
const { sendJson } = require('../../lib/supabase-config');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { status: false, message: 'Method tidak diizinkan.' });
  }

  // Cek apakah library axios tersedia (dependency utama)
  let ready = false;
  try {
    require.resolve('axios');
    ready = true;
  } catch (_) {
    ready = false;
  }

  return sendJson(res, 200, {
    status: true,
    provider: 'alight-motion-direct',
    providerConfigured: ready,
    sendConfigured: ready,
    verifyConfigured: ready,
    message: ready
      ? 'Backend aktivasi AM Premium siap digunakan.'
      : 'Dependency axios belum terpasang. Jalankan npm install.'
  });
};
