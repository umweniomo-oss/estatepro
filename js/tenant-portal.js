
/* =========================================================
   ESTATEPRO — TENANT PORTAL
   TENANT DASHBOARD + IN-APP NOTIFICATIONS
   ESTATE INFORMATION + ESTATE RULES + MAP
   TENANT PAYMENT RECEIPT SUBMISSION
   DOCUMENT-LEVEL SUBMISSION HANDLER
   INLINE UPLOAD ERROR FEEDBACK
   PRESERVE UPLOADED FILES WHEN DATABASE SAVE FAILS
   ========================================================= */

(() => {
  "use strict";

  const db = window.supabaseClient;
  const RECEIPT_BUCKET = "tenant-payment-receipts";
  const MAX_RECEIPT_SIZE = 10 * 1024 * 1024;

  const ALLOWED_RECEIPT_TYPES = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  const ALLOWED_RECEIPT_EXTENSIONS = [
    "pdf", "jpg", "jpeg", "png", "webp"
  ];

  let user = null;
  let tenant = null;
  let tenancy = null;
  let unit = null;
  let property = null;
  let estate = null;
  let charges = [];
  let payments = [];
  let maintenance = [];
  let notifications = [];
  let paymentSubmissions = [];
  let activeTab = "overview";

  let receiptSubmitHandlerInstalled = false;
  let receiptSubmissionInProgress = false;

  const $ = (selector, root = document) => root.querySelector(selector);

  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  const money = (amount, currency = "NGN") => {
    const value = Number(amount || 0);

    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency,
        maximumFractionDigits: 2
      }).format(value);
    } catch {
      return `${currency} ${value.toLocaleString()}`;
    }
  };

  const date = value => {
    if (!value) return "Not provided";

    const parsed = new Date(value);

    return Number.isNaN(parsed.getTime())
      ? escapeHTML(value)
      : parsed.toLocaleDateString("en-NG", {
          day: "numeric",
          month: "short",
          year: "numeric"
        });
  };

  const todayISO = () => {
    const now = new Date();
    const local = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 10);
  };

  const notify = (message, type = "info") => {
    let box = $("#tenant-toast");

    if (!box) {
      box = document.createElement("div");
      box.id = "tenant-toast";
      document.body.appendChild(box);
    }

    box.textContent = message;
    box.className = `tenant-toast ${type} show`;

    setTimeout(() => box.classList.remove("show"), 5000);
  };

  function injectStyles() {
    if ($("#tenant-portal-styles")) return;

    const style = document.createElement("style");
    style.id = "tenant-portal-styles";

    style.textContent = `
      #tenant-portal {
        min-height: 100vh;
        background: #f4f6fb;
        color: #17233b;
        font-family: Inter, Arial, sans-serif;
        padding-bottom: 40px;
      }

      #tenant-portal * { box-sizing: border-box; }

      .tp-topbar {
        background: #101d35;
        color: white;
        padding: 18px 22px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }

      .tp-brand { font-size: 21px; font-weight: 800; }
      .tp-brand span { color: #69a8ff; }

      .tp-user {
        font-size: 13px;
        color: #d8e2f2;
      }

      .tp-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 24px 18px;
      }

      .tp-welcome {
        background: linear-gradient(120deg, #172c50, #245b91);
        color: white;
        border-radius: 18px;
        padding: 26px;
        margin-bottom: 22px;
      }

      .tp-welcome h1 {
        font-size: 25px;
        margin: 0 0 8px;
      }

      .tp-welcome p {
        color: #dbeafe;
        margin: 0;
        font-size: 14px;
      }

      .tp-stats {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 14px;
        margin-bottom: 22px;
      }

      .tp-card {
        background: white;
        border: 1px solid #e7ebf2;
        border-radius: 15px;
        padding: 18px;
        box-shadow: 0 3px 12px rgba(20, 40, 75, .035);
        min-width: 0;
      }

      .tp-stat-label {
        color: #718096;
        font-size: 12px;
        margin-bottom: 10px;
      }

      .tp-stat-value {
        font-size: 21px;
        font-weight: 800;
        overflow-wrap: anywhere;
      }

      .tp-nav {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        padding: 5px 0 14px;
        margin-bottom: 12px;
      }

      .tp-nav button {
        border: 1px solid #dce3ed;
        background: white;
        color: #42516a;
        padding: 11px 15px;
        border-radius: 10px;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
      }

      .tp-nav button.active {
        background: #17365f;
        color: white;
        border-color: #17365f;
      }

      .tp-section-title {
        font-size: 19px;
        font-weight: 800;
        margin: 4px 0 16px;
      }

      .tp-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 15px;
      }

      .tp-field-label {
        font-size: 12px;
        color: #718096;
        margin-bottom: 5px;
      }

      .tp-field-value {
        font-size: 14px;
        font-weight: 700;
        overflow-wrap: anywhere;
      }

      .tp-field { margin-bottom: 17px; }

      .tp-table-wrap {
        width: 100%;
        overflow-x: auto;
      }

      .tp-table {
        border-collapse: collapse;
        width: 100%;
        min-width: 600px;
        font-size: 13px;
      }

      .tp-table th, .tp-table td {
        padding: 13px 12px;
        border-bottom: 1px solid #edf0f5;
        text-align: left;
      }

      .tp-table th {
        color: #68758a;
        font-size: 11px;
        text-transform: uppercase;
        background: #f8fafd;
      }

      .tp-status {
        display: inline-block;
        border-radius: 30px;
        padding: 5px 9px;
        font-size: 11px;
        font-weight: 800;
        background: #edf2f7;
        color: #475569;
      }

      .tp-status.active,
      .tp-status.approved,
      .tp-status.confirmed,
      .tp-status.paid,
      .tp-status.read {
        background: #dcfce7;
        color: #166534;
      }

      .tp-status.pending,
      .tp-status.submitted,
      .tp-status.awaiting_signature,
      .tp-status.unread {
        background: #fef3c7;
        color: #92400e;
      }

      .tp-status.rejected,
      .tp-status.overdue {
        background: #fee2e2;
        color: #991b1b;
      }

      .tp-button {
        border: 0;
        border-radius: 9px;
        padding: 11px 15px;
        background: #1d4e89;
        color: white;
        font-weight: 700;
        cursor: pointer;
      }

      .tp-button.secondary {
        background: #e8eef7;
        color: #17365f;
      }

      .tp-button:disabled {
        opacity: .55;
        cursor: not-allowed;
      }

      .tp-input, .tp-select, .tp-textarea {
        display: block;
        width: 100%;
        max-width: 100%;
        padding: 12px;
        border: 1px solid #dce3ed;
        border-radius: 9px;
        font: inherit;
        font-size: 14px;
        background: white;
        margin: 6px 0 14px;
      }

      .tp-input[type="file"] {
        min-height: 46px;
        padding: 10px;
        font-size: 13px;
      }

      .tp-textarea { min-height: 110px; resize: vertical; }

      .tp-form label {
        display: block;
        font-size: 13px;
        font-weight: 700;
        color: #42516a;
      }

      .tp-empty {
        text-align: center;
        padding: 28px 15px;
        color: #718096;
        font-size: 14px;
      }

      .tp-notice {
        background: #eff6ff;
        border: 1px solid #dbeafe;
        border-radius: 11px;
        padding: 13px;
        color: #1e40af;
        font-size: 13px;
        margin-bottom: 15px;
      }

      .tenant-toast {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translate(-50%, 20px);
        background: #17233b;
        color: white;
        padding: 13px 18px;
        border-radius: 10px;
        opacity: 0;
        pointer-events: none;
        z-index: 99999;
        transition: .2s;
        max-width: 90%;
        font-size: 13px;
      }

      .tenant-toast.show {
        opacity: 1;
        transform: translate(-50%, 0);
      }

      .tenant-toast.error { background: #991b1b; }
      .tenant-toast.success { background: #166534; }

      .tp-estate-rules {
        white-space: pre-wrap;
        line-height: 1.8;
        font-size: 14px;
        color: #42516a;
        background: #f8fafd;
        border: 1px solid #e7ebf2;
        border-radius: 10px;
        padding: 16px;
        overflow-wrap: anywhere;
      }

      .tp-estate-map {
        width: 100%;
        height: 240px;
        border-radius: 12px;
        overflow: hidden;
        border: 1px solid #e2e8f0;
      }

      .tp-estate-map iframe {
        width: 100%;
        height: 100%;
        border: 0;
      }

      .tp-charge-card {
        border: 1px solid #e5eaf2;
        border-radius: 13px;
        padding: 16px;
        margin-bottom: 13px;
        background: #fff;
      }

      .tp-charge-heading {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }

      .tp-charge-name {
        font-weight: 800;
        font-size: 15px;
      }

      .tp-charge-description {
        color: #718096;
        font-size: 12px;
        margin-top: 5px;
      }

      .tp-charge-values {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin: 12px 0;
      }

      .tp-charge-value {
        background: #f8fafd;
        border-radius: 9px;
        padding: 10px;
        min-width: 0;
      }

      .tp-charge-value small {
        display: block;
        color: #718096;
        font-size: 11px;
        margin-bottom: 5px;
      }

      .tp-charge-value strong {
        font-size: 13px;
        overflow-wrap: anywhere;
      }

      .tp-receipt-details {
        border-top: 1px solid #edf0f5;
        margin-top: 14px;
        padding-top: 13px;
      }

      .tp-receipt-details summary {
        cursor: pointer;
        font-size: 13px;
        font-weight: 800;
        color: #1d4e89;
      }

      .tp-submission {
        border: 1px solid #e5eaf2;
        background: #f8fafd;
        border-radius: 9px;
        padding: 12px;
        margin-top: 10px;
      }

      .tp-submission-top {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        align-items: center;
        flex-wrap: wrap;
      }

      .tp-submission-meta {
        color: #64748b;
        font-size: 12px;
        line-height: 1.7;
        margin-top: 7px;
      }

      .tp-review-note {
        margin-top: 9px;
        padding: 10px;
        border-radius: 8px;
        background: #fff7ed;
        color: #9a3412;
        font-size: 12px;
        line-height: 1.6;
        overflow-wrap: anywhere;
      }

      .tp-upload-form {
        display: block;
        width: 100%;
        margin-top: 14px;
        padding: 14px;
        background: #f8fafd;
        border: 1px solid #e5eaf2;
        border-radius: 10px;
      }

      .tp-upload-form .tp-button {
        width: 100%;
        min-height: 46px;
        font-size: 14px;
      }

      .tp-upload-hint {
        color: #718096;
        font-size: 11px;
        line-height: 1.5;
        margin: -5px 0 12px;
      }

      .tp-receipt-feedback {
        display: block;
        width: 100%;
        padding: 12px;
        border-radius: 9px;
        margin: 12px 0;
        font-size: 13px;
        line-height: 1.6;
        overflow-wrap: anywhere;
      }

      .tp-receipt-feedback.error {
        color: #991b1b;
        background: #fef2f2;
        border: 1px solid #fecaca;
      }

      .tp-receipt-feedback.success {
        color: #166534;
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
      }

      .tp-receipt-feedback.info {
        color: #1e40af;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
      }

      @media(max-width: 800px) {
        .tp-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }

      @media(max-width: 560px) {
        .tp-container { padding: 16px 12px; }
        .tp-welcome { padding: 21px; }
        .tp-welcome h1 { font-size: 21px; }
        .tp-grid { grid-template-columns: 1fr; }
        .tp-stat-value { font-size: 18px; }
        .tp-card { padding: 15px; }
        .tp-charge-values { grid-template-columns: 1fr 1fr; }
      }
    `;

    document.head.appendChild(style);
  }

  async function loadTenantData() {
    const { data: tenantData, error: tenantError } = await db
      .from("tenants")
      .select("*")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (tenantError) throw tenantError;

    if (!tenantData) {
      throw new Error(
        "Your tenant profile could not be found. Please contact your estate administrator."
      );
    }

    tenant = tenantData;

    const { data: notificationData, error: notificationError } = await db
      .from("tenant_notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (notificationError) {
      console.warn("Tenant notifications:", notificationError);
      notifications = [];
    } else {
      notifications = notificationData || [];
    }

    const { data: tenancyData, error: tenancyError } = await db
      .from("tenancies")
      .select("*")
      .eq("tenant_id", tenant.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (tenancyError) throw tenancyError;

    tenancy = tenancyData;

    if (!tenancy) {
      charges = [];
      payments = [];
      maintenance = [];
      paymentSubmissions = [];
      unit = null;
      property = null;
      estate = null;
      return;
    }

    const results = await Promise.all([
      db.from("property_units")
        .select("*")
        .eq("id", tenancy.unit_id)
        .maybeSingle(),

      db.from("rent_charges")
        .select("*")
        .eq("tenancy_id", tenancy.id)
        .order("due_date", { ascending: false }),

      db.from("payments")
        .select("*")
        .eq("tenancy_id", tenancy.id)
        .order("payment_date", { ascending: false }),

      db.from("maintenance_requests")
        .select("*")
        .eq("unit_id", tenancy.unit_id)
        .eq("reported_by", user.id)
        .order("created_at", { ascending: false }),

      db.from("tenant_payment_submissions")
        .select("*")
        .eq("tenancy_id", tenancy.id)
        .order("created_at", { ascending: false })
    ]);

    const unitResult = results[0];

    if (unitResult.error) throw unitResult.error;

    unit = unitResult.data;

    charges = results[1].data || [];
    if (results[1].error) console.warn("Charges:", results[1].error);

    payments = results[2].data || [];
    if (results[2].error) console.warn("Payments:", results[2].error);

    maintenance = results[3].data || [];
    if (results[3].error) console.warn("Maintenance:", results[3].error);

    paymentSubmissions = results[4].data || [];

    if (results[4].error) {
      console.warn("Payment submissions:", results[4].error);
      paymentSubmissions = [];
    }

    property = null;
    estate = null;

    if (unit?.property_id) {
      const { data, error } = await db
        .from("properties")
        .select("*")
        .eq("id", unit.property_id)
        .maybeSingle();

      if (!error) property = data;
      else console.warn("Property:", error);
    }

    if (property?.estate_id) {
      const { data, error } = await db
        .from("estates")
        .select("*")
        .eq("id", property.estate_id)
        .maybeSingle();

      if (!error) estate = data;
      else console.warn("Estate:", error);
    }
  }

  function outstandingBalance() {
    return charges.reduce((total, charge) => {
      return total + chargeBalance(charge);
    }, 0);
  }

  function currency() {
    return tenancy?.currency_code || "NGN";
  }

  function chargeBalance(charge) {
    return Math.max(
      0,
      Number(charge.amount_due || 0) - Number(charge.amount_paid || 0)
    );
  }

  function submissionsForCharge(chargeId) {
    return paymentSubmissions.filter(
      submission => String(submission.rent_charge_id) === String(chargeId)
    );
  }

  function hasPendingSubmission(chargeId) {
    return submissionsForCharge(chargeId).some(
      submission => String(submission.status).toLowerCase() === "pending"
    );
  }

  function estateFullAddress() {
    if (!estate) return "Not provided";

    return [
      estate.address_line1,
      estate.address_line2,
      estate.city,
      estate.state,
      estate.country,
      estate.postal_code
    ].filter(Boolean).join(", ") || "Not provided";
  }

  function renderEstateInformation() {
    if (!estate) {
      return `
        <div class="tp-card">
          <h2 class="tp-section-title">My Estate</h2>
          <p class="tp-empty">
            Estate information is not available yet.
            Please contact management.
          </p>
        </div>`;
    }

    const latitude = Number(estate.latitude);
    const longitude = Number(estate.longitude);

    const hasCoordinates =
      estate.latitude !== null &&
      estate.latitude !== undefined &&
      estate.longitude !== null &&
      estate.longitude !== undefined &&
      estate.latitude !== "" &&
      estate.longitude !== "" &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180;

    return `
      <div class="tp-card">
        <h2 class="tp-section-title">My Estate</h2>

        <div class="tp-grid">
          ${field("Estate Name", estate.name)}
          ${field("Estate Code", estate.estate_code)}
          ${field("Full Estate Address", estateFullAddress())}
          ${field("City", estate.city)}
          ${field("State", estate.state)}
          ${field("Country", estate.country)}
        </div>

        ${estate.description ? `
          <div class="tp-field">
            <div class="tp-field-label">About This Estate</div>
            <div class="tp-field-value" style="font-weight:400;line-height:1.7">
              ${escapeHTML(estate.description)}
            </div>
          </div>
        ` : ""}

        <div style="border-top:1px solid #edf0f5;padding-top:16px;margin-top:8px">
          <h3 style="font-size:15px;margin:0 0 12px">
            Estate Rules and Regulations
          </h3>

          ${estate.rules ? `
            <div class="tp-estate-rules">${escapeHTML(estate.rules)}</div>
          ` : `
            <div class="tp-empty">
              Estate rules have not yet been provided by management.
            </div>
          `}
        </div>

        ${hasCoordinates ? `
          <div style="margin-top:20px">
            <h3 style="font-size:15px;margin:0 0 12px">
              Estate Location
            </h3>

            <div class="tp-estate-map">
              <iframe
                title="My Estate Location"
                src="https://www.google.com/maps?q=${latitude},${longitude}&z=15&output=embed"
                loading="lazy"
                referrerpolicy="no-referrer-when-downgrade"
                allowfullscreen>
              </iframe>
            </div>

            <p style="font-size:11px;color:#718096;margin-top:8px">
              Location of your estate
            </p>
          </div>
        ` : ""}
      </div>`;
  }

  function statusBadge(value) {
    const status = String(value || "unknown").toLowerCase();

    return `<span class="tp-status ${escapeHTML(status)}">${escapeHTML(
      status.replaceAll("_", " ")
    )}</span>`;
  }

  function field(label, value) {
    return `
      <div class="tp-field">
        <div class="tp-field-label">${escapeHTML(label)}</div>
        <div class="tp-field-value">${escapeHTML(value || "Not provided")}</div>
      </div>`;
  }

  function renderShell() {
    injectStyles();

    let root = $("#tenant-portal");

    if (!root) {
      root = document.createElement("div");
      root.id = "tenant-portal";
      document.body.appendChild(root);
    }

    const name = tenant?.full_name || user.email || "Tenant";

    root.innerHTML = `
      <header class="tp-topbar">
        <div class="tp-brand">
          ESTATE<span>PRO</span>
          <span style="font-size:10px;letter-spacing:1px;background:#e0efff;color:#17365f;padding:5px 8px;border-radius:20px;margin-left:7px;vertical-align:middle">
            TENANT
          </span>
        </div>

        <div class="tp-user">
          ${escapeHTML(name)}
          <button class="tp-button secondary" id="tp-logout" style="margin-left:10px;padding:8px 12px">
            Sign out
          </button>
        </div>
      </header>

      <main class="tp-container">
        <section class="tp-welcome">
          <h1>Welcome, ${escapeHTML(name.split(" ")[0])}</h1>
          <p>Your personal home for apartment information, rent, payments and maintenance.</p>
        </section>

        <div id="tp-content"></div>
      </main>
    `;

    $("#tp-logout").addEventListener("click", async () => {
      await db.auth.signOut();
      window.location.reload();
    });
  }

  function renderNavigation() {
    const unread = notifications.filter(n => !n.read_at).length;

    const tabs = [
      ["overview", "My Dashboard"],
      ["apartment", "My Apartment"],
      ["rent", "Rent & Charges"],
      ["agreement", "Lease Agreement"],
      ["maintenance", "Maintenance"],
      ["notifications", unread ? `Notifications (${unread})` : "Notifications"],
      ["profile", "My Profile"]
    ];

    return `
      <nav class="tp-nav">
        ${tabs.map(([id, label]) => `
          <button type="button" data-tab="${id}" class="${activeTab === id ? "active" : ""}">
            ${label}
          </button>
        `).join("")}
      </nav>
    `;
  }

  function renderOverview() {
    if (!tenancy) {
      return `
        <div class="tp-card">
          <h2 class="tp-section-title">No tenancy found</h2>
          <p>Your tenant profile exists, but no apartment tenancy is currently linked to it.</p>
          <p>Please contact your estate administrator.</p>
        </div>`;
    }

    const balance = outstandingBalance();
    const totalPaid = payments.reduce(
      (sum, p) => sum + Number(p.amount || 0), 0
    );

    const unread = notifications.filter(n => !n.read_at).length;

    const pendingReceipts = paymentSubmissions.filter(
      s => String(s.status).toLowerCase() === "pending"
    ).length;

    return `
      <div class="tp-stats">
        <div class="tp-card">
          <div class="tp-stat-label">Monthly Rent</div>
          <div class="tp-stat-value">${money(tenancy.monthly_rent, currency())}</div>
        </div>

        <div class="tp-card">
          <div class="tp-stat-label">Outstanding Balance</div>
          <div class="tp-stat-value">${money(balance, currency())}</div>
        </div>

        <div class="tp-card">
          <div class="tp-stat-label">Payments Recorded</div>
          <div class="tp-stat-value">${money(totalPaid, currency())}</div>
        </div>

        <div class="tp-card">
          <div class="tp-stat-label">Tenancy Status</div>
          <div class="tp-stat-value">${statusBadge(tenancy.status)}</div>
        </div>
      </div>

      ${pendingReceipts ? `
        <div class="tp-notice">
          You have ${pendingReceipts} payment receipt submission(s) awaiting management review.
        </div>
      ` : ""}

      <div class="tp-grid">
        <div class="tp-card">
          <h2 class="tp-section-title">My Apartment</h2>
          ${field("Estate", estate?.name)}
          ${field("Property", property?.property_name)}
          ${field("Unit", unit?.unit_code)}
          ${field("Estate Address", estateFullAddress())}
          <button type="button" class="tp-button" data-go="apartment">
            View Estate and Apartment Details
          </button>
        </div>

        <div class="tp-card">
          <h2 class="tp-section-title">My Lease</h2>
          ${field("Tenancy Start", date(tenancy.start_date))}
          ${field("Tenancy End", date(tenancy.end_date))}
          ${field("Agreement Status", tenancy.agreement_status)}
          ${field("Monthly Rent", money(tenancy.monthly_rent, currency()))}
          <button type="button" class="tp-button" data-go="agreement">View Lease Agreement</button>
        </div>
      </div>

      <div class="tp-card" style="margin-top:15px">
        <h2 class="tp-section-title">Recent Payments</h2>
        ${payments.length ? paymentTable(payments.slice(0, 5)) : '<div class="tp-empty">No payment records found yet.</div>'}
        <button type="button" class="tp-button secondary" data-go="rent">View All Rent & Payments</button>
      </div>

      <div class="tp-card" style="margin-top:15px">
        <h2 class="tp-section-title">Recent Maintenance Requests</h2>
        ${maintenance.length ? maintenanceTable(maintenance.slice(0, 4)) : '<div class="tp-empty">You have not submitted any maintenance requests.</div>'}
        <button type="button" class="tp-button secondary" data-go="maintenance">Open Maintenance</button>
      </div>

      <div class="tp-card" style="margin-top:15px">
        <h2 class="tp-section-title">Notifications</h2>
        <p>${unread ? `You have ${unread} unread notification(s).` : "You have no unread notifications."}</p>
        <button type="button" class="tp-button secondary" data-go="notifications">View Notifications</button>
      </div>
    `;
  }

  function renderApartment() {
    return `
      ${renderEstateInformation()}

      <div class="tp-card" style="margin-top:15px">
        <h2 class="tp-section-title">My Apartment Details</h2>

        <div class="tp-grid">
          ${field("Property Name", property?.property_name)}
          ${field("Property Type", property?.property_type)}
          ${field("Unit Number", unit?.unit_code)}
          ${field("Unit Type", unit?.unit_type)}
          ${field("Bedrooms", unit?.bedrooms)}
          ${field("Bathrooms", unit?.bathrooms)}
          ${field("Floor", unit?.floor_label)}
          ${field("Size (sqm)", unit?.size_sqm)}
          ${field("Monthly Rent", money(tenancy?.monthly_rent, currency()))}
          ${field("Tenancy Status", tenancy?.status)}
          ${field("Start Date", date(tenancy?.start_date))}
          ${field("End Date", date(tenancy?.end_date))}
        </div>

        <div class="tp-notice">
          Your apartment is linked to the estate shown above.
          Contact management if any of these details are incorrect.
        </div>
      </div>`;
  }

  function paymentTable(rows) {
    return `
      <div class="tp-table-wrap">
        <table class="tp-table">
          <thead>
            <tr>
              <th>Receipt</th>
              <th>Date</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            ${rows.map(p => `
              <tr>
                <td>${escapeHTML(p.receipt_number || "—")}</td>
                <td>${date(p.payment_date)}</td>
                <td>${money(p.amount, p.currency_code || currency())}</td>
                <td>${escapeHTML(p.payment_method || "—")}</td>
                <td>${statusBadge(p.status)}</td>
                <td>
                  <button type="button" class="tp-button secondary"
                    data-tenant-receipt="${escapeHTML(p.id)}"
                    style="padding:7px 10px;font-size:11px">
                    View Receipt
                  </button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>`;
  }

  function openTenantReceipt(paymentId) {
    const payment = payments.find(p => p.id === paymentId);

    if (!payment || !tenancy || payment.tenancy_id !== tenancy.id) {
      notify("This payment receipt is not available.", "error");
      return;
    }

    const method = String(payment.payment_method || "Other")
      .replaceAll("_", " ")
      .replace(/\b\w/g, letter => letter.toUpperCase());

    const modal = document.createElement("div");
    modal.id = "tpReceiptModal";
    modal.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(10,18,32,.82);overflow-y:auto;padding:20px 12px;";

    modal.innerHTML = `
      <div class="tp-receipt-actions" style="display:flex;justify-content:center;gap:10px;margin:0 auto 14px;max-width:760px">
        <button class="tp-button" type="button" id="tpReceiptPrint">Print / Save PDF</button>
        <button class="tp-button secondary" type="button" id="tpReceiptClose">Close</button>
      </div>

      <article class="tp-receipt-paper" style="background:#fff;color:#172033;max-width:760px;margin:0 auto;padding:38px;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.25)">
        <div style="color:#173b70;font-weight:800;letter-spacing:2px;font-size:20px;text-align:center">ESTATEPRO</div>
        <h2 style="text-align:center;margin:20px 0 5px">PAYMENT RECEIPT</h2>
        <p style="text-align:center;color:#64748b">Payment record</p>

        <table style="width:100%;border-collapse:collapse;margin-top:28px">
          <tbody>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Receipt Number</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(payment.receipt_number || "Not assigned")}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Received From</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(tenant?.full_name || user.email || "Tenant")}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Estate</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(estate?.name || "—")}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Property</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(property?.property_name || "—")}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Unit</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(unit?.unit_code || "—")}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Payment Date</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${date(payment.payment_date)}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Payment Method</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(method)}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Payment Reference</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(payment.payment_reference || "—")}</td></tr>
            <tr><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;color:#64748b">Payment Status</td><td style="padding:12px 8px;border-bottom:1px solid #e5eaf1;text-align:right;font-weight:600">${escapeHTML(payment.status || "Recorded")}</td></tr>
          </tbody>
        </table>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:25px;padding:18px;background:#f1f5f9;border-radius:8px">
          <span>AMOUNT RECEIVED</span>
          <strong style="font-size:23px;color:#173b70">${money(payment.amount, payment.currency_code || currency())}</strong>
        </div>

        <p style="margin:24px 0 0;text-align:center;color:#718096;font-size:12px">Please keep this receipt for your records.</p>
      </article>`;

    document.querySelector("#tpReceiptModal")?.remove();
    document.body.appendChild(modal);

    modal.querySelector("#tpReceiptPrint").addEventListener("click", () => {
      const printStyle = document.createElement("style");
      printStyle.id = "tpReceiptPrintStyle";

      printStyle.textContent = `
        @media print {
          body * { visibility: hidden !important; }
          #tpReceiptModal, #tpReceiptModal * { visibility: visible !important; }
          #tpReceiptModal { position:absolute !important; inset:0 !important; padding:0 !important; background:#fff !important; }
          #tpReceiptModal .tp-receipt-actions { display:none !important; }
          #tpReceiptModal .tp-receipt-paper { box-shadow:none !important; border-radius:0 !important; max-width:none !important; }
        }`;

      document.head.appendChild(printStyle);
      window.print();
      setTimeout(() => printStyle.remove(), 1000);
    });

    modal.querySelector("#tpReceiptClose").addEventListener("click", () => modal.remove());

    modal.addEventListener("click", event => {
      if (event.target === modal) modal.remove();
    });
  }

  async function viewPaymentSubmission(submissionId) {
    const submission = paymentSubmissions.find(s => s.id === submissionId);

    if (!submission || submission.tenancy_id !== tenancy?.id) {
      notify("This submitted receipt is not available.", "error");
      return;
    }

    try {
      const { data, error } = await db.storage
        .from(RECEIPT_BUCKET)
        .createSignedUrl(submission.storage_path, 300);

      if (error) throw error;

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");

    } catch (error) {
      console.error("View submitted payment receipt:", error);
      notify("Unable to open this uploaded receipt.", "error");
    }
  }

  function renderChargeSubmissions(charge) {
    const submissions = submissionsForCharge(charge.id);

    if (!submissions.length) {
      return `<p class="tp-upload-hint">No receipt has been submitted for this charge.</p>`;
    }

    return submissions.map(submission => `
      <div class="tp-submission">
        <div class="tp-submission-top">
          <strong style="font-size:13px">
            ${money(submission.amount_claimed, charge.currency_code || currency())}
          </strong>
          ${statusBadge(submission.status)}
        </div>

        <div class="tp-submission-meta">
          Submitted: ${date(submission.created_at)}<br>
          Payment date: ${date(submission.payment_date)}<br>
          Reference: ${escapeHTML(submission.payment_reference || "Not provided")}<br>
          File: ${escapeHTML(submission.original_filename || "Uploaded receipt")}
        </div>

        ${submission.notes ? `
          <div class="tp-submission-meta">
            Your note: ${escapeHTML(submission.notes)}
          </div>
        ` : ""}

        ${submission.review_note ? `
          <div class="tp-review-note">
            <strong>Management feedback:</strong><br>
            ${escapeHTML(submission.review_note)}
          </div>
        ` : ""}

        <button
          type="button"
          class="tp-button secondary"
          data-view-payment-submission="${escapeHTML(submission.id)}"
          style="margin-top:10px;padding:8px 11px;font-size:11px">
          View Submitted Receipt
        </button>
      </div>
    `).join("");
  }

  function renderChargeUploadForm(charge, balance) {
    if (balance <= 0) {
      return `
        <div class="tp-notice" style="margin-top:12px;margin-bottom:0">
          This charge has no outstanding balance.
        </div>`;
    }

    if (hasPendingSubmission(charge.id)) {
      return `
        <div class="tp-notice" style="margin-top:12px;margin-bottom:0">
          A receipt for this charge is awaiting management review.
          Please wait for the review before submitting another receipt.
        </div>`;
    }

    return `
      <form
        class="tp-upload-form tp-form"
        data-payment-submission-form
        data-charge-id="${escapeHTML(charge.id)}"
        novalidate>

        <strong style="font-size:13px;display:block;margin-bottom:12px">
          Submit proof of payment
        </strong>

        <div data-receipt-feedback aria-live="polite"></div>

        <label>Amount you paid</label>
        <input
          class="tp-input"
          name="amount_claimed"
          type="number"
          min="0.01"
          max="${balance}"
          step="0.01"
          required
          placeholder="Enter amount paid">

        <label>Date of payment</label>
        <input
          class="tp-input"
          name="payment_date"
          type="date"
          max="${todayISO()}"
          value="${todayISO()}"
          required>

        <label>Payment reference (optional)</label>
        <input
          class="tp-input"
          name="payment_reference"
          type="text"
          maxlength="150"
          placeholder="Bank transfer reference">

        <label>Upload bank receipt or payment evidence</label>
        <input
          class="tp-input"
          name="receipt_file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          required>

        <div class="tp-upload-hint">
          Accepted formats: PDF, JPG, PNG or WebP. Maximum size: 10 MB.
        </div>

        <label>Additional note (optional)</label>
        <textarea
          class="tp-textarea"
          name="notes"
          maxlength="1000"
          placeholder="Add any information management should know"></textarea>

        <button class="tp-button" type="submit">
          Submit Payment Receipt
        </button>
      </form>`;
  }

  function chargeTable(rows) {
    return rows.map(charge => {
      const due = Number(charge.amount_due || 0);
      const paid = Number(charge.amount_paid || 0);
      const balance = Math.max(0, due - paid);
      const submissions = submissionsForCharge(charge.id);

      return `
        <article class="tp-charge-card">
          <div class="tp-charge-heading">
            <div>
              <div class="tp-charge-name">
                ${escapeHTML(charge.charge_type || "Charge")}
              </div>

              <div class="tp-charge-description">
                ${escapeHTML(charge.description || "No description provided")}
              </div>
            </div>

            ${statusBadge(charge.status)}
          </div>

          <div class="tp-charge-values">
            <div class="tp-charge-value">
              <small>Amount Due</small>
              <strong>${money(due, charge.currency_code || currency())}</strong>
            </div>

            <div class="tp-charge-value">
              <small>Amount Paid</small>
              <strong>${money(paid, charge.currency_code || currency())}</strong>
            </div>

            <div class="tp-charge-value">
              <small>Outstanding</small>
              <strong>${money(balance, charge.currency_code || currency())}</strong>
            </div>
          </div>

          <div style="font-size:12px;color:#718096">
            Due date: ${date(charge.due_date)}
          </div>

          <details class="tp-receipt-details">
            <summary>
              Previous Payment Receipts (${submissions.length})
            </summary>

            ${renderChargeSubmissions(charge)}
          </details>

          <div style="margin-top:14px">
            ${renderChargeUploadForm(charge, balance)}
          </div>
        </article>`;
    }).join("");
  }

  function renderRent() {
    const pendingCount = paymentSubmissions.filter(
      s => String(s.status).toLowerCase() === "pending"
    ).length;

    return `
      <div class="tp-stats">
        <div class="tp-card">
          <div class="tp-stat-label">Monthly Rent</div>
          <div class="tp-stat-value">${money(tenancy?.monthly_rent, currency())}</div>
        </div>

        <div class="tp-card">
          <div class="tp-stat-label">Outstanding Charges</div>
          <div class="tp-stat-value">${money(outstandingBalance(), currency())}</div>
        </div>

        <div class="tp-card">
          <div class="tp-stat-label">Total Payments</div>
          <div class="tp-stat-value">${money(
            payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
            currency()
          )}</div>
        </div>

        <div class="tp-card">
          <div class="tp-stat-label">Receipts Awaiting Review</div>
          <div class="tp-stat-value">${pendingCount}</div>
        </div>
      </div>

      <div class="tp-notice">
        When you upload a payment receipt, management will review it.
        Your outstanding balance changes only after management confirms
        and records the payment.
      </div>

      <div class="tp-card" style="margin-bottom:15px">
        <h2 class="tp-section-title">Rent and Other Charges</h2>
        ${charges.length ? chargeTable(charges) : '<div class="tp-empty">No rent or charge records are available yet.</div>'}
      </div>

      <div class="tp-card">
        <h2 class="tp-section-title">Payment History and Receipts</h2>
        ${payments.length ? paymentTable(payments) : '<div class="tp-empty">No payments have been recorded yet.</div>'}
      </div>
    `;
  }

  /*
   * Display a message inside the receipt form.
   * This remains visible even if the toast is missed.
   */
  function showReceiptFormFeedback(form, message, type = "error") {
    if (!form) return;

    let feedback = form.querySelector("[data-receipt-feedback]");

    if (!feedback) {
      feedback = document.createElement("div");
      feedback.setAttribute("data-receipt-feedback", "");
      feedback.setAttribute("aria-live", "polite");

      const heading = form.querySelector("strong");

      if (heading) {
        heading.insertAdjacentElement("afterend", feedback);
      } else {
        form.prepend(feedback);
      }
    }

    feedback.className = `tp-receipt-feedback ${type}`;
    feedback.textContent = message;
  }

  /*
   * PAYMENT RECEIPT SUBMISSION
   *
   * Uploads the evidence and saves a pending submission.
   * It does not create a payment or reduce the charge balance.
   */
  async function submitPaymentReceipt(event, formOverride = null) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    const form = formOverride ||
      (event?.target?.closest
        ? event.target.closest("form[data-payment-submission-form]")
        : null);

    if (!form || !form.matches("form[data-payment-submission-form]")) {
      notify("The payment form could not be identified. Please try again.", "error");
      return;
    }

    if (receiptSubmissionInProgress) {
      showReceiptFormFeedback(
        form,
        "A receipt submission is already in progress. Please wait.",
        "info"
      );
      return;
    }

    const button = form.querySelector('button[type="submit"]');

    if (!button || button.disabled) return;

    const chargeId = form.dataset.chargeId;
    const charge = charges.find(c => String(c.id) === String(chargeId));

    if (!user || !tenant || !tenancy || !charge) {
      showReceiptFormFeedback(
        form,
        "The selected charge could not be verified. Refresh the page and try again.",
        "error"
      );
      return;
    }

    if (
      !tenancy.organization_id ||
      !tenancy.id ||
      !tenant.id ||
      !charge.id
    ) {
      showReceiptFormFeedback(
        form,
        "Your tenancy information is incomplete. Please contact management.",
        "error"
      );
      return;
    }

    if (hasPendingSubmission(charge.id)) {
      showReceiptFormFeedback(
        form,
        "A receipt for this charge is already awaiting management review.",
        "error"
      );
      return;
    }

    const formData = new FormData(form);

    const amountClaimed = Number(formData.get("amount_claimed"));
    const paymentDate = String(formData.get("payment_date") || "");
    const paymentReference = String(
      formData.get("payment_reference") || ""
    ).trim();

    const notes = String(formData.get("notes") || "").trim();
    const file = formData.get("receipt_file");
    const balance = chargeBalance(charge);

    if (!Number.isFinite(amountClaimed) || amountClaimed <= 0) {
      showReceiptFormFeedback(form, "Enter a valid amount paid.", "error");
      return;
    }

    if (amountClaimed > balance) {
      showReceiptFormFeedback(
        form,
        "The amount cannot exceed the outstanding balance for this charge.",
        "error"
      );
      return;
    }

    if (!paymentDate || paymentDate > todayISO()) {
      showReceiptFormFeedback(
        form,
        "Please enter a valid payment date.",
        "error"
      );
      return;
    }

    if (
      !file ||
      typeof file !== "object" ||
      !file.size ||
      !file.name
    ) {
      showReceiptFormFeedback(
        form,
        "Please select your payment receipt before submitting.",
        "error"
      );
      return;
    }

    const extension = String(file.name)
      .split(".")
      .pop()
      .toLowerCase();

    const validType = ALLOWED_RECEIPT_TYPES.includes(file.type);
    const validExtension = ALLOWED_RECEIPT_EXTENSIONS.includes(extension);

    if (!validType && !validExtension) {
      showReceiptFormFeedback(
        form,
        "Please upload a PDF, JPG, PNG or WebP file.",
        "error"
      );
      return;
    }

    if (file.size > MAX_RECEIPT_SIZE) {
      showReceiptFormFeedback(
        form,
        "Your receipt must not exceed 10 MB.",
        "error"
      );
      return;
    }

    const mimeByExtension = {
      pdf: "application/pdf",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp"
    };

    const contentType = file.type || mimeByExtension[extension];

    const originalText = button.textContent;

    let uploadedPath = null;
    let submissionSaved = false;

    receiptSubmissionInProgress = true;
    button.disabled = true;
    button.textContent = "Uploading receipt...";

    try {
      showReceiptFormFeedback(
        form,
        "Uploading your receipt. Please keep this page open until the submission finishes.",
        "info"
      );

      console.log("EstatePro: Starting receipt upload.", {
        chargeId,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type
      });

      const safeName = String(file.name || "payment-receipt")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(-120);

      uploadedPath = [
        tenancy.organization_id,
        tenancy.id,
        tenant.id,
        charge.id,
        `${Date.now()}_${safeName}`
      ].join("/");

      const { error: uploadError } = await db.storage
        .from(RECEIPT_BUCKET)
        .upload(uploadedPath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType
        });

      if (uploadError) {
        throw new Error(
          "Receipt file upload failed: " + uploadError.message
        );
      }

      console.log("EstatePro: Receipt file uploaded. Saving submission.");

      showReceiptFormFeedback(
        form,
        "File uploaded. Saving your payment details...",
        "info"
      );

      const submissionPayload = {
        organization_id: tenancy.organization_id,
        tenancy_id: tenancy.id,
        tenant_id: tenant.id,
        rent_charge_id: charge.id,
        submitted_by: user.id,
        amount_claimed: amountClaimed,
        payment_date: paymentDate,
        payment_reference: paymentReference || null,
        notes: notes || null,
        storage_path: uploadedPath,
        original_filename: file.name,
        status: "pending"
      };

      const { data: savedSubmission, error: insertError } = await db
        .from("tenant_payment_submissions")
        .insert(submissionPayload)
        .select("*")
        .single();

      if (insertError) {
        throw new Error(
          "Your receipt file uploaded successfully, but the payment submission could not be saved. " +
          "The uploaded file has been retained. Database message: " +
          insertError.message
        );
      }

      submissionSaved = true;

      if (savedSubmission) {
        paymentSubmissions.unshift(savedSubmission);
      }

      console.log("EstatePro: Payment submission saved.", savedSubmission);

      showReceiptFormFeedback(
        form,
        "Your payment receipt has been submitted successfully. It is now awaiting management review. Your outstanding balance will change only after management records the payment.",
        "success"
      );

      notify(
        "Payment receipt submitted. Awaiting management review.",
        "success"
      );

      /*
       * Refresh records after successful insertion.
       * If refresh fails, retain the locally saved submission.
       */
      try {
        await loadTenantData();
      } catch (refreshError) {
        console.warn(
          "Receipt saved, but tenant data refresh failed:",
          refreshError
        );
      }

      activeTab = "rent";
      render();

    } catch (error) {
      console.error("Payment receipt submission:", error);

      /*
       * Do not automatically delete the uploaded file.
       * If the database insert failed, the retained file helps
       * diagnose the issue and prevents unnecessary evidence loss.
       */
      const message = error?.message ||
        "An unexpected error occurred while submitting your receipt.";

      showReceiptFormFeedback(
        form,
        message,
        "error"
      );

      notify(message, "error");

    } finally {
      receiptSubmissionInProgress = false;

      if (button.isConnected) {
        button.disabled = false;
        button.textContent = originalText;
      }
    }
  }

  /*
   * Install one document-level capture handler.
   * This handles dynamically rendered receipt forms and prevents
   * ordinary page-level submit handlers from processing them.
   */
  function installReceiptSubmitHandler() {
    if (receiptSubmitHandlerInstalled) return;

    document.addEventListener("submit", event => {
      const target = event.target;

      if (
        !target ||
        !target.matches ||
        !target.matches("form[data-payment-submission-form]")
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      console.log("EstatePro: Document-level receipt submit handler received event.");

      submitPaymentReceipt(event, target);
    }, true);

    receiptSubmitHandlerInstalled = true;
  }

  function renderAgreement() {
    if (!tenancy) return '<div class="tp-card">No tenancy record found.</div>';

    const status = tenancy.agreement_status || "not_started";
    const draft = tenancy.agreement_draft_text || "";

    return `
      <div class="tp-card">
        <h2 class="tp-section-title">My Lease Agreement</h2>

        <div class="tp-notice">
          Upload your signed lease agreement here. Your estate administrator will review it and update its approval status.
        </div>

        <div class="tp-grid">
          ${field("Agreement Status", status)}
          ${field("Submitted On", date(tenancy.agreement_submitted_at))}
          ${field("Tenancy Start", date(tenancy.start_date))}
          ${field("Tenancy End", date(tenancy.end_date))}
        </div>

        ${tenancy.agreement_rejection_reason ? `
          <div class="tp-notice" style="background:#fff1f2;color:#9f1239;border-color:#fecdd3">
            <strong>Administrator's feedback:</strong><br>
            ${escapeHTML(tenancy.agreement_rejection_reason)}
          </div>` : ""}

        ${draft ? `
          <div class="tp-field">
            <div class="tp-field-label">Agreement prepared by management</div>
            <div style="white-space:pre-wrap;background:#f8fafc;border:1px solid #e2e8f0;padding:16px;border-radius:10px;max-height:350px;overflow:auto;font-size:13px">${escapeHTML(draft)}</div>
          </div>` : `
          <p>No agreement draft has been made available yet. Please contact management.</p>
        `}

        ${tenancy.signed_agreement_url ? `
          <button type="button" class="tp-button secondary" id="tp-view-signed">View Uploaded Signed Agreement</button>
        ` : ""}

        <form id="tp-agreement-form" class="tp-form" style="margin-top:22px">
          <label for="tp-agreement-file">Upload signed lease agreement (PDF or image)</label>
          <input class="tp-input" id="tp-agreement-file" type="file" accept=".pdf,.png,.jpg,.jpeg" required>
          <button class="tp-button" id="tp-agreement-submit" type="submit">Upload Signed Agreement</button>
        </form>
      </div>`;
  }

  function maintenanceTable(rows) {
    return `
      <div class="tp-table-wrap">
        <table class="tp-table">
          <thead>
            <tr>
              <th>Request</th>
              <th>Category</th>
              <th>Date</th>
              <th>Priority</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${escapeHTML(r.title || "Maintenance request")}</td>
                <td>${escapeHTML(r.category || "—")}</td>
                <td>${date(r.created_at)}</td>
                <td>${escapeHTML(r.priority || "Normal")}</td>
                <td>${statusBadge(r.status)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>`;
  }

  function renderMaintenance() {
    return `
      <div class="tp-card" style="margin-bottom:15px">
        <h2 class="tp-section-title">Submit a Maintenance Request</h2>

        ${tenancy?.status !== "active" ? `
          <div class="tp-notice">
            Your tenancy must be active before you can submit a maintenance request. Please contact management.
          </div>
        ` : `
          <form id="tp-maintenance-form" class="tp-form">
            <label>Request Title</label>
            <input class="tp-input" name="title" required maxlength="150" placeholder="e.g. Leaking kitchen tap">

            <label>Category</label>
            <select class="tp-select" name="category" required>
              <option value="">Select category</option>
              <option value="Plumbing">Plumbing</option>
              <option value="Electrical">Electrical</option>
              <option value="Building">Building / Structural</option>
              <option value="Security">Security</option>
              <option value="Cleaning">Cleaning</option>
              <option value="Other">Other</option>
            </select>

            <label>Priority</label>
            <select class="tp-select" name="priority">
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>

            <label>Describe the problem</label>
            <textarea class="tp-textarea" name="description" required placeholder="Explain what happened and where..."></textarea>

            <button class="tp-button" type="submit">Submit Maintenance Request</button>
          </form>
        `}
      </div>

      <div class="tp-card">
        <h2 class="tp-section-title">My Maintenance Requests</h2>
        ${maintenance.length ? maintenanceTable(maintenance) : '<div class="tp-empty">No maintenance requests submitted yet.</div>'}
      </div>
    `;
  }

  function renderNotifications() {
    if (!notifications.length) {
      return `
        <div class="tp-card">
          <h2 class="tp-section-title">Notifications</h2>
          <div class="tp-empty">
            You're all caught up. Important updates about your rent, payments, lease and maintenance will appear here.
          </div>
        </div>`;
    }

    return `
      <div class="tp-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <h2 class="tp-section-title" style="margin:4px 0 14px">Notifications</h2>
          <span class="tp-status">
            ${notifications.filter(n => !n.read_at).length} unread
          </span>
        </div>

        <div style="display:grid;gap:10px">
          ${notifications.map(n => `
            <article style="
              border:1px solid #e5eaf2;
              border-left:4px solid ${n.read_at ? "#cbd5e1" : "#2563eb"};
              background:${n.read_at ? "#fff" : "#f5f9ff"};
              border-radius:11px;
              padding:14px
            ">
              <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap">
                <div style="font-weight:800;font-size:14px">${escapeHTML(n.title)}</div>
                ${statusBadge(n.read_at ? "read" : "unread")}
              </div>

              <div style="font-size:13px;color:#526176;line-height:1.55;margin:8px 0">
                ${escapeHTML(n.message)}
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <span style="font-size:11px;color:#718096">
                  ${date(n.created_at)} · ${escapeHTML(n.category || "general")}
                </span>

                ${n.read_at ? "" : `
                  <button
                    type="button"
                    class="tp-button secondary"
                    data-read-notification="${escapeHTML(n.id)}"
                    style="padding:7px 10px;font-size:11px"
                  >
                    Mark as read
                  </button>
                `}
              </div>
            </article>
          `).join("")}
        </div>
      </div>`;
  }

  async function markNotificationRead(id) {
    const { error } = await db
      .from("tenant_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Mark notification read:", error);
      notify("Could not update this notification.", "error");
      return;
    }

    notifications = notifications.map(n =>
      n.id === id ? { ...n, read_at: new Date().toISOString() } : n
    );

    render();
  }

  function renderProfile() {
    return `
      <div class="tp-card">
        <h2 class="tp-section-title">My Personal Information</h2>

        <div class="tp-grid">
          ${field("Full Name", tenant?.full_name)}
          ${field("Email Address", tenant?.email || user.email)}
          ${field("Phone Number", tenant?.phone)}
          ${field("Date of Birth", date(tenant?.date_of_birth))}
          ${field("Address", tenant?.address)}
          ${field("Emergency Contact", tenant?.emergency_contact_name)}
          ${field("Emergency Contact Phone", tenant?.emergency_contact_phone)}
          ${field("Tenant Account Status", tenant?.status)}
        </div>

        <div class="tp-notice">
          To update your personal information, please contact your estate administrator.
        </div>
      </div>`;
  }

  function render() {
    const content = $("#tp-content");
    if (!content) return;

    let page = "";

    if (!tenancy && activeTab !== "profile" && activeTab !== "notifications") {
      page = `
        <div class="tp-card">
          <h2 class="tp-section-title">Your tenancy has not been set up</h2>
          <p>Your tenant account is available, but management has not linked an apartment to your profile yet.</p>
          <p>Please contact your estate administrator.</p>
        </div>`;
    } else {
      switch (activeTab) {
        case "overview": page = renderOverview(); break;
        case "apartment": page = renderApartment(); break;
        case "rent": page = renderRent(); break;
        case "agreement": page = renderAgreement(); break;
        case "maintenance": page = renderMaintenance(); break;
        case "notifications": page = renderNotifications(); break;
        case "profile": page = renderProfile(); break;
        default: page = renderOverview();
      }
    }

    content.innerHTML = renderNavigation() + page;
    bindPageEvents();
  }

  function bindPageEvents() {
    const content = $("#tp-content");
    if (!content) return;

    content.querySelectorAll("[data-tab]").forEach(button => {
      button.addEventListener("click", () => {
        activeTab = button.dataset.tab;
        render();
      });
    });

    content.querySelectorAll("[data-go]").forEach(button => {
      button.addEventListener("click", () => {
        activeTab = button.dataset.go;
        render();
      });
    });

    $("#tp-agreement-form")?.addEventListener("submit", uploadAgreement);
    $("#tp-view-signed")?.addEventListener("click", viewSignedAgreement);
    $("#tp-maintenance-form")?.addEventListener("submit", submitMaintenance);

    /*
     * Receipt forms are handled by the single document-level
     * capture listener installed during portal initialization.
     * Do not attach another submit listener here.
     */

    content.querySelectorAll("[data-view-payment-submission]").forEach(button => {
      button.addEventListener("click", () =>
        viewPaymentSubmission(button.dataset.viewPaymentSubmission)
      );
    });

    content.querySelectorAll("[data-tenant-receipt]").forEach(button => {
      button.addEventListener("click", () =>
        openTenantReceipt(button.dataset.tenantReceipt)
      );
    });

    content.querySelectorAll("[data-read-notification]").forEach(button => {
      button.addEventListener("click", () =>
        markNotificationRead(button.dataset.readNotification)
      );
    });
  }

  async function uploadAgreement(event) {
    event.preventDefault();

    const fileInput = $("#tp-agreement-file");
    const file = fileInput?.files?.[0];

    if (!file || !tenancy) return;

    const allowed = ["application/pdf", "image/png", "image/jpeg"];

    if (!allowed.includes(file.type)) {
      notify("Please upload a PDF, PNG or JPG file.", "error");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      notify("The file must not exceed 15 MB.", "error");
      return;
    }

    const button = $("#tp-agreement-submit");
    button.disabled = true;
    button.textContent = "Uploading...";

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${tenancy.organization_id}/${tenancy.id}/${Date.now()}_${safeName}`;

      const { error: uploadError } = await db.storage
        .from("tenancy-agreements")
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { error: rpcError } = await db.rpc(
        "tenant_submit_signed_agreement",
        {
          p_tenancy_id: tenancy.id,
          p_storage_path: path
        }
      );

      if (rpcError) {
        throw new Error(
          "The file uploaded, but the agreement status could not be submitted. Please contact management. Details: " +
          rpcError.message
        );
      }

      notify("Signed agreement submitted successfully.", "success");

      await loadTenantData();

      activeTab = "agreement";
      render();

    } catch (error) {
      console.error("Agreement upload:", error);
      notify(error.message || "Could not upload agreement.", "error");

    } finally {
      const currentButton = $("#tp-agreement-submit");

      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = "Upload Signed Agreement";
      }
    }
  }

  async function viewSignedAgreement() {
    if (!tenancy?.signed_agreement_url) return;

    try {
      const { data, error } = await db.storage
        .from("tenancy-agreements")
        .createSignedUrl(tenancy.signed_agreement_url, 300);

      if (error) throw error;

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");

    } catch (error) {
      console.error(error);
      notify("Unable to open the uploaded agreement.", "error");
    }
  }

  async function submitMaintenance(event) {
    event.preventDefault();

    if (!tenancy || tenancy.status !== "active") {
      notify("Your tenancy must be active to submit a request.", "error");
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);

    const payload = {
      organization_id: tenancy.organization_id,
      estate_id: property?.estate_id || null,
      property_id: unit?.property_id || null,
      unit_id: tenancy.unit_id,
      title: String(formData.get("title") || "").trim(),
      category: String(formData.get("category") || ""),
      priority: String(formData.get("priority") || "Normal"),
      description: String(formData.get("description") || "").trim(),
      status: "Pending",
      reported_by: user.id,
      created_by: user.id
    };

    if (!payload.title || !payload.description || !payload.category) {
      notify("Please complete all required fields.", "error");
      return;
    }

    const button = form.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "Submitting...";

    try {
      const { error } = await db
        .from("maintenance_requests")
        .insert(payload);

      if (error) throw error;

      notify("Maintenance request submitted successfully.", "success");

      await loadTenantData();

      activeTab = "maintenance";
      render();

    } catch (error) {
      console.error("Maintenance submission:", error);
      notify(error.message || "Could not submit maintenance request.", "error");

    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.textContent = "Submit Maintenance Request";
      }
    }
  }

  async function init(authUser) {
    if (!db) {
      console.error("EstatePro: Supabase client unavailable.");
      return;
    }

    /*
     * Install the receipt handler before rendering any forms.
     * It is installed only once for this page session.
     */
    installReceiptSubmitHandler();

    user = authUser;

    if (!user) {
      const { data, error } = await db.auth.getUser();

      if (error) throw error;

      user = data.user;
    }

    if (!user) {
      throw new Error("Please sign in to access your tenant portal.");
    }

    try {
      await loadTenantData();

      renderShell();
      render();

    } catch (error) {
      console.error("Tenant portal:", error);

      injectStyles();

      let root = $("#tenant-portal");

      if (!root) {
        root = document.createElement("div");
        root.id = "tenant-portal";
        document.body.appendChild(root);
      }

      root.innerHTML = `
        <div class="tp-container">
          <div class="tp-card">
            <h2>Unable to load your tenant portal</h2>
            <p>${escapeHTML(error.message || "An unexpected error occurred.")}</p>
            <button type="button" class="tp-button" id="tp-retry">Try Again</button>
          </div>
        </div>`;

      $("#tp-retry")?.addEventListener("click", () => init(user));
    }
  }

  function destroy() {
    $("#tenant-portal")?.remove();

    user = null;
    tenant = null;
    tenancy = null;
    unit = null;
    property = null;
    estate = null;
    charges = [];
    payments = [];
    maintenance = [];
    notifications = [];
    paymentSubmissions = [];
    activeTab = "overview";
    receiptSubmissionInProgress = false;
  }

  window.estateProInitTenantPortal = init;
  window.estateProDestroyTenantPortal = destroy;

})();
