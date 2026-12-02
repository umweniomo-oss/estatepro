
/* =====================================================
   ESTATEPRO — COMPANY ADMIN WORKSPACE
   ===================================================== */

(() => {
  "use strict";

  const supabase = window.supabaseClient;

  if (!supabase) {
    console.error("EstatePro: Supabase client unavailable.");
    return;
  }

  let currentUser = null;
  let memberships = [];
  let activeOrganizationId = null;

  /* ---------- WORKSPACE STYLES ---------- */

  const styles = document.createElement("style");

  styles.textContent = `
    #companyAdminBtn {
      padding: 10px 14px;
      margin-left: 10px;
      border: 1px solid #d8b76a;
      border-radius: 9px;
      background: #142541;
      color: #f0d58e;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }

    #companyAdminOverlay {
      position: fixed;
      inset: 0;
      z-index: 9998;
      display: none;
      background: #f3f5f9;
      color: #172942;
      overflow-y: auto;
      font-family: 'DM Sans', sans-serif;
    }

    #companyAdminOverlay.open {
      display: block;
    }

    .ca-header {
      position: sticky;
      top: 0;
      z-index: 5;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 15px;
      padding: 17px 22px;
      background: #142541;
      color: white;
    }

    .ca-brand {
      font-size: 18px;
      font-weight: 900;
      letter-spacing: 1px;
    }

    .ca-brand span {
      color: #d8b76a;
    }

    .ca-close {
      border: 1px solid rgba(255,255,255,.25);
      border-radius: 8px;
      padding: 9px 13px;
      background: transparent;
      color: white;
      cursor: pointer;
    }

    .ca-container {
      max-width: 1150px;
      margin: auto;
      padding: 28px 20px 50px;
    }

    .ca-welcome {
      margin-bottom: 25px;
    }

    .ca-welcome h1 {
      margin: 0 0 7px;
      font-size: 26px;
      color: #142541;
    }

    .ca-welcome p {
      margin: 0;
      color: #718096;
      font-size: 14px;
    }

    .ca-company-select {
      width: 100%;
      max-width: 420px;
      margin-top: 18px;
      padding: 13px;
      border: 1px solid #dce2eb;
      border-radius: 9px;
      background: white;
      color: #172942;
      font: inherit;
    }

    .ca-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 15px;
      margin: 25px 0;
    }

    .ca-stat {
      padding: 20px;
      border: 1px solid #e5eaf1;
      border-radius: 13px;
      background: white;
      box-shadow: 0 5px 20px rgba(20,37,65,.04);
    }

    .ca-stat small {
      display: block;
      color: #718096;
      font-size: 12px;
      margin-bottom: 10px;
    }

    .ca-stat strong {
      display: block;
      color: #142541;
      font-size: 27px;
    }

    .ca-section {
      margin-top: 25px;
      padding: 22px;
      border: 1px solid #e5eaf1;
      border-radius: 13px;
      background: white;
    }

    .ca-section h2 {
      margin: 0 0 17px;
      color: #142541;
      font-size: 18px;
    }

    .ca-estate {
      padding: 16px 0;
      border-bottom: 1px solid #edf0f5;
    }

    .ca-estate:last-child {
      border-bottom: 0;
    }

    .ca-estate strong {
      display: block;
      color: #142541;
      font-size: 15px;
    }

    .ca-estate small {
      display: block;
      margin-top: 6px;
      color: #718096;
      font-size: 12px;
      line-height: 1.5;
    }

    .ca-status {
      display: inline-block;
      margin-top: 9px;
      padding: 5px 9px;
      border-radius: 20px;
      background: #edf7f0;
      color: #287444;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
    }

    .ca-empty {
      padding: 25px 10px;
      text-align: center;
      color: #718096;
      font-size: 13px;
      line-height: 1.7;
    }

    .ca-message {
      padding: 15px;
      border-radius: 9px;
      background: #fff5df;
      color: #76591d;
      font-size: 13px;
      line-height: 1.6;
    }

    @media(max-width:600px) {
      .ca-stats {
        grid-template-columns: 1fr;
      }

      .ca-container {
        padding: 22px 14px 40px;
      }

      .ca-header {
        padding: 14px;
      }

      .ca-welcome h1 {
        font-size: 22px;
      }
    }
  `;

  document.head.appendChild(styles);

  /* ---------- WORKSPACE INTERFACE ---------- */

  const overlay = document.createElement("section");
  overlay.id = "companyAdminOverlay";

  overlay.innerHTML = `
    <header class="ca-header">
      <div class="ca-brand">
        ESTATE<span>PRO</span>
        <small style="display:block;font-size:10px;font-weight:500;letter-spacing:2px;color:#c4cfdf;">
          COMPANY MANAGEMENT
        </small>
      </div>

      <button class="ca-close" id="caClose">
        Close workspace
      </button>
    </header>

    <main class="ca-container">
      <div class="ca-welcome">
        <h1>Company Dashboard</h1>
        <p>Manage your company's estates and property operations.</p>

        <select id="caCompanySelect" class="ca-company-select"
          aria-label="Select management company"></select>
      </div>

      <div class="ca-stats">
        <div class="ca-stat">
          <small>Management Companies</small>
          <strong id="caCompanyCount">0</strong>
        </div>

        <div class="ca-stat">
          <small>Total Estates</small>
          <strong id="caEstateCount">0</strong>
        </div>

        <div class="ca-stat">
          <small>Company Role</small>
          <strong style="font-size:17px;">ADMIN</strong>
        </div>
      </div>

      <section class="ca-section">
        <h2>Estate Directory</h2>
        <div id="caEstateList">
          <div class="ca-empty">Loading estates...</div>
        </div>
      </section>

      <section class="ca-section">
        <h2>Management Modules</h2>
        <div class="ca-message">
          Your company workspace is being configured.
          Estate management, properties, units, staff, landlords,
          tenants, payments and reports will be connected in
          the upcoming development stages.
        </div>
      </section>
    </main>
  `;

  document.body.appendChild(overlay);

  /* ---------- OPEN AND CLOSE ---------- */

  function openWorkspace() {
    overlay.classList.add("open");
    loadCompanyData();
  }

  function closeWorkspace() {
    overlay.classList.remove("open");
  }

  $("#caClose").addEventListener("click", closeWorkspace);

  /* ---------- COMPANY ADMIN BUTTON ---------- */

  function showAdminButton() {
    const topActions = document.querySelector(".top-actions");

    if (!topActions || document.querySelector("#companyAdminBtn")) {
      return;
    }

    const button = document.createElement("button");
    button.id = "companyAdminBtn";
    button.textContent = "Company Admin";

    button.addEventListener("click", openWorkspace);

    topActions.appendChild(button);
  }

  function hideAdminButton() {
    const button = document.querySelector("#companyAdminBtn");

    if (button) button.remove();

    closeWorkspace();
  }

  /* ---------- LOAD COMPANY MEMBERSHIPS ---------- */

  async function checkCompanyAdmin(user) {
    currentUser = user;
    hideAdminButton();

    if (!currentUser) return;

    const { data, error } = await supabase
      .from("organization_memberships")
      .select("organization_id, role")
      .eq("user_id", currentUser.id)
      .eq("role", "company_admin")
      .eq("is_active", true);

    if (error) {
      console.error("Company Admin lookup failed:", error.message);
      return;
    }

    memberships = data || [];

    if (memberships.length === 0) return;

    showAdminButton();
  }

  /* ---------- LOAD COMPANY AND ESTATE DATA ---------- */

  async function loadCompanyData() {
    const companySelect = $("#caCompanySelect");
    const estateList = $("#caEstateList");

    estateList.textContent = "Loading company information...";

    const organizationIds = [
      ...new Set(memberships.map(item => item.organization_id))
    ];

    const { data: companies, error: companyError } = await supabase
      .from("organizations")
      .select("id, name")
      .in("id", organizationIds);

    if (companyError) {
      estateList.textContent = "Unable to load company information.";
      console.error(companyError.message);
      return;
    }

    const availableCompanies = companies || [];

    companySelect.innerHTML = "";

    availableCompanies.forEach(company => {
      const option = document.createElement("option");
      option.value = company.id;
      option.textContent = company.name;
      companySelect.appendChild(option);
    });

    $("#caCompanyCount").textContent =
      String(availableCompanies.length);

    if (!availableCompanies.length) {
      estateList.textContent = "No company information is available.";
      return;
    }

    if (
      !activeOrganizationId ||
      !organizationIds.includes(activeOrganizationId)
    ) {
      activeOrganizationId = availableCompanies[0].id;
    }

    companySelect.value = activeOrganizationId;

    await loadEstates(activeOrganizationId);
  }

  /* ---------- LOAD ESTATES ---------- */

  async function loadEstates(organizationId) {
    const estateList = $("#caEstateList");

    estateList.textContent = "Loading estates...";

    const { data, error } = await supabase
      .from("estates")
      .select("id, name, address_line1, city, state, country, status")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });

    if (error) {
      estateList.textContent = "Unable to load estates.";
      $("#caEstateCount").textContent = "—";
      console.error("Estate lookup failed:", error.message);
      return;
    }

    const estates = data || [];

    $("#caEstateCount").textContent = String(estates.length);
    estateList.innerHTML = "";

    if (estates.length === 0) {
      const empty = document.createElement("div");
      empty.className = "ca-empty";
      empty.textContent =
        "No estates have been added to this company yet.";
      estateList.appendChild(empty);
      return;
    }

    estates.forEach(estate => {
      const item = document.createElement("article");
      item.className = "ca-estate";

      const name = document.createElement("strong");
      name.textContent = estate.name;

      const address = document.createElement("small");

      address.textContent = [
        estate.address_line1,
        estate.city,
        estate.state,
        estate.country
      ].filter(Boolean).join(", ") || "Address not yet provided";

      const status = document.createElement("span");
      status.className = "ca-status";
      status.textContent = estate.status || "Active";

      item.append(name, address, status);
      estateList.appendChild(item);
    });
  }

  /* ---------- COMPANY SWITCHER ---------- */

  $("#caCompanySelect").addEventListener("change", async event => {
    activeOrganizationId = event.target.value;

    await loadEstates(activeOrganizationId);
  });

  /* ---------- AUTHENTICATION LISTENER ---------- */

  async function initialiseCompanyAdmin() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Session lookup failed:", error.message);
      return;
    }

    await checkCompanyAdmin(data.session?.user || null);

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        memberships = [];
        activeOrganizationId = null;
        hideAdminButton();
        return;
      }

      if (session?.user) {
        checkCompanyAdmin(session.user);
      }
    });
  }

  initialiseCompanyAdmin();

})();

