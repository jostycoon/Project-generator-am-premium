// api/amv2/send.js
const { sendMagicLink } = require('../../lib/am-auth');
const { sendJson } = require('../../lib/supabase-config'); // helper respons JSON tetap dipakai

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { status: false, message: 'Method tidak diizinkan.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { status: false, message: 'Alamat email tidak valid.' });
  }

  const result = await sendMagicLink(email);

  if (!result.ok) {
    console.error('[AM SEND ERROR]', result.why);
    return sendJson(res, 502, {
      status: false,
      code: 'AM_SEND_FAILED',
      message: 'Gagal mengirim magic link. Coba lagi nanti.'
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: 'Magic link berhasil dikirim. Cek email kamu untuk verifikasi.'
  });
};
