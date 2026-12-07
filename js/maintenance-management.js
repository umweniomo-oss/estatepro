
/* =====================================================
   ESTATEPRO — MAINTENANCE MANAGEMENT
   PART 3: EXPENSES, COST TRACKING & MAINTENANCE HISTORY
   Includes Parts 1 and 2
   ===================================================== */

(() => {
  "use strict";

  const db = window.supabaseClient;

  if (!db) {
    console.error("Maintenance: Supabase client unavailable.");
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);

  let currentUser = null;
  let organizations = [];
  let activeOrganizationId = null;
  let estates = [];
  let properties = [];
  let units = [];
  let requests = [];
  let expensesByRequest = new Map();
  let isSuperAdmin = false;

  const statuses = [
    "Pending",
    "Assigned",
    "In Progress",
    "Completed",
    "Cancelled"
  ];

  const priorities = ["Low", "Medium", "High", "Emergency"];

  const expenseTypes = [
    "Labour",
    "Materials",
    "Contractor",
    "Other"
  ];

  /* ---------- STYLES ---------- */

  const styles = document.createElement("style");

  styles.textContent = `
    #maintenanceWorkspace {
      position:fixed;
      inset:0;
      z-index:10001;
      display:none;
      overflow-y:auto;
      background:#f3f5f9;
      color:#172942;
      font-family:'DM Sans',sans-serif;
    }

    #maintenanceWorkspace.open {display:block;}
    #maintenanceWorkspace * {box-sizing:border-box;}

    .mw-header {
      position:sticky;
      top:0;
      z-index:5;
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:12px;
      padding:17px 22px;
      background:#142541;
      color:white;
    }

    .mw-brand {
      font-family:'Manrope',sans-serif;
      font-weight:900;
      font-size:19px;
      letter-spacing:1px;
    }

    .mw-brand span {color:#d8b76a;}

    .mw-close {
      padding:10px 14px;
      border:1px solid #64748b;
      border-radius:8px;
      background:transparent;
      color:white;
      cursor:pointer;
    }

    .mw-container {
      max-width:1200px;
      margin:auto;
      padding:28px 20px 60px;
    }

    .mw-heading {
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:15px;
      margin-bottom:24px;
    }

    .mw-heading h1 {
      margin:0 0 7px;
      font-family:'Manrope',sans-serif;
      font-size:27px;
      color:#142541;
    }

    .mw-heading p {
      margin:0;
      color:#718096;
      font-size:13px;
    }

    .mw-company {
      width:100%;
      max-width:350px;
      padding:12px;
      border:1px solid #dce2eb;
      border-radius:9px;
      background:white;
      color:#172942;
      font:inherit;
    }

    .mw-stats {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:14px;
      margin-bottom:23px;
    }

    .mw-stat {
      padding:19px;
      border:1px solid #e5eaf1;
      border-radius:12px;
      background:white;
      box-shadow:0 5px 18px rgba(20,37,65,.04);
    }

    .mw-stat small {
      display:block;
      color:#718096;
      font-size:12px;
      margin-bottom:10px;
    }

    .mw-stat strong {
      display:block;
      color:#142541;
      font-size:27px;
    }

    .mw-panel {
      margin-bottom:22px;
      padding:22px;
      border:1px solid #e5eaf1;
      border-radius:13px;
      background:white;
    }

    .mw-panel h2 {
      margin:0 0 18px;
      color:#142541;
      font-size:18px;
    }

    .mw-form-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:15px;
    }

    .mw-field {
      display:flex;
      flex-direction:column;
      gap:7px;
      min-width:0;
    }

    .mw-field.full {grid-column:1/-1;}

    .mw-field label {
      color:#46566d;
      font-size:12px;
      font-weight:800;
    }

    .mw-field input,
    .mw-field select,
    .mw-field textarea {
      width:100%;
      min-width:0;
      padding:12px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:#fff;
      color:#172942;
      font:inherit;
      font-size:13px;
    }

    .mw-field textarea {
      min-height:100px;
      resize:vertical;
    }

    .mw-field input:focus,
    .mw-field select:focus,
    .mw-field textarea:focus {
      outline:2px solid rgba(216,183,106,.3);
      border-color:#c6a454;
    }

    .mw-primary {
      padding:13px 20px;
      border:0;
      border-radius:8px;
      background:#142541;
      color:#f0d58e;
      font-weight:800;
      cursor:pointer;
    }

    .mw-primary:disabled {
      opacity:.6;
      cursor:wait;
    }

    .mw-secondary {
      padding:10px 15px;
      border:0;
      border-radius:8px;
      background:#142541;
      color:#f0d58e;
      font-size:12px;
      font-weight:800;
      cursor:pointer;
    }

    .mw-secondary:disabled {
      opacity:.6;
      cursor:wait;
    }

    .mw-feedback {
      display:none;
      margin-top:14px;
      padding:12px;
      border-radius:8px;
      font-size:13px;
    }

    .mw-feedback.success {
      display:block;
      background:#edf7f0;
      color:#287444;
    }

    .mw-feedback.error {
      display:block;
      background:#fff0f0;
      color:#a32f2f;
    }

    .mw-toolbar {
      display:flex;
      justify-content:space-between;
      flex-wrap:wrap;
      gap:12px;
      margin-bottom:16px;
    }

    .mw-toolbar select,
    .mw-toolbar input {
      min-width:180px;
      padding:11px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:white;
      color:#172942;
      font:inherit;
      font-size:13px;
    }

    .mw-request {
      padding:19px 0;
      border-bottom:1px solid #edf0f5;
    }

    .mw-request:last-child {border-bottom:0;}

    .mw-request-top {
      display:flex;
      justify-content:space-between;
      align-items:flex-start;
      flex-wrap:wrap;
      gap:12px;
    }

    .mw-request h3 {
      margin:0 0 6px;
      color:#142541;
      font-size:15px;
    }

    .mw-request p {
      margin:5px 0;
      color:#718096;
      font-size:12px;
      line-height:1.6;
    }

    .mw-tags {
      display:flex;
      flex-wrap:wrap;
      gap:7px;
      margin-top:9px;
    }

    .mw-tag {
      display:inline-block;
      padding:5px 9px;
      border-radius:20px;
      background:#edf1f6;
      color:#46566d;
      font-size:10px;
      font-weight:800;
    }

    .mw-priority-high,
    .mw-priority-emergency {
      background:#fff0ed;
      color:#b43b2b;
    }

    .mw-priority-low {
      background:#edf7f0;
      color:#287444;
    }

    .mw-edit-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:12px;
      margin-top:17px;
      padding:15px;
      border:1px solid #edf0f5;
      border-radius:10px;
      background:#fafbfd;
    }

    .mw-edit-grid .mw-field label {
      font-size:11px;
    }

    .mw-edit-grid input,
    .mw-edit-grid select {
      padding:10px;
      border:1px solid #dce2eb;
      border-radius:7px;
      background:white;
      color:#172942;
      font:inherit;
      font-size:12px;
      width:100%;
    }

    .mw-save-row {
      display:flex;
      justify-content:flex-end;
      margin-top:12px;
    }

    .mw-empty {
      padding:25px 10px;
      text-align:center;
      color:#718096;
      font-size:13px;
    }

    .mw-location {
      color:#718096;
      font-size:12px;
    }

    /* EXPENSE MANAGEMENT */

    .mw-expense-panel {
      margin-top:17px;
      padding:16px;
      border:1px solid #e5eaf1;
      border-radius:10px;
      background:#fbfcfe;
    }

    .mw-expense-heading {
      margin-bottom:13px;
      color:#142541;
      font-size:14px;
      font-weight:900;
    }

    .mw-expense-totals {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:10px;
      margin-bottom:16px;
    }

    .mw-expense-total {
      padding:13px;
      border:1px solid #e5eaf1;
      border-radius:8px;
      background:white;
    }

    .mw-expense-total small {
      display:block;
      margin-bottom:7px;
      color:#718096;
      font-size:11px;
    }

    .mw-expense-total strong {
      display:block;
      color:#142541;
      font-size:17px;
      overflow-wrap:anywhere;
    }

    .mw-expense-history-title {
      margin:16px 0 9px;
      color:#46566d;
      font-size:12px;
      font-weight:900;
    }

    .mw-expense-row {
      display:flex;
      justify-content:space-between;
      align-items:flex-start;
      gap:12px;
      padding:11px 0;
      border-bottom:1px solid #edf0f5;
    }

    .mw-expense-row:last-child {border-bottom:0;}

    .mw-expense-row strong {
      display:block;
      color:#142541;
      font-size:12px;
      margin-bottom:4px;
    }

    .mw-expense-row small {
      display:block;
      color:#718096;
      font-size:11px;
      line-height:1.5;
    }

    .mw-expense-amount {
      flex-shrink:0;
      color:#142541;
      font-size:12px;
      font-weight:900;
      text-align:right;
    }

    .mw-expense-form {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:11px;
      margin-top:14px;
      padding-top:15px;
      border-top:1px solid #e5eaf1;
    }

    .mw-expense-form .mw-field label {
      font-size:11px;
    }

    .mw-expense-form input,
    .mw-expense-form select {
      padding:10px;
      border:1px solid #dce2eb;
      border-radius:7px;
      background:white;
      color:#172942;
      font:inherit;
      font-size:12px;
      width:100%;
    }

    .mw-expense-form .mw-field.full {
      grid-column:1/-1;
    }

    .mw-expense-actions {
      display:flex;
      justify-content:flex-end;
      grid-column:1/-1;
      margin-top:2px;
    }

    .mw-expense-note {
      color:#718096;
      font-size:11px;
      line-height:1.5;
      margin-top:8px;
    }

    @media(max-width:700px) {
      .mw-stats {grid-template-columns:repeat(2,minmax(0,1fr));}
      .mw-form-grid,
      .mw-edit-grid {grid-template-columns:1fr;}
      .mw-field.full {grid-column:auto;}
      .mw-container {padding:22px 14px 45px;}
      .mw-panel {padding:16px;}
      .mw-heading h1 {font-size:23px;}
      .mw-expense-form {grid-template-columns:1fr;}
      .mw-expense-form .mw-field.full,
      .mw-expense-actions {grid-column:auto;}
    }

    @media(max-width:380px) {
      .mw-stats {gap:9px;}
      .mw-stat {padding:14px;}
      .mw-stat strong {font-size:23px;}
      .mw-expense-totals {grid-template-columns:1fr;}
    }
  `;

  document.head.appendChild(styles);

  /* ---------- WORKSPACE ---------- */

  const workspace = document.createElement("section");
  workspace.id = "maintenanceWorkspace";

  workspace.innerHTML = `
    <header class="mw-header">
      <div class="mw-brand">
        ESTATE<span>PRO</span>
        <small style="display:block;font-size:10px;font-weight:500;letter-spacing:2px;color:#c4cfdf;">
          MAINTENANCE MANAGEMENT
        </small>
      </div>

      <button class="mw-close" id="mwClose" type="button">
        Close workspace
      </button>
    </header>

    <main class="mw-container">

      <div class="mw-heading">
        <div>
          <h1>Maintenance Management</h1>
          <p>Record, assign, monitor and manage property maintenance.</p>
        </div>
        <select id="mwCompany" class="mw-company" hidden></select>
      </div>

      <div class="mw-stats">
        <div class="mw-stat">
          <small>Total requests</small>
          <strong id="mwTotal">0</strong>
        </div>
        <div class="mw-stat">
          <small>Pending</small>
          <strong id="mwPending">0</strong>
        </div>
        <div class="mw-stat">
          <small>In progress</small>
          <strong id="mwProgress">0</strong>
        </div>
        <div class="mw-stat">
          <small>Completed</small>
          <strong id="mwCompleted">0</strong>
        </div>
      </div>

      <section class="mw-panel">
        <h2>＋ Register maintenance request</h2>

        <form id="mwForm">
          <div class="mw-form-grid">

            <div class="mw-field full">
              <label for="mwTitle">Request title *</label>
              <input id="mwTitle" required
                placeholder="e.g. Faulty water pump">
            </div>

            <div class="mw-field">
              <label for="mwEstate">Estate *</label>
              <select id="mwEstate" required>
                <option value="">Select estate</option>
              </select>
            </div>

            <div class="mw-field">
              <label for="mwProperty">Property</label>
              <select id="mwProperty">
                <option value="">Select property</option>
              </select>
            </div>

            <div class="mw-field">
              <label for="mwUnit">Unit</label>
              <select id="mwUnit">
                <option value="">Select unit</option>
              </select>
            </div>

            <div class="mw-field">
              <label for="mwCategory">Category</label>
              <select id="mwCategory">
                <option>General</option>
                <option>Electrical</option>
                <option>Plumbing</option>
                <option>Structural</option>
                <option>Painting</option>
                <option>Security</option>
                <option>Cleaning</option>
                <option>HVAC / Air Conditioning</option>
                <option>Landscaping</option>
                <option>Other</option>
              </select>
            </div>

            <div class="mw-field">
              <label for="mwPriority">Priority *</label>
              <select id="mwPriority" required>
                <option>Low</option>
                <option selected>Medium</option>
                <option>High</option>
                <option>Emergency</option>
              </select>
            </div>

            <div class="mw-field">
              <label for="mwDueDate">Expected completion date</label>
              <input id="mwDueDate" type="date">
            </div>

            <div class="mw-field">
              <label for="mwEstimatedCost">Estimated maintenance cost (₦)</label>
              <input id="mwEstimatedCost" type="number"
                min="0" step="0.01"
                placeholder="Optional estimate">
            </div>

            <div class="mw-field full">
              <label for="mwDescription">Description of the problem *</label>
              <textarea id="mwDescription" required
                placeholder="Describe the fault or maintenance work required..."></textarea>
            </div>

          </div>

          <button class="mw-primary" id="mwSubmit" type="submit">
            Save maintenance request
          </button>

          <div class="mw-feedback" id="mwFeedback"></div>
        </form>
      </section>

      <section class="mw-panel">
        <h2>Maintenance requests</h2>

        <div class="mw-toolbar">
          <input id="mwSearch" type="search"
            placeholder="Search requests...">

          <select id="mwFilter">
            <option value="">All statuses</option>
            <option>Pending</option>
            <option>Assigned</option>
            <option>In Progress</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>
        </div>

        <div id="mwRequestList">
          <div class="mw-empty">Loading maintenance requests...</div>
        </div>
      </section>

    </main>
  `;

  document.body.appendChild(workspace);

  /* ---------- HELPERS ---------- */

  function feedback(message, type = "success") {
    const box = $("#mwFeedback");
    box.textContent = message;
    box.className = "mw-feedback " + type;
  }

  function setOptions(select, rows, placeholder, labelField) {
    select.replaceChildren();

    const first = document.createElement("option");
    first.value = "";
    first.textContent = placeholder;
    select.append(first);

    rows.forEach(row => {
      const option = document.createElement("option");
      option.value = row.id;
      option.textContent = row[labelField] || "Unnamed";
      select.append(option);
    });
  }

  function safeDate(value) {
    if (!value) return "Not specified";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not specified";

    return date.toLocaleDateString();
  }

  function localDateValue(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function money(value) {
    const amount = Number(value || 0);

    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  function showError(message) {
    $("#mwRequestList").textContent = message;
  }

  function makeField(labelText, control) {
    const wrapper = document.createElement("div");
    wrapper.className = "mw-field";

    const label = document.createElement("label");
    label.textContent = labelText;

    wrapper.append(label, control);
    return wrapper;
  }

  function makeInput(value, placeholder = "", type = "text") {
    const input = document.createElement("input");
    input.type = type;
    input.value = value || "";
    input.placeholder = placeholder;
    return input;
  }

  function makeSelect(values, selected) {
    const select = document.createElement("select");

    values.forEach(value => {
      const option = new Option(value, value);
      select.append(option);
    });

    select.value = selected || values[0];
    return select;
  }

  /* ---------- ACCESS CONTROL ---------- */

  async function loadAccess() {
    const { data: sessionData, error: sessionError } =
      await db.auth.getSession();

    if (sessionError) throw sessionError;

    currentUser = sessionData.session?.user;

    if (!currentUser) {
      throw new Error("Please sign in to access Maintenance Management.");
    }

    const { data: platformRole, error: platformError } =
      await db.from("platform_roles")
        .select("role")
        .eq("user_id", currentUser.id)
        .maybeSingle();

    if (platformError) throw platformError;

    isSuperAdmin = platformRole?.role === "super_admin";

    if (isSuperAdmin) {
      const { data, error } = await db
        .from("organizations")
        .select("id,name")
        .order("name");

      if (error) throw error;

      organizations = data || [];

    } else {
      const { data: memberships, error } = await db
        .from("organization_memberships")
        .select("organization_id,role")
        .eq("user_id", currentUser.id)
        .eq("is_active", true);

      if (error) throw error;

      const allowed = (memberships || []).filter(m =>
        ["company_admin", "estate_admin", "staff"].includes(m.role)
      );

      const ids = [...new Set(allowed.map(m => m.organization_id))];

      if (!ids.length) {
        throw new Error(
          "Your account does not have permission to manage maintenance requests."
        );
      }

      const { data, error: orgError } = await db
        .from("organizations")
        .select("id,name")
        .in("id", ids)
        .order("name");

      if (orgError) throw orgError;

      organizations = data || [];
    }

    if (!organizations.length) {
      throw new Error("No management companies are available to this account.");
    }

    const companySelect = $("#mwCompany");
    companySelect.hidden = !isSuperAdmin;

    setOptions(companySelect, organizations, "Select company", "name");

    if (isSuperAdmin) {
      companySelect.insertBefore(
        new Option("All companies", "ALL"),
        companySelect.options[1] || null
      );

      companySelect.value = "ALL";
      activeOrganizationId = "ALL";
    } else {
      activeOrganizationId = organizations[0].id;
    }
  }

  /* ---------- LOAD LOCATION DATA ---------- */

  async function loadLocations() {
    const orgIds = activeOrganizationId === "ALL"
      ? organizations.map(o => o.id)
      : [activeOrganizationId];

    if (!orgIds.length) return;

    const { data: estateData, error: estateError } = await db
      .from("estates")
      .select("id,name,organization_id")
      .in("organization_id", orgIds)
      .order("name");

    if (estateError) throw estateError;

    estates = estateData || [];

    setOptions($("#mwEstate"), estates, "Select estate", "name");

    properties = [];
    units = [];

    $("#mwProperty").innerHTML =
      '<option value="">Select property</option>';

    $("#mwUnit").innerHTML =
      '<option value="">Select unit</option>';
  }

  async function loadProperties(estateId) {
    properties = [];
    units = [];

    $("#mwProperty").innerHTML =
      '<option value="">Select property</option>';

    $("#mwUnit").innerHTML =
      '<option value="">Select unit</option>';

    if (!estateId) return;

    const { data, error } = await db
      .from("properties")
      .select("id,property_name,estate_id")
      .eq("estate_id", estateId)
      .order("property_name");

    if (error) throw error;

    properties = data || [];

    setOptions(
      $("#mwProperty"),
      properties,
      "Select property",
      "property_name"
    );
  }

  async function loadUnits(propertyId) {
    units = [];

    $("#mwUnit").innerHTML =
      '<option value="">Select unit</option>';

    if (!propertyId) return;

    const { data, error } = await db
      .from("property_units")
      .select("id,unit_code,property_id")
      .eq("property_id", propertyId)
      .order("unit_code");

    if (error) throw error;

    units = data || [];

    setOptions(
      $("#mwUnit"),
      units,
      "Select unit",
      "unit_code"
    );
  }

  /* ---------- LOAD MAINTENANCE EXPENSES ---------- */

  async function loadExpenses() {
    expensesByRequest = new Map();

    const requestIds = requests.map(request => request.id);

    if (!requestIds.length) return;

    const { data, error } = await db
      .from("maintenance_expenses")
      .select(`
        id,
        maintenance_request_id,
        organization_id,
        expense_type,
        description,
        amount,
        currency_code,
        vendor_name,
        expense_date,
        recorded_by,
        created_at
      `)
      .in("maintenance_request_id", requestIds)
      .order("expense_date", { ascending: false });

    if (error) throw error;

    (data || []).forEach(expense => {
      const requestId = expense.maintenance_request_id;

      if (!expensesByRequest.has(requestId)) {
        expensesByRequest.set(requestId, []);
      }

      expensesByRequest.get(requestId).push(expense);
    });
  }

  /* ---------- EXPENSE HISTORY AND FORM ---------- */

  function buildExpensePanel(request) {
    const panel = document.createElement("section");
    panel.className = "mw-expense-panel";

    const heading = document.createElement("div");
    heading.className = "mw-expense-heading";
    heading.textContent = "Maintenance expenses & history";

    const expenses = expensesByRequest.get(request.id) || [];

    const actualTotal = expenses.reduce(
      (total, expense) => total + Number(expense.amount || 0),
      0
    );

    const estimated = Number(request.estimated_cost || 0);

    const totals = document.createElement("div");
    totals.className = "mw-expense-totals";

    const estimatedBox = document.createElement("div");
    estimatedBox.className = "mw-expense-total";

    const estimatedLabel = document.createElement("small");
    estimatedLabel.textContent = "Estimated cost";

    const estimatedValue = document.createElement("strong");
    estimatedValue.textContent = money(estimated);

    estimatedBox.append(estimatedLabel, estimatedValue);

    const actualBox = document.createElement("div");
    actualBox.className = "mw-expense-total";

    const actualLabel = document.createElement("small");
    actualLabel.textContent = "Actual expenditure";

    const actualValue = document.createElement("strong");
    actualValue.textContent = money(actualTotal);

    actualBox.append(actualLabel, actualValue);
    totals.append(estimatedBox, actualBox);

    const historyTitle = document.createElement("div");
    historyTitle.className = "mw-expense-history-title";
    historyTitle.textContent = `Expense history (${expenses.length})`;

    const history = document.createElement("div");

    if (!expenses.length) {
      const empty = document.createElement("p");
      empty.className = "mw-expense-note";
      empty.textContent = "No expenses have been recorded for this request yet.";
      history.append(empty);
    } else {
      expenses.forEach(expense => {
        const row = document.createElement("div");
        row.className = "mw-expense-row";

        const information = document.createElement("div");

        const name = document.createElement("strong");
        name.textContent =
          `${expense.expense_type || "Other"} — ${expense.description || "Expense"}`;

        const details = document.createElement("small");
        details.textContent = [
          expense.vendor_name ? `Vendor: ${expense.vendor_name}` : "",
          `Date: ${safeDate(expense.expense_date)}`
        ].filter(Boolean).join(" · ");

        information.append(name, details);

        const amount = document.createElement("div");
        amount.className = "mw-expense-amount";
        amount.textContent = money(expense.amount);

        row.append(information, amount);
        history.append(row);
      });
    }

    const form = document.createElement("form");
    form.className = "mw-expense-form";

    const typeSelect = makeSelect(expenseTypes, "Labour");
    const amountInput = makeInput("", "Enter amount", "number");
    amountInput.min = "0.01";
    amountInput.step = "0.01";
    amountInput.required = true;

    const descriptionInput = makeInput(
      "",
      "e.g. Replacement of damaged pipe"
    );
    descriptionInput.required = true;

    const vendorInput = makeInput(
      "",
      "Contractor or supplier name (optional)"
    );

    const dateInput = makeInput(
      localDateValue(new Date()),
      "",
      "date"
    );
    dateInput.required = true;

    const typeField = makeField("Expense type", typeSelect);
    const amountField = makeField("Amount (₦)", amountInput);
    const descriptionField = makeField("Description", descriptionInput);
    descriptionField.classList.add("full");

    const vendorField = makeField("Vendor / contractor", vendorInput);
    const dateField = makeField("Expense date", dateInput);

    const actions = document.createElement("div");
    actions.className = "mw-expense-actions";

    const saveExpenseButton = document.createElement("button");
    saveExpenseButton.type = "submit";
    saveExpenseButton.className = "mw-secondary";
    saveExpenseButton.textContent = "＋ Add expense";

    actions.append(saveExpenseButton);

    form.append(
      typeField,
      amountField,
      descriptionField,
      vendorField,
      dateField,
      actions
    );

    form.addEventListener("submit", async event => {
      event.preventDefault();

      const amount = Number(amountInput.value);

      if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid expense amount greater than zero.");
        return;
      }

      if (!descriptionInput.value.trim()) {
        alert("Enter a description for this expense.");
        return;
      }

      saveExpenseButton.disabled = true;
      saveExpenseButton.textContent = "Saving expense...";

      try {
        const expenseRecord = {
          maintenance_request_id: request.id,
          organization_id: request.organization_id,
          expense_type: typeSelect.value,
          description: descriptionInput.value.trim(),
          amount,
          currency_code: request.currency_code || "NGN",
          vendor_name: vendorInput.value.trim() || null,
          expense_date: dateInput.value,
          recorded_by: currentUser.id
        };

        const { error } = await db
          .from("maintenance_expenses")
          .insert(expenseRecord);

        if (error) throw error;

        await loadExpenses();
        renderRequests();

        alert("Maintenance expense successfully recorded.");

      } catch (error) {
        console.error("Expense recording failed:", error);

        alert(
          "Could not save this expense: " +
          (error.message || "Please try again.")
        );

        saveExpenseButton.disabled = false;
        saveExpenseButton.textContent = "＋ Add expense";
      }
    });

    panel.append(
      heading,
      totals,
      historyTitle,
      history,
      form
    );

    return panel;
  }

  /* ---------- REQUEST LIST ---------- */

  async function loadRequests() {
    $("#mwRequestList").textContent = "Loading requests...";

    const orgIds = activeOrganizationId === "ALL"
      ? organizations.map(o => o.id)
      : [activeOrganizationId];

    const { data, error } = await db
      .from("maintenance_requests")
      .select(`
        id,
        organization_id,
        estate_id,
        property_id,
        unit_id,
        title,
        description,
        category,
        priority,
        status,
        due_date,
        reported_at,
        estimated_cost,
        actual_cost,
        assigned_name,
        contractor_name,
        contractor_phone,
        currency_code
      `)
      .in("organization_id", orgIds)
      .order("reported_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    requests = data || [];

    try {
      await loadExpenses();
    } catch (expenseError) {
      console.error("Could not load maintenance expenses:", expenseError);
      expensesByRequest = new Map();
    }

    renderRequests();
    updateStats();
  }

  function updateStats() {
    $("#mwTotal").textContent = requests.length;

    $("#mwPending").textContent =
      requests.filter(r => r.status === "Pending").length;

    $("#mwProgress").textContent =
      requests.filter(r => r.status === "In Progress").length;

    $("#mwCompleted").textContent =
      requests.filter(r => r.status === "Completed").length;
  }

  function renderRequests() {
    const list = $("#mwRequestList");
    list.replaceChildren();

    const filter = $("#mwFilter").value;
    const search = $("#mwSearch").value.trim().toLowerCase();

    const visible = requests.filter(request => {
      const matchesStatus = !filter || request.status === filter;

      const text = [
        request.title,
        request.description,
        request.category,
        request.priority,
        request.status,
        request.assigned_name,
        request.contractor_name
      ].filter(Boolean).join(" ").toLowerCase();

      return matchesStatus && text.includes(search);
    });

    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "mw-empty";

      empty.textContent = requests.length
        ? "No requests match your search."
        : "No maintenance requests have been recorded yet.";

      list.append(empty);
      return;
    }

    visible.forEach(request => {
      const item = document.createElement("article");
      item.className = "mw-request";

      const top = document.createElement("div");
      top.className = "mw-request-top";

      const details = document.createElement("div");

      const title = document.createElement("h3");
      title.textContent = request.title || "Untitled request";

      const description = document.createElement("p");
      description.textContent = request.description || "";

      const estate = estates.find(e => e.id === request.estate_id);
      const property = properties.find(p => p.id === request.property_id);
      const unit = units.find(u => u.id === request.unit_id);

      const location = document.createElement("p");
      location.className = "mw-location";

      location.textContent = [
        estate?.name || "Estate",
        property?.property_name || "",
        unit?.unit_code || ""
      ].filter(Boolean).join(" · ");

      const tags = document.createElement("div");
      tags.className = "mw-tags";

      const priorityTag = document.createElement("span");
      const priorityValue = request.priority || "Medium";

      priorityTag.className =
        "mw-tag mw-priority-" + priorityValue.toLowerCase();

      priorityTag.textContent = priorityValue + " priority";

      const categoryTag = document.createElement("span");
      categoryTag.className = "mw-tag";
      categoryTag.textContent = request.category || "General";

      const dateTag = document.createElement("span");
      dateTag.className = "mw-tag";
      dateTag.textContent =
        "Reported " + safeDate(request.reported_at);

      const statusTag = document.createElement("span");
      statusTag.className = "mw-tag";
      statusTag.textContent = request.status || "Pending";

      tags.append(priorityTag, categoryTag, dateTag, statusTag);
      details.append(title, description, location, tags);

      top.append(details);
      item.append(top);

      if (request.due_date) {
        const due = document.createElement("p");
        due.textContent =
          "Expected completion: " + safeDate(request.due_date);
        item.append(due);
      }

      /* Assignment and tracking controls */

      const editGrid = document.createElement("div");
      editGrid.className = "mw-edit-grid";

      const assignedInput = makeInput(
        request.assigned_name,
        "Enter technician or staff name"
      );

      const contractorInput = makeInput(
        request.contractor_name,
        "Enter contractor or company name"
      );

      const phoneInput = makeInput(
        request.contractor_phone,
        "Contractor phone number",
        "tel"
      );

      const prioritySelect = makeSelect(
        priorities,
        request.priority || "Medium"
      );

      const statusSelect = makeSelect(
        statuses,
        request.status || "Pending"
      );

      editGrid.append(
        makeField("Assigned technician / staff", assignedInput),
        makeField("Contractor / company", contractorInput),
        makeField("Contractor phone", phoneInput),
        makeField("Priority", prioritySelect),
        makeField("Request status", statusSelect)
      );

      const saveRow = document.createElement("div");
      saveRow.className = "mw-save-row";

      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.className = "mw-secondary";
      saveButton.textContent = "Save updates";

      saveButton.addEventListener("click", async () => {
        await saveRequestUpdates(request, {
          assigned_name: assignedInput.value.trim() || null,
          contractor_name: contractorInput.value.trim() || null,
          contractor_phone: phoneInput.value.trim() || null,
          priority: prioritySelect.value,
          status: statusSelect.value
        }, saveButton);
      });

      saveRow.append(saveButton);
      item.append(editGrid, saveRow);

      /* Expense history and recording form */

      item.append(buildExpensePanel(request));

      list.append(item);
    });
  }

  /* ---------- SAVE ASSIGNMENT AND TRACKING ---------- */

  async function saveRequestUpdates(request, values, button) {
    button.disabled = true;
    button.textContent = "Saving...";

    const now = new Date().toISOString();

    const updateData = {
      assigned_name: values.assigned_name,
      contractor_name: values.contractor_name,
      contractor_phone: values.contractor_phone,
      priority: values.priority,
      status: values.status,
      updated_at: now,
      completed_at: values.status === "Completed" ? now : null
    };

    try {
      const { error } = await db
        .from("maintenance_requests")
        .update(updateData)
        .eq("id", request.id);

      if (error) throw error;

      Object.assign(request, updateData);

      updateStats();
      renderRequests();

      alert("Maintenance request successfully updated.");

    } catch (error) {
      console.error("Maintenance update failed:", error);

      alert(
        "Could not save maintenance updates: " +
        (error.message || "Please try again.")
      );

      button.disabled = false;
      button.textContent = "Save updates";
    }
  }

  /* ---------- REGISTER REQUEST ---------- */

  $("#mwForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#mwSubmit");
    button.disabled = true;
    button.textContent = "Saving request...";

    try {
      const estateId = $("#mwEstate").value;
      const estate = estates.find(e => e.id === estateId);

      if (!estate) {
        throw new Error("Please select a valid estate.");
      }

      const propertyId = $("#mwProperty").value || null;
      const unitId = $("#mwUnit").value || null;

      if (propertyId &&
          !properties.some(p => p.id === propertyId)) {
        throw new Error("Please select a valid property.");
      }

      if (unitId && !units.some(u => u.id === unitId)) {
        throw new Error("Please select a valid unit.");
      }

      const estimatedCostValue = $("#mwEstimatedCost").value;

      const estimatedCost = estimatedCostValue === ""
        ? 0
        : Number(estimatedCostValue);

      if (!Number.isFinite(estimatedCost) || estimatedCost < 0) {
        throw new Error("Please enter a valid estimated maintenance cost.");
      }

      const record = {
        organization_id: estate.organization_id,
        estate_id: estate.id,
        property_id: propertyId,
        unit_id: unitId,
        title: $("#mwTitle").value.trim(),
        description: $("#mwDescription").value.trim(),
        category: $("#mwCategory").value,
        priority: $("#mwPriority").value,
        status: "Pending",
        due_date: $("#mwDueDate").value || null,
        estimated_cost: estimatedCost,
        reported_by: currentUser.id,
        created_by: currentUser.id
      };

      const { error } = await db
        .from("maintenance_requests")
        .insert(record);

      if (error) throw error;

      $("#mwForm").reset();

      feedback("Maintenance request successfully recorded.");

      await loadRequests();

    } catch (error) {
      feedback(
        error.message || "Unable to save request.",
        "error"
      );
    } finally {
      button.disabled = false;
      button.textContent = "Save maintenance request";
    }
  });

  /* ---------- EVENTS ---------- */

  $("#mwClose").addEventListener("click", () => {
    workspace.classList.remove("open");

    document.dispatchEvent(
      new CustomEvent("estatepro:maintenance-closed")
    );
  });

  $("#mwEstate").addEventListener("change", async () => {
    try {
      await loadProperties($("#mwEstate").value);
    } catch (error) {
      alert(error.message);
    }
  });

  $("#mwProperty").addEventListener("change", async () => {
    try {
      await loadUnits($("#mwProperty").value);
    } catch (error) {
      alert(error.message);
    }
  });

  $("#mwCompany").addEventListener("change", async () => {
    activeOrganizationId = $("#mwCompany").value;

    try {
      await loadLocations();
      await loadRequests();
    } catch (error) {
      alert(error.message);
    }
  });

  $("#mwSearch").addEventListener("input", renderRequests);
  $("#mwFilter").addEventListener("change", renderRequests);

  /* ---------- OPEN WORKSPACE ---------- */

  window.estateProOpenMaintenance = async function() {
    workspace.classList.add("open");

    $("#mwRequestList").textContent =
      "Loading maintenance workspace...";

    try {
      await loadAccess();
      await loadLocations();
      await loadRequests();

    } catch (error) {
      showError(
        error.message || "Unable to load Maintenance Management."
      );
    }
  };

  console.log("EstatePro Maintenance Management loaded.");
})();
