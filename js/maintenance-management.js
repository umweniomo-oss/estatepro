
/* =====================================================
   ESTATEPRO — MAINTENANCE MANAGEMENT
   PART 1: REQUEST REGISTRATION + REQUEST TRACKING
   ===================================================== */

(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) {
    console.error("Maintenance: Supabase client unavailable.");
    return;
  }

  const $ = (s, root = document) => root.querySelector(s);

  let currentUser = null;
  let organizations = [];
  let activeOrganizationId = null;
  let estates = [];
  let properties = [];
  let units = [];
  let requests = [];
  let isSuperAdmin = false;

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

    .mw-primary:disabled {opacity:.6;cursor:wait;}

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
      padding:17px 0;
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

    .mw-priority-low {background:#edf7f0;color:#287444;}

    .mw-status-control {
      min-width:145px;
      padding:9px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:white;
      color:#172942;
      font:inherit;
      font-size:12px;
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

    @media(max-width:700px) {
      .mw-stats {grid-template-columns:repeat(2,minmax(0,1fr));}
      .mw-form-grid {grid-template-columns:1fr;}
      .mw-field.full {grid-column:auto;}
      .mw-container {padding:22px 14px 45px;}
      .mw-panel {padding:16px;}
      .mw-heading h1 {font-size:23px;}
    }

    @media(max-width:380px) {
      .mw-stats {grid-template-columns:1fr 1fr;gap:9px;}
      .mw-stat {padding:14px;}
      .mw-stat strong {font-size:23px;}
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

      <button class="mw-close" id="mwClose">Close workspace</button>
    </header>

    <main class="mw-container">

      <div class="mw-heading">
        <div>
          <h1>Maintenance Management</h1>
          <p>Record, monitor and manage property maintenance requests.</p>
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
    return new Date(value).toLocaleDateString();
  }

  function showError(message) {
    $("#mwRequestList").textContent = message;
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

    const estateSelect = $("#mwEstate");
    setOptions(estateSelect, estates, "Select estate", "name");

    properties = [];
    units = [];

    $("#mwProperty").innerHTML = '<option value="">Select property</option>';
    $("#mwUnit").innerHTML = '<option value="">Select unit</option>';
  }

  async function loadProperties(estateId) {
    properties = [];
    units = [];

    $("#mwProperty").innerHTML = '<option value="">Select property</option>';
    $("#mwUnit").innerHTML = '<option value="">Select unit</option>';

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

    $("#mwUnit").innerHTML = '<option value="">Select unit</option>';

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
        actual_cost
      `)
      .in("organization_id", orgIds)
      .order("reported_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    requests = data || [];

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
        request.status
      ].join(" ").toLowerCase();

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
      title.textContent = request.title;

      const description = document.createElement("p");
      description.textContent = request.description;

      const estate = estates.find(e => e.id === request.estate_id);
      const property = properties.find(p => p.id === request.property_id);
      const unit = units.find(u => u.id === request.unit_id);

      const location = document.createElement("p");
      location.className = "mw-location";

      const estateName = estate?.name || "Estate";
      const propertyName = property?.property_name || "";
      const unitName = unit?.unit_code || "";

      location.textContent = [
        estateName,
        propertyName,
        unitName
      ].filter(Boolean).join(" · ");

      const tags = document.createElement("div");
      tags.className = "mw-tags";

      const priority = document.createElement("span");
      priority.className = "mw-tag mw-priority-" +
        request.priority.toLowerCase();
      priority.textContent = request.priority + " priority";

      const category = document.createElement("span");
      category.className = "mw-tag";
      category.textContent = request.category;

      const date = document.createElement("span");
      date.className = "mw-tag";
      date.textContent = "Reported " + safeDate(request.reported_at);

      tags.append(priority, category, date);
      details.append(title, description, location, tags);

      const status = document.createElement("select");
      status.className = "mw-status-control";
      status.setAttribute("aria-label", "Update request status");

      [
        "Pending",
        "Assigned",
        "In Progress",
        "Completed",
        "Cancelled"
      ].forEach(value => {
        const option = new Option(value, value);
        status.append(option);
      });

      status.value = request.status;

      status.addEventListener("change", async () => {
        await updateStatus(request, status);
      });

      top.append(details, status);
      item.append(top);

      if (request.due_date) {
        const due = document.createElement("p");
        due.textContent = "Expected completion: " + safeDate(request.due_date);
        item.append(due);
      }

      list.append(item);
    });
  }

  /* ---------- UPDATE STATUS ---------- */

  async function updateStatus(request, select) {
    select.disabled = true;

    const newStatus = select.value;

    const updateData = {
      status: newStatus,
      updated_at: new Date().toISOString()
    };

    if (newStatus === "Completed") {
      updateData.completed_at = new Date().toISOString();
    } else {
      updateData.completed_at = null;
    }

    const { error } = await db
      .from("maintenance_requests")
      .update(updateData)
      .eq("id", request.id);

    select.disabled = false;

    if (error) {
      alert("Could not update request: " + error.message);
      select.value = request.status;
      return;
    }

    request.status = newStatus;
    updateStats();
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
      feedback(error.message || "Unable to save request.", "error");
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

    $("#mwRequestList").textContent = "Loading maintenance workspace...";

    try {
      await loadAccess();
      await loadLocations();
      await loadRequests();

    } catch (error) {
      showError(error.message || "Unable to load Maintenance Management.");
    }
  };

  console.log("EstatePro Maintenance Management loaded.");
})();
