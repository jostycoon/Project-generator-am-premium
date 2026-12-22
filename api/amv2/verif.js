const response = await fetch("https://am-api-service.vercel.app/api/verify-link", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": "AUTH_VERIFY_API_KEY"
  },
  body: JSON.stringify({"email":"user@example.com","magicLink":"https://alightcreative.com/auth_action/?mode=signIn&oobCode=..."})
});
const data = await response.json();
console.log(data);

const { getProviderConfig, postProviderJson, sendJson } = require("../../lib/auth-provider");

const MAGIC_CODE_PARAM_NAMES = ["oobCode", "code", "token", "actionCode"];

function isPlausibleMagicCode(value) {
  return typeof value === "string" &&
    value.length >= 1 && value.length <= 2048 &&
    /^[A-Za-z0-9._~+\/=\-]+$/.test(value);
}

/**
 * Validate the shape of a pasted magic link. This only parses its format;
 * it never treats a parsed code as verified. The provider must still confirm
 * emailVerified/verified explicitly in its server response.
 */
function validateMagicLink(input, depth = 0) {
  if (typeof input !== "string") return { ok: false, reason: "not_text" };
  let value = input.trim();
  if (!value || value.length > 12000 || depth > 3) {
    return { ok: false, reason: "empty_or_too_long" };
  }

  // Some email clients copy the entire URL in percent-encoded form. Decode
  // only when the input itself looks like an encoded HTTP(S) URL.
  if (/^https?%3a%2f%2f/i.test(value)) {
    try { value = decodeURIComponent(value); }
    catch (_) { return { ok: false, reason: "invalid_encoding" }; }
  }

  // A raw provider action code is accepted as input, but is not verification.
  if (value.length >= 20 && isPlausibleMagicCode(value) && /[A-Za-z]/.test(value) && /\d/.test(value)) {
    return { ok: true, value, code: value, format: "raw_code" };
  }

  let url;
  try { url = new URL(value); }
  catch (_) { return { ok: false, reason: "invalid_url_or_code" }; }

  if (url.protocol !== "https:" || url.username || url.password) {
    return { ok: false, reason: "https_required" };
  }

  for (const name of MAGIC_CODE_PARAM_NAMES) {
    const code = url.searchParams.get(name);
    if (isPlausibleMagicCode(code)) {
      return { ok: true, value: url.toString(), code, format: "url_code" };
    }
  }

  // Support common email wrappers whose `link` parameter contains the actual
  // identity-provider URL. Keep the outer URL as the submitted value so the
  // configured provider receives exactly the link the user pasted.
  const nestedLink = url.searchParams.get("link");
  if (nestedLink) {
    const nested = validateMagicLink(nestedLink, depth + 1);
    if (nested.ok) {
      return { ok: true, value: url.toString(), code: nested.code, format: "wrapped_url" };
    }
  }

  return { ok: false, reason: "auth_code_missing" };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const magicLinkInput = typeof req.body?.magicLink === "string" ? req.body.magicLink.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { status: false, message: "Alamat email tidak valid." });
  }

  const linkValidation = validateMagicLink(magicLinkInput);
  if (!linkValidation.ok) {
    return sendJson(res, 400, {
      status: false,
      code: "MAGIC_LINK_INVALID",
      message: "Magic link tidak valid. Tempel tautan HTTPS yang memuat kode autentikasi atau kode yang diberikan penyedia."
    });
  }

  const config = getProviderConfig("AUTH_VERIFY_ENDPOINT", "AUTH_VERIFY_API_KEY");
  if (!config.ready) {
    return sendJson(res, 503, {
      status: false,
      code: "AUTH_VERIFY_PROVIDER_NOT_CONFIGURED",
      message: "Layanan verifikasi belum siap. Periksa AUTH_VERIFY_ENDPOINT, AUTH_VERIFY_API_KEY, dan AUTH_ALLOWED_HOSTS di Vercel."
    });
  }

  const result = await postProviderJson(config, { email, magicLink: linkValidation.value });
  if (!result.ok) {
    const status = result.code === "PROVIDER_TIMEOUT" ? 504 : 502;
    return sendJson(res, status, { status: false, code: result.code, message: result.message });
  }

  const providerAccepted = result.payload.status === true || result.payload.ok === true;
  if (!providerAccepted) {
    return sendJson(res, 502, {
      status: false,
      code: "AUTH_PROVIDER_RESPONSE_UNEXPECTED",
      message: "Format respons layanan verifikasi tidak sesuai kontrak integrasi."
    });
  }

  const emailVerified = result.payload.result?.emailVerified === true ||
    result.payload.emailVerified === true ||
    result.payload.result?.verified === true ||
    result.payload.verified === true;

  if (!emailVerified) {
    return sendJson(res, 401, {
      status: false,
      code: "EMAIL_NOT_VERIFIED",
      message: "Penyedia autentikasi belum mengonfirmasi bahwa email telah terverifikasi."
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: "Email berhasil diverifikasi oleh penyedia autentikasi.",
    result: { emailVerified: true }
  });
};

module.exports.validateMagicLink = validateMagicLink;
