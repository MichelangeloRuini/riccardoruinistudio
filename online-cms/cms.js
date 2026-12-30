(() => {
  "use strict";

  const loginView = document.getElementById("loginView");
  const dashboardView = document.getElementById("dashboardView");
  const loginForm = document.getElementById("loginForm");
  const loginMessage = document.getElementById("loginMessage");
  const adminIdentity = document.getElementById("adminIdentity");
  const logoutButton = document.getElementById("logoutButton");
  const statusFilter = document.getElementById("statusFilter");
  const refreshButton = document.getElementById("refreshButton");
  const dashboardMessage = document.getElementById("dashboardMessage");
  const inquiriesBody = document.getElementById("inquiriesBody");
  const inquiryDialog = document.getElementById("inquiryDialog");
  const closeInquiry = document.getElementById("closeInquiry");
  const inquiryDetails = document.getElementById("inquiryDetails");
  const detailStatus = document.getElementById("detailStatus");
  const saveStatus = document.getElementById("saveStatus");
  const detailMessage = document.getElementById("detailMessage");
  const forgotView = document.getElementById("forgotView");
  const resetView = document.getElementById("resetView");
  const forgotForm = document.getElementById("forgotForm");
  const resetForm = document.getElementById("resetForm");
  const forgotMessage = document.getElementById("forgotMessage");
  const resetMessage = document.getElementById("resetMessage");
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const recoveryToken = hash.get("type") === "recovery" ? hash.get("access_token") : null;
  const recoveryError = hash.has("error") || hash.has("error_code");
  if (recoveryToken || recoveryError) history.replaceState(null, "", window.location.pathname);
  let activeInquiryId = null;

  async function request(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }

    if (!response.ok) {
      const error = new Error(payload.message || "The request could not be completed.");
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function showLogin(message = "") {
    dashboardView.hidden = true;
    forgotView.hidden = true;
    resetView.hidden = true;
    loginView.hidden = false;
    loginMessage.textContent = message;
    loginMessage.hidden = !message;
    loginForm.password.value = "";
  }

  function showDashboard(user) {
    loginView.hidden = true;
    forgotView.hidden = true;
    resetView.hidden = true;
    dashboardView.hidden = false;
    adminIdentity.textContent = user.email || "ADMIN";
  }

  function handleRequestError(error, target = dashboardMessage) {
    if (error.status === 401 || error.status === 403) {
      if (inquiryDialog.open) inquiryDialog.close();
      showLogin(error.message);
      return;
    }
    target.textContent = error.message;
    target.hidden = false;
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(date);
  }

  function addCell(row, value, className = "") {
    const cell = document.createElement("td");
    cell.textContent = value || "—";
    if (className) cell.className = className;
    row.appendChild(cell);
  }

  function renderInquiries(inquiries) {
    inquiriesBody.replaceChildren();
    if (inquiries.length === 0) {
      dashboardMessage.textContent = "NO INQUIRIES FOUND.";
      dashboardMessage.hidden = false;
      return;
    }

    dashboardMessage.hidden = true;
    inquiries.forEach(inquiry => {
      const row = document.createElement("tr");
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      row.setAttribute("aria-label", `Open inquiry from ${inquiry.name}`);
      addCell(row, formatDate(inquiry.created_at));
      addCell(row, inquiry.name);
      addCell(row, inquiry.company);
      addCell(row, inquiry.email);

      const statusCell = document.createElement("td");
      const status = document.createElement("span");
      status.className = "status-pill";
      status.textContent = String(inquiry.status || "").toUpperCase();
      statusCell.appendChild(status);
      row.appendChild(statusCell);

      row.addEventListener("click", () => openInquiry(inquiry.id));
      row.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openInquiry(inquiry.id);
        }
      });
      inquiriesBody.appendChild(row);
    });
  }

  async function loadInquiries() {
    dashboardMessage.textContent = "LOADING…";
    dashboardMessage.hidden = false;
    const query = statusFilter.value ? `?status=${encodeURIComponent(statusFilter.value)}` : "";
    try {
      const payload = await request(`/api/admin/inquiries${query}`);
      renderInquiries(payload.inquiries || []);
    } catch (error) {
      handleRequestError(error);
    }
  }

  function renderDetail(inquiry) {
    const fields = [
      ["DATE", formatDate(inquiry.created_at)],
      ["NAME", inquiry.name],
      ["COMPANY", inquiry.company],
      ["EMAIL", inquiry.email],
      ["SERVICE", inquiry.service],
      ["BUDGET", inquiry.budget],
      ["DESCRIPTION", inquiry.description]
    ];
    inquiryDetails.replaceChildren();
    fields.forEach(([label, value]) => {
      const term = document.createElement("dt");
      const definition = document.createElement("dd");
      term.textContent = label;
      definition.textContent = value || "—";
      inquiryDetails.append(term, definition);
    });
    detailStatus.value = inquiry.status;
  }

  async function openInquiry(id) {
    activeInquiryId = id;
    detailMessage.textContent = "LOADING…";
    detailMessage.hidden = false;
    if (!inquiryDialog.open) inquiryDialog.showModal();
    try {
      const payload = await request(`/api/admin/inquiries/${encodeURIComponent(id)}`);
      renderDetail(payload.inquiry);
      detailMessage.hidden = true;
    } catch (error) {
      handleRequestError(error, detailMessage);
    }
  }

  document.getElementById("forgotPasswordButton").addEventListener("click", () => {
    loginView.hidden = true;
    forgotView.hidden = false;
    forgotForm.email.value = loginForm.email.value;
    forgotMessage.hidden = true;
    forgotForm.email.focus();
  });
  document.querySelectorAll(".back-login").forEach(button => button.addEventListener("click", () => {
    resetForm.reset();
    showLogin();
  }));
  forgotForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = forgotForm.querySelector("button[type='submit']");
    button.disabled = true;
    forgotMessage.hidden = false;
    forgotMessage.textContent = "SENDING…";
    try {
      await request("/api/admin/forgot-password", { method: "POST", body: JSON.stringify({ email: forgotForm.email.value }) });
      forgotMessage.textContent = "IF AN ACCOUNT EXISTS FOR THIS EMAIL, A RESET LINK HAS BEEN SENT. CHECK YOUR INBOX.";
    } catch (error) {
      forgotMessage.textContent = error.message;
    } finally { button.disabled = false; }
  });
  resetForm.addEventListener("submit", async event => {
    event.preventDefault();
    resetMessage.hidden = false;
    if (resetForm.password.value !== resetForm.confirmation.value) {
      resetMessage.textContent = "PASSWORDS DO NOT MATCH.";
      return;
    }
    const button = resetForm.querySelector("button[type='submit']");
    button.disabled = true;
    resetMessage.textContent = "SAVING…";
    try {
      await request("/api/admin/reset-password", { method: "POST", body: JSON.stringify({ accessToken: recoveryToken, password: resetForm.password.value }) });
      resetForm.reset();
      showLogin("PASSWORD UPDATED. PLEASE LOG IN WITH YOUR NEW PASSWORD.");
    } catch (error) {
      resetMessage.textContent = error.message;
    } finally { button.disabled = false; }
  });

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    const submitButton = loginForm.querySelector("button[type='submit']");
    submitButton.disabled = true;
    loginMessage.textContent = "AUTHENTICATING…";
    loginMessage.hidden = false;

    try {
      const payload = await request("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({
          email: loginForm.email.value,
          password: loginForm.password.value
        })
      });
      loginForm.reset();
      showDashboard(payload.user);
      await loadInquiries();
    } catch (error) {
      loginMessage.textContent = error.message;
      loginMessage.hidden = false;
    } finally {
      submitButton.disabled = false;
    }
  });

  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
      await request("/api/admin/logout", { method: "POST" });
    } catch {
      // The local session is cleared in the UI even if the network is unavailable.
    } finally {
      logoutButton.disabled = false;
      showLogin();
    }
  });

  refreshButton.addEventListener("click", loadInquiries);
  statusFilter.addEventListener("change", loadInquiries);
  closeInquiry.addEventListener("click", () => inquiryDialog.close());

  saveStatus.addEventListener("click", async () => {
    if (!activeInquiryId) return;
    saveStatus.disabled = true;
    detailMessage.textContent = "SAVING…";
    detailMessage.hidden = false;
    try {
      const payload = await request(`/api/admin/inquiries/${encodeURIComponent(activeInquiryId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: detailStatus.value })
      });
      renderDetail(payload.inquiry);
      detailMessage.textContent = "STATUS SAVED.";
      detailMessage.hidden = false;
      await loadInquiries();
    } catch (error) {
      handleRequestError(error, detailMessage);
    } finally {
      saveStatus.disabled = false;
    }
  });

  if (recoveryToken) {
    loginView.hidden = true;
    resetView.hidden = false;
    resetForm.password.focus();
  } else if (recoveryError) {
    showLogin("THIS RESET LINK IS INVALID OR HAS EXPIRED. PLEASE REQUEST A NEW ONE.");
  } else request("/api/admin/session")
    .then(payload => {
      showDashboard(payload.user);
      return loadInquiries();
    })
    .catch(() => showLogin());
})();
