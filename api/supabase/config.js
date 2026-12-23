"use strict";

const { readSupabaseConfig } = require("../../lib/supabase-auth");
const { sendJson } = require("../../lib/response");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, {
      status: false,
      message: "Method tidak diizinkan."
    });
  }

  const config = readSupabaseConfig();
  if (!config.ok) {
    return sendJson(res, 503, {
      status: false,
      code: "SUPABASE_NOT_CONFIGURED",
      message: config.message
    });
  }

  return sendJson(res, 200, {
    status: true,
    supabase: {
      url: config.url,
      publishableKey: config.publishableKey
    }
  });
};
