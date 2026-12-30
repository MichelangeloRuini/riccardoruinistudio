const {
  HttpError, assertAllowedOrigin, assertMethod, parseJsonBody, rateLimitHash,
  requestSupabase, sendError, sendJson
} = require("../_lib/server");

module.exports = async function forgotPassword(req, res) {
  try {
    assertMethod(req, ["POST"]);
    assertAllowedOrigin(req);
    const body = parseJsonBody(req, 8 * 1024);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, "invalid_email", "Enter a valid email address.");
    }
    const limit = await requestSupabase("/rest/v1/rpc/check_project_inquiry_rate_limit", {
      method: "POST", serviceRole: true,
      body: { p_key_hash: rateLimitHash(req, "admin-password-recovery"), p_max_requests: 5, p_window_seconds: 900 },
      phase: "admin_recovery_rate_limit"
    });
    if (!limit.ok) throw new HttpError(500, "internal_error", "The request could not be completed. Please try again.");
    if (limit.data !== true) {
      res.setHeader("Retry-After", "900");
      throw new HttpError(429, "rate_limited", "Too many requests. Please try again later.");
    }
    const redirect = `${String(req.headers.origin).replace(/\/$/, "")}/online-cms/`;
    const result = await requestSupabase(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirect)}`, {
      method: "POST", body: { email }, phase: "admin_recovery_request", expectedStatuses: [400, 404, 422]
    });
    if (!result.ok && ![400, 404, 422].includes(result.status)) {
      throw new HttpError(500, "internal_error", "The request could not be completed. Please try again.");
    }
    sendJson(res, 200, { ok: true });
  } catch (error) { sendError(res, error); }
};
