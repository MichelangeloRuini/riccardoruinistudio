const {
  HttpError, assertAdmin, assertAllowedOrigin, assertMethod, parseJsonBody,
  requestSupabase, sendError, sendJson
} = require("../_lib/server");

module.exports = async function resetPassword(req, res) {
  try {
    assertMethod(req, ["POST"]);
    assertAllowedOrigin(req);
    const body = parseJsonBody(req, 16 * 1024);
    const token = typeof body.accessToken === "string" ? body.accessToken : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!token || token.length > 8192 || password.length < 8 || password.length > 1024) {
      throw new HttpError(400, "invalid_request", "Enter a valid password and use a valid reset link.");
    }
    const user = await requestSupabase("/auth/v1/user", {
      accessToken: token, phase: "admin_recovery_user", expectedStatuses: [401, 403]
    });
    if ([401, 403].includes(user.status) || (user.ok && (!user.data || !user.data.id))) {
      throw new HttpError(401, "invalid_link", "This reset link is invalid or has expired. Please request a new one.");
    }
    if (!user.ok) throw new HttpError(500, "internal_error", "The request could not be completed. Please try again.");
    if (!await assertAdmin(token, user.data.id)) {
      throw new HttpError(403, "admin_required", "This account is not authorized for the CMS.");
    }
    const result = await requestSupabase("/auth/v1/user", {
      method: "PUT", accessToken: token, body: { password }, phase: "admin_recovery_update", expectedStatuses: [400, 401, 403, 422]
    });
    if ([401, 403].includes(result.status)) throw new HttpError(401, "invalid_link", "This reset link is invalid or has expired. Please request a new one.");
    if ([400, 422].includes(result.status)) throw new HttpError(400, "invalid_password", "The password could not be accepted. Choose a different password and try again.");
    if (!result.ok) throw new HttpError(500, "internal_error", "The request could not be completed. Please try again.");
    sendJson(res, 200, { ok: true });
  } catch (error) { sendError(res, error); }
};
