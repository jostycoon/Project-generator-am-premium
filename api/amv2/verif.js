// api/amv2/verif.js
const { verifyAndActivate } = require('../../lib/am-auth');
const { sendJson } = require('../../lib/supabase-config');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { status: false, message: 'Method tidak diizinkan.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const magicLink = typeof req.body?.magicLink === 'string' ? req.body.magicLink.trim() : '';

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { status: false, message: 'Alamat email tidak valid.' });
  }

  if (!magicLink) {
    return sendJson(res, 400, { status: false, message: 'Magic link wajib diisi.' });
  }

  const result = await verifyAndActivate(email, magicLink);

  if (!result.ok) {
    console.error('[AM VERIFY ERROR]', result.why);
    return sendJson(res, 400, {
      status: false,
      code: 'AM_VERIFY_FAILED',
      message: result.why || 'Verifikasi gagal. Pastikan link yang dimasukkan benar.'
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: 'Premium Alight Motion berhasil diaktifkan!',
    data: result.data
  });
};
