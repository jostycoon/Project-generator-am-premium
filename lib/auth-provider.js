const MAX_PROVIDER_RESPONSE_BYTES = 16 * 1024;

function getAllowedHosts() {
  return (process.env.AUTH_ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

function getProviderConfig(endpointName, keyName) {
  const endpointValue = process.env[endpointName];
  const apiKey = process.env[keyName];
  const allowedHosts = getAllowedHosts();

  if (!endpointValue || !apiKey) {
    return { ready: false, reason: "missing_credentials" };
  }
  if (allowedHosts.length === 0) {
    return { ready: false, reason: "missing_host_allowlist" };
  }

  let endpoint;
  try {
    endpoint = new URL(endpointValue);
  } catch (_) {
    return { ready: false, reason: "invalid_endpoint" };
  }

  const hostname = endpoint.hostname.toLowerCase();
  if (
    endpoint.protocol !== "https:" ||
    (endpoint.port && endpoint.port !== "443") ||
    endpoint.username ||
    endpoint.password ||
    endpoint.hash ||
    !allowedHosts.includes(hostname)
  ) {
    return { ready: false, reason: "endpoint_not_allowed" };
  }

  return { ready: true, endpoint, apiKey };
}

async function postProviderJson(config, body) {
  let response;
  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "x-api-key": config.apiKey
      },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    return {
      ok: false,
      code: error.name === "TimeoutError" || error.name === "AbortError" ? "PROVIDER_TIMEOUT" : "PROVIDER_UNREACHABLE",
      message: error.name === "TimeoutError" || error.name === "AbortError"
        ? "Penyedia autentikasi melewati batas waktu."
        : "Tidak dapat menghubungi penyedia autentikasi."
    };
  }

catch (error) {
  const diagnostic = {
    name: error?.name || "UnknownError",
    causeCode: error?.cause?.code || "UNKNOWN",
    causeName: error?.cause?.name || "Unknown"
  };

  console.error(
    "[AUTH PROVIDER CONNECTION ERROR]",
    diagnostic
  );

  return {
    ok: false,
    code: "PROVIDER_UNREACHABLE",
    message: "Koneksi penyedia autentikasi gagal."
  };
}
  
  if (response.status >= 300 && response.status < 400) {
    return {
      ok: false,
      code: "PROVIDER_REDIRECT_REJECTED",
      message: "Penyedia autentikasi mengalihkan request. Gunakan endpoint HTTPS final secara langsung."
    };
  }

  let raw;
  try {
    raw = await response.text();
  } catch (_) {
    return { ok: false, code: "PROVIDER_RESPONSE_UNREADABLE", message: "Respons penyedia autentikasi tidak dapat dibaca." };
  }

  if (Buffer.byteLength(raw, "utf8") > MAX_PROVIDER_RESPONSE_BYTES) {
    return { ok: false, code: "PROVIDER_RESPONSE_TOO_LARGE", message: "Respons penyedia autentikasi terlalu besar." };
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (_) {
    return { ok: false, code: "PROVIDER_INVALID_JSON", message: "Penyedia autentikasi tidak mengirim JSON yang valid." };
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, code: "PROVIDER_INVALID_JSON", message: "Format JSON penyedia autentikasi tidak valid." };
  }

  if (!response.ok) {
    return {
      ok: false,
      code: "PROVIDER_REQUEST_REJECTED",
      message: typeof payload.message === "string" && payload.message.length <= 240
        ? payload.message
        : "Penyedia autentikasi menolak permintaan."
    };
  }

  return { ok: true, payload };
}

function sendJson(res, statusCode, body) {
  res.status(statusCode);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}

module.exports = { getProviderConfig, postProviderJson, sendJson };
