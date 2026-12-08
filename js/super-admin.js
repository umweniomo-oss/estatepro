
/* =====================================================
   ESTATEPRO — PLATFORM SUPER ADMIN WORKSPACE
   ===================================================== */

(() => {
  "use strict";

  const supabase = window.supabaseClient;

  if (!supabase) {
    console.error("EstatePro: Supabase connection not found.");
    return;
  }

  let isSuperAdmin = false;
  let activeTab = "overview";

  const adminStyles = document.createElement("style");

  adminStyles.textContent = `
    #platformAdminBtn {
      display:none;
      margin-left:10px;
      padding:10px 13px;
      border:1px solid #d9bd7b;
      border-radius:9px;
      background:#142541;
      color:#f0d38c;
      font-size:12px;
      font-weight:800;
      cursor:pointer;
    }

    #platformAdminOverlay {
      position:fixed;
      inset:0;
      z-index:99999;
      display:none;
      overflow-y:auto;
      padding:24px;
      background:rgba(8,17,32,.78);
      backdrop-filter:blur(7px);
    }

    #platformAdminOverlay.open {
      display:block;
    }

    .pa-window {
      width:100%;
      max-width:1120px;
      min-height:620px;
      margin:20px auto;
      overflow:hidden;
      border-radius:18px;
      background:#f4f6fa;
      box-shadow:0 25px 90px rgba(0,0,0,.35);
      font-family:'DM Sans',sans-serif;
      color:#172942;
    }

    .pa-header {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:15px;
      padding:22px 26px;
      background:#142541;
      color:#fff;
    }

    .pa-brand {
      font-family:'Manrope',sans-serif;
      font-size:18px;
      font-weight:900;
      letter-spacing:.7px;
    }

    .pa-brand span { color:#d8b76a; }

    .pa-header small {
      display:block;
      margin-top:5px;
      color:#c4cede;
      font-size:11px;
    }

    .pa-close {
      width:38px;
      height:38px;
      border:1px solid rgba(255,255,255,.25);
      border-radius:9px;
      background:transparent;
      color:#fff;
      font-size:22px;
      cursor:pointer;
    }

    .pa-body {
      display:grid;
      grid-template-columns:210px minmax(0,1fr);
      min-height:550px;
    }

    .pa-sidebar {
      padding:22px 13px;
      background:#fff;
      border-right:1px solid #e5e9f0;
    }

    .pa-sidebar-label {
      padding:5px 11px 13px;
      color:#9aa5b5;
      font-size:10px;
      font-weight:800;
      letter-spacing:1px;
    }

    .pa-tab {
      display:block;
      width:100%;
      margin-bottom:6px;
      padding:12px;
      border:0;
      border-radius:8px;
      background:transparent;
      color:#66758a;
      text-align:left;
      font:700 13px 'DM Sans',sans-serif;
      cursor:pointer;
    }

    .pa-tab.active {
      background:#f5f0e4;
      color:#8b6828;
    }

    .pa-content {
      min-width:0;
      padding:28px;
    }

    .pa-page-title {
      margin:0;
      color:#142541;
      font:800 25px 'Manrope',sans-serif;
    }

    .pa-page-subtitle {
      margin:7px 0 23px;
      color:#7b8798;
      font-size:13px;
      line-height:1.5;
    }

    .pa-stats {
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:14px;
      margin-bottom:25px;
    }

    .pa-stat {
      padding:19px;
      border:1px solid #e6eaf0;
      border-radius:12px;
      background:#fff;
    }

    .pa-stat span {
      display:block;
      color:#7b8798;
      font-size:12px;
    }

    .pa-stat strong {
      display:block;
      margin-top:9px;
      color:#142541;
      font:800 27px 'Manrope',sans-serif;
    }

    .pa-section {
      margin-top:20px;
      padding:20px;
      border:1px solid #e6eaf0;
      border-radius:12px;
      background:#fff;
    }

    .pa-section h3 {
      margin:0 0 15px;
      color:#142541;
      font:800 15px 'Manrope',sans-serif;
    }

    .pa-company {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      padding:15px 0;
      border-bottom:1px solid #edf0f4;
    }

    .pa-company:last-child { border-bottom:0; }

    .pa-company strong {
      display:block;
      color:#233650;
      font-size:13px;
    }

    .pa-company small {
      display:block;
      margin-top:5px;
      color:#8490a1;
      font-size:11px;
    }

    .pa-status {
      padding:6px 9px;
      border-radius:20px;
      background:#eaf6ef;
      color:#287448;
      font-size:10px;
      font-weight:800;
      white-space:nowrap;
    }

    .pa-primary {
      padding:11px 15px;
      border:0;
      border-radius:8px;
      background:#142541;
      color:#fff;
      font-size:12px;
      font-weight:800;
      cursor:pointer;
    }

    .pa-primary:disabled {
      opacity:.55;
      cursor:not-allowed;
    }

    .pa-secondary {
      padding:10px 13px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:#fff;
      color:#34445c;
      font-size:12px;
      font-weight:700;
      cursor:pointer;
    }

    .pa-form {
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:15px;
    }

    .pa-field.full { grid-column:1/-1; }

    .pa-field label {
      display:block;
      margin-bottom:7px;
      color:#34445c;
      font-size:12px;
      font-weight:800;
    }

    .pa-field input {
      box-sizing:border-box;
      width:100%;
      padding:12px;
      border:1px solid #dce2eb;
      border-radius:8px;
      outline:none;
      background:#fbfcfe;
      color:#172942;
      font:13px 'DM Sans',sans-serif;
    }

    .pa-field input:focus {
      border-color:#b58c3b;
      box-shadow:0 0 0 3px rgba(181,140,59,.1);
    }

    .pa-note {
      margin:13px 0 0;
      color:#7b8798;
      font-size:11px;
      line-height:1.6;
    }

    .pa-message {
      display:none;
      margin:0 0 16px;
      padding:12px;
      border-radius:8px;
      background:#edf6ef;
      color:#28643c;
      font-size:12px;
      line-height:1.5;
    }

    .pa-message.show { display:block; }

    .pa-message.error {
      background:#fff0f0;
      color:#a52c2c;
    }

    .pa-empty {
      padding:20px 0;
      color:#8994a4;
      font-size:13px;
      text-align:center;
    }

    .pa-audit-row {
      padding:13px 0;
      border-bottom:1px solid #edf0f4;
    }

    .pa-audit-row strong {
      display:block;
      color:#263b59;
      font-size:12px;
    }

    .pa-audit-row small {
      display:block;
      margin-top:5px;
      color:#8994a4;
      font-size:11px;
    }

    .pa-loading {
      padding:22px 0;
      color:#8793a4;
      font-size:13px;
    }

    @media(max-width:700px) {
      #platformAdminOverlay { padding:8px; }

      .pa-window {
        margin:5px auto;
        border-radius:13px;
      }

      .pa-header { padding:17px; }

      .pa-body {
        display:block;
        min-height:0;
      }

      .pa-sidebar {
        display:flex;
        gap:5px;
        overflow-x:auto;
        padding:10px;
        border-right:0;
        border-bottom:1px solid #e5e9f0;
      }

      .pa-sidebar-label { display:none; }

      .pa-tab {
        width:auto;
        flex:0 0 auto;
        margin:0;
        padding:10px;
        white-space:nowrap;
      }

      .pa-content { padding:19px 14px; }

      .pa-stats { grid-template-columns:1fr 1fr; }

      .pa-stat:last-child { grid-column:1/-1; }

      .pa-form { grid-template-columns:1fr; }

      .pa-field.full { grid-column:auto; }
    }
  `;

  document.head.appendChild(adminStyles);

  const overlay = document.createElement("div");
  overlay.id = "platformAdminOverlay";

  overlay.innerHTML = `
    <div class="pa-window">
      <header class="pa-header">
        <div>
          <div class="pa-brand">ESTATE<span>PRO</span></div>
          <small>Platform Administration</small>
        </div>
        <button class="pa-close" id="paClose" aria-label="Close">×</button>
      </header>

      <div class="pa-body">
        <aside class="pa-sidebar">
          <div class="pa-sidebar-label">PLATFORM</div>
          <button class="pa-tab active" data-pa-tab="overview">Overview</button>
          <button class="pa-tab" data-pa-tab="companies">Companies</button>
          <button class="pa-tab" data-pa-tab="add-company">Add Company</button>
          <button class="pa-tab" data-pa-tab="audit">Audit Logs</button>
        </aside>

        <main class="pa-content">
          <div id="paNotice" class="pa-message" role="status"></div>
          <div id="paPage">
            <div class="pa-loading">Loading platform workspace...</div>
          </div>
        </main>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const adminButton = document.createElement("button");
  adminButton.id = "platformAdminBtn";
  adminButton.textContent = "Platform Admin";

  function showNotice(message, isError = false) {
    const notice = document.querySelector("#paNotice");
    notice.textContent = message;
    notice.className = "pa-message show" + (isError ? " error" : "");
  }

  function clearNotice() {
    const notice = document.querySelector("#paNotice");
    notice.textContent = "";
    notice.className = "pa-message";
  }

  function setActiveTab(tab) {
    activeTab = tab;

    document.querySelectorAll(".pa-tab").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.paTab === tab
      );
    });

    clearNotice();

    if (tab === "overview") loadOverview();
    if (tab === "companies") loadCompanies();
    if (tab === "add-company") renderAddCompany();
    if (tab === "audit") loadAuditLogs();
  }

  function openWorkspace() {
    overlay.classList.add("open");
    setActiveTab("overview");
  }

  function closeWorkspace() {
    overlay.classList.remove("open");
  }

  adminButton.addEventListener("click", openWorkspace);

  document.querySelector("#paClose").addEventListener(
    "click",
    closeWorkspace
  );

  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeWorkspace();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeWorkspace();
  });

  overlay.querySelectorAll("[data-pa-tab]").forEach(button => {
    button.addEventListener("click", () => {
      setActiveTab(button.dataset.paTab);
    });
  });

  function pageHeading(title, subtitle) {
    return `
      <h1 class="pa-page-title">${title}</h1>
      <p class="pa-page-subtitle">${subtitle}</p>
    `;
  }

  async function getCompanies() {
    const { data, error } = await supabase
      .from("organizations")
      .select("id,name,slug,email,phone,created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async function loadOverview() {
    const page = document.querySelector("#paPage");

    page.innerHTML = `
      ${pageHeading(
        "Platform Overview",
        "Monitor management companies and platform activity."
      )}
      <div class="pa-loading">Loading platform information...</div>
    `;

    try {
      const companies = await getCompanies();

      const { count: users, error: userError } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true });

      if (userError) throw userError;

      const { count: auditCount, error: auditError } = await supabase
        .from("platform_audit_logs")
        .select("id", { count: "exact", head: true });

      if (auditError) throw auditError;

      page.innerHTML = `
        ${pageHeading(
          "Platform Overview",
          "Monitor management companies and platform activity."
        )}

        <div class="pa-stats">
          <div class="pa-stat">
            <span>Management companies</span>
            <strong>${companies.length}</strong>
          </div>
          <div class="pa-stat">
            <span>Registered profiles</span>
            <strong>${users ?? 0}</strong>
          </div>
          <div class="pa-stat">
            <span>Audit records</span>
            <strong>${auditCount ?? 0}</strong>
          </div>
        </div>

        <section class="pa-section">
          <h3>Recently added companies</h3>
          <div id="paRecentCompanies"></div>
        </section>
      `;

      const recent = document.querySelector("#paRecentCompanies");

      if (!companies.length) {
        recent.innerHTML = `<div class="pa-empty">No management companies have been added yet.</div>`;
      } else {
        companies.slice(0, 5).forEach(company => {
          recent.appendChild(companyRow(company));
        });
      }
    } catch (error) {
      page.innerHTML = `
        ${pageHeading("Platform Overview", "Platform information")}
        <div class="pa-empty">Unable to load overview: ${escapeHtml(error.message)}</div>
      `;
    }
  }

  function companyRow(company) {
    const row = document.createElement("div");
    row.className = "pa-company";

    const info = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = company.name || "Unnamed company";

    const detail = document.createElement("small");
    detail.textContent =
      `${company.slug || "No company code"} · ${company.email || "No email"}`;

    info.append(name, detail);

    const status = document.createElement("span");
    status.className = "pa-status";
    status.textContent = "REGISTERED";

    row.append(info, status);
    return row;
  }

  async function loadCompanies() {
    const page = document.querySelector("#paPage");

    page.innerHTML = `
      ${pageHeading(
        "Management Companies",
        "View the organisations registered on EstatePro."
      )}
      <div class="pa-loading">Loading companies...</div>
    `;

    try {
      const companies = await getCompanies();

      page.innerHTML = `
        ${pageHeading(
          "Management Companies",
          "View the organisations registered on EstatePro."
        )}
        <section class="pa-section">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <h3 style="margin:0">Company Directory (${companies.length})</h3>
            <button class="pa-primary" id="paAddCompanyShortcut">+ Add Company</button>
          </div>
          <div id="paCompanyList" style="margin-top:12px"></div>
        </section>
      `;

      document.querySelector("#paAddCompanyShortcut").addEventListener(
        "click",
        () => setActiveTab("add-company")
      );

      const list = document.querySelector("#paCompanyList");

      if (!companies.length) {
        list.innerHTML = `<div class="pa-empty">No companies found. Use Add Company to register the first management company.</div>`;
      } else {
        companies.forEach(company => {
          list.appendChild(companyRow(company));
        });
      }
    } catch (error) {
      page.innerHTML = `
        ${pageHeading("Management Companies", "Company directory")}
        <div class="pa-empty">Unable to load companies: ${escapeHtml(error.message)}</div>
      `;
    }
  }

  function renderAddCompany() {
    const page = document.querySelector("#paPage");

    page.innerHTML = `
      ${pageHeading(
        "Add Management Company",
        "Register a company and assign its first Company Administrator."
      )}

      <section class="pa-section">
        <h3>Company Information</h3>

        <form id="paCompanyForm" class="pa-form">
          <div class="pa-field full">
            <label for="paCompanyName">Company name *</label>
            <input id="paCompanyName" required maxlength="120"
              placeholder="e.g. Greenfield Property Management Ltd">
          </div>

          <div class="pa-field">
            <label for="paCompanySlug">Company code *</label>
            <input id="paCompanySlug" required maxlength="60"
              placeholder="greenfield-property">
          </div>

          <div class="pa-field">
            <label for="paCompanyPhone">Company phone</label>
            <input id="paCompanyPhone" type="tel"
              placeholder="+234...">
          </div>

          <div class="pa-field full">
            <label for="paAdminEmail">Administrator's registered email *</label>
            <input id="paAdminEmail" type="email" required
              placeholder="admin@company.com">
          </div>

          <div class="pa-field full">
            <button class="pa-primary" id="paCreateCompany" type="submit">
              Create Management Company
            </button>
            <p class="pa-note">
              The administrator must already have an EstatePro account.
              This action creates the company and assigns that registered
              user the Company Admin role.
            </p>
          </div>
        </form>
      </section>
    `;

    const nameInput = document.querySelector("#paCompanyName");
    const slugInput = document.querySelector("#paCompanySlug");

    nameInput.addEventListener("input", () => {
      if (!slugInput.dataset.edited) {
        slugInput.value = makeSlug(nameInput.value);
      }
    });

    slugInput.addEventListener("input", () => {
      slugInput.dataset.edited = "true";
      slugInput.value = makeSlug(slugInput.value);
    });

    document.querySelector("#paCompanyForm").addEventListener(
      "submit",
      createCompany
    );
  }

  function makeSlug(value) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  async function createCompany(event) {
    event.preventDefault();
    clearNotice();

    const name = document.querySelector("#paCompanyName").value.trim();
    const slug = document.querySelector("#paCompanySlug").value.trim();
    const phone = document.querySelector("#paCompanyPhone").value.trim();
    const adminEmail = document.querySelector("#paAdminEmail").value.trim();

    if (!name || !slug || !adminEmail) {
      showNotice("Please complete all required fields.", true);
      return;
    }

    const button = document.querySelector("#paCreateCompany");
    button.disabled = true;
    button.textContent = "Creating company...";

    try {
      const { data, error } = await supabase.rpc(
        "platform_create_company",
        {
          p_name: name,
          p_slug: slug,
          p_admin_email: adminEmail,
          p_phone: phone || null
        }
      );

      if (error) throw error;

      showNotice(
        `Company created successfully. The assigned administrator is ${adminEmail}.`
      );

      document.querySelector("#paCompanyForm").reset();

      console.info("EstatePro company created:", data);
    } catch (error) {
      showNotice(
        error.message || "Company creation failed. Please try again.",
        true
      );
    } finally {
      button.disabled = false;
      button.textContent = "Create Management Company";
    }
  }

  async function loadAuditLogs() {
    const page = document.querySelector("#paPage");

    page.innerHTML = `
      ${pageHeading(
        "Platform Audit Logs",
        "Review important administrative actions performed on the platform."
      )}
      <div class="pa-loading">Loading audit records...</div>
    `;

    try {
      const { data, error } = await supabase
        .from("platform_audit_logs")
        .select("id,action,target_type,target_id,details,created_at")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      page.innerHTML = `
        ${pageHeading(
          "Platform Audit Logs",
          "Review important administrative actions performed on the platform."
        )}
        <section class="pa-section">
          <h3>Recent activity</h3>
          <div id="paAuditList"></div>
        </section>
      `;

      const list = document.querySelector("#paAuditList");

      if (!data || !data.length) {
        list.innerHTML = `<div class="pa-empty">No platform audit records yet. Administrative actions will appear here.</div>`;
        return;
      }

      data.forEach(log => {
        const row = document.createElement("div");
        row.className = "pa-audit-row";

        const action = document.createElement("strong");
        action.textContent = `${log.action} · ${log.target_type}`;

        const detail = document.createElement("small");
        const date = new Date(log.created_at).toLocaleString();

        detail.textContent =
          `${date} · Record: ${log.target_id || "Not specified"}`;

        row.append(action, detail);
        list.appendChild(row);
      });
    } catch (error) {
      page.innerHTML = `
        ${pageHeading("Platform Audit Logs", "Platform activity")}
        <div class="pa-empty">Unable to load audit records: ${escapeHtml(error.message)}</div>
      `;
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }

  async function checkSuperAdmin() {
    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError || !sessionData.session) {
      isSuperAdmin = false;
      adminButton.style.display = "none";
      return;
    }

    const user = sessionData.session.user;

    const { data, error } = await supabase
      .from("platform_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    isSuperAdmin = !error && data?.role === "super_admin";

    if (isSuperAdmin) {
      const topActions = document.querySelector("#epToolsItems");

      if (topActions && !adminButton.isConnected) {
        topActions.appendChild(adminButton);
      }

      adminButton.style.display = "inline-block";
    } else {
      adminButton.style.display = "none";
      closeWorkspace();
    }
  }

  supabase.auth.onAuthStateChange(() => {
    window.setTimeout(checkSuperAdmin, 0);
  });

  checkSuperAdmin();
})();
