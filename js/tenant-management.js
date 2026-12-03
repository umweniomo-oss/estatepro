
/* =====================================================
   ESTATEPRO — TENANT MANAGEMENT
   TENANT REGISTRATION + TENANCY MANAGEMENT
   AGREEMENT GENERATION + SIGNATURE REVIEW
   ===================================================== */

(() => {
  "use strict";

  const supabase = window.supabaseClient;

  if (!supabase) {
    console.error("EstatePro: Supabase client unavailable.");
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);

  let currentUser = null;
  let activeOrganizationId = null;
  let memberships = [];
  let tenants = [];
  let availableUnits = [];
  let editingTenantId = null;
  let mounted = false;
  let loading = false;

  const BUCKET = "tenancy-agreements";

  /* ---------- STYLES ---------- */

  const styles = document.createElement("style");

  styles.textContent = `
    #tenantManagementModule { margin-top:25px; }

    .tm-panel {
      margin-top:20px;
      padding:20px;
      border:1px solid #e5eaf1;
      border-radius:13px;
      background:#fff;
    }

    .tm-panel h3 {
      margin:0 0 16px;
      color:#142541;
      font-size:17px;
    }

    .tm-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:13px;
    }

    .tm-field {
      display:flex;
      flex-direction:column;
      gap:7px;
    }

    .tm-field.full { grid-column:1/-1; }

    .tm-field label {
      color:#46566d;
      font-size:12px;
      font-weight:800;
    }

    .tm-field input,.tm-field select,.tm-field textarea {
      box-sizing:border-box;
      width:100%;
      padding:12px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:#fff;
      color:#172942;
      font:inherit;
      font-size:13px;
    }

    .tm-field textarea { min-height:75px; }

    .tm-btn {
      margin-top:15px;
      padding:12px 18px;
      border:0;
      border-radius:8px;
      background:#142541;
      color:#f0d58e;
      font-weight:800;
      cursor:pointer;
    }

    .tm-btn.secondary {
      margin-left:7px;
      border:1px solid #dce2eb;
      background:#fff;
      color:#46566d;
    }

    .tm-btn:disabled,.tm-small-btn:disabled {
      opacity:.6;
      cursor:wait;
    }

    .tm-feedback {
      display:none;
      margin-top:13px;
      padding:12px;
      border-radius:8px;
      font-size:13px;
      line-height:1.5;
    }

    .tm-feedback.success {
      display:block;
      background:#edf7f0;
      color:#287444;
    }

    .tm-feedback.error {
      display:block;
      background:#fff0f0;
      color:#a32f2f;
    }

    .tm-record {
      padding:15px 0;
      border-bottom:1px solid #edf0f5;
    }

    .tm-record:last-child { border-bottom:0; }

    .tm-record strong {
      display:block;
      color:#142541;
      font-size:14px;
    }

    .tm-record small {
      display:block;
      margin-top:5px;
      color:#718096;
      font-size:12px;
      line-height:1.6;
      overflow-wrap:anywhere;
    }

    .tm-tag {
      display:inline-block;
      margin-top:8px;
      padding:5px 9px;
      border-radius:20px;
      background:#edf2f8;
      color:#40536e;
      font-size:10px;
      font-weight:800;
      text-transform:uppercase;
    }

    .tm-empty {
      padding:18px 5px;
      color:#718096;
      text-align:center;
      font-size:13px;
      line-height:1.6;
    }

    .tm-record-actions {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
      margin-top:10px;
    }

    .tm-small-btn {
      padding:8px 12px;
      border:1px solid #d8b76a;
      border-radius:7px;
      background:#142541;
      color:#f0d58e;
      font-size:11px;
      font-weight:800;
      cursor:pointer;
    }

    .tm-small-btn.light {
      background:#fff;
      color:#142541;
      border-color:#dce2eb;
    }

    .tm-small-btn.danger {
      background:#fff0f0;
      color:#a32f2f;
      border-color:#f0cccc;
    }

    @media(max-width:600px) {
      .tm-grid { grid-template-columns:1fr; }
      .tm-field.full { grid-column:auto; }
      .tm-panel { padding:15px; }
    }
  `;

  document.head.appendChild(styles);

  /* ---------- MODULE INTERFACE ---------- */

  const module = document.createElement("section");
  module.id = "tenantManagementModule";
  module.className = "ca-section";

  module.innerHTML = `
    <h2>Tenant Management</h2>

    <div class="tm-panel">
      <h3 id="tmTenantFormTitle">Register New Tenant</h3>

      <form id="tmTenantForm">
        <div class="tm-grid">

          <div class="tm-field full">
            <label>Full Name *</label>
            <input id="tmFullName" required>
          </div>

          <div class="tm-field">
            <label>Email Address</label>
            <input id="tmEmail" type="email">
          </div>

          <div class="tm-field">
            <label>Phone Number</label>
            <input id="tmPhone" type="tel">
          </div>

          <div class="tm-field full">
            <label>Residential Address</label>
            <textarea id="tmAddress"></textarea>
          </div>

          <div class="tm-field">
            <label>Emergency Contact Name</label>
            <input id="tmEmergencyName">
          </div>

          <div class="tm-field">
            <label>Emergency Contact Phone</label>
            <input id="tmEmergencyPhone" type="tel">
          </div>

          <div class="tm-field full">
            <label>Additional Notes</label>
            <textarea id="tmNotes"></textarea>
          </div>

        </div>

        <button class="tm-btn" id="tmSaveTenant" type="submit">
          Register Tenant
        </button>

        <button class="tm-btn secondary" id="tmCancelTenant"
          type="button" style="display:none;">
          Cancel Edit
        </button>

        <div id="tmTenantFeedback" class="tm-feedback"></div>
      </form>
    </div>

    <div class="tm-panel">
      <h3>Tenant Directory</h3>
      <div id="tmTenantList">
        <div class="tm-empty">Loading tenants...</div>
      </div>
    </div>

    <div class="tm-panel">
      <h3>Allocate Unit / Create Tenancy</h3>

      <form id="tmTenancyForm">
        <div class="tm-grid">

          <div class="tm-field full">
            <label>Select Tenant *</label>
            <select id="tmSelectTenant" required>
              <option value="">Select a tenant</option>
            </select>
          </div>

          <div class="tm-field full">
            <label>Select Available Unit *</label>
            <select id="tmSelectUnit" required>
              <option value="">Select a unit</option>
            </select>
          </div>

          <div class="tm-field">
            <label>Tenancy Start Date *</label>
            <input id="tmStartDate" type="date" required>
          </div>

          <div class="tm-field">
            <label>Tenancy End Date</label>
            <input id="tmEndDate" type="date">
          </div>

          <div class="tm-field">
            <label>Monthly Rent (₦) *</label>
            <input id="tmMonthlyRent" type="number"
              min="0" step="0.01" required>
          </div>

          <div class="tm-field">
            <label>Security Deposit (₦)</label>
            <input id="tmDeposit" type="number"
              min="0" step="0.01" value="0">
          </div>

          <div class="tm-field">
            <label>Billing Frequency</label>
            <select id="tmBilling">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="biannual">Every 6 Months</option>
              <option value="annual">Annually</option>
            </select>
          </div>

          <div class="tm-field">
            <label>Rent Due Day</label>
            <input id="tmDueDay" type="number"
              min="1" max="28" value="1" required>
          </div>

          <div class="tm-field">
            <label>Initial Status</label>
            <select id="tmTenancyStatus">
              <option value="pending">Pending</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div class="tm-field">
            <label>Agreement Reference</label>
            <input id="tmAgreementReference"
              placeholder="Optional reference">
          </div>

          <div class="tm-field full">
            <label>Tenancy Notes</label>
            <textarea id="tmTenancyNotes"></textarea>
          </div>

        </div>

        <button class="tm-btn" id="tmSaveTenancy" type="submit">
          Save Tenancy
        </button>

        <div id="tmTenancyFeedback" class="tm-feedback"></div>
      </form>
    </div>

    <div class="tm-panel">
      <h3>Tenancy Directory & Agreement Management</h3>
      <div id="tmTenancyList">
        <div class="tm-empty">Loading tenancy records...</div>
      </div>
    </div>
  `;

  /* ---------- MOUNT ---------- */

  function mountModule() {
    if (mounted) return true;

    const sections = [...document.querySelectorAll(".ca-section")];

    const managementSection = sections.find(section =>
      $("h2", section)?.textContent.trim() === "Management Modules"
    );

    if (!managementSection) return false;

    managementSection.insertAdjacentElement("afterend", module);
    mounted = true;
    bindForms();

    return true;
  }

  /* ---------- HELPERS ---------- */

  function feedback(selector, message, type) {
    const element = $(selector, module);
    element.textContent = message;
    element.className = "tm-feedback " + type;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    })[char]);
  }

  function money(value) {
    return "₦" + Number(value || 0).toLocaleString("en-NG");
  }

  function makeButton(label, action, style = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tm-small-btn " + style;
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  }

  /* ---------- MEMBERSHIPS ---------- */

  async function loadMemberships() {
    const { data } = await supabase.auth.getSession();
    currentUser = data.session?.user || currentUser;

    if (!currentUser) {
      memberships = [];
      return;
    }

    const { data: rows, error } = await supabase
      .from("organization_memberships")
      .select("organization_id, role")
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .in("role", ["company_admin", "estate_admin"]);

    if (error) {
      memberships = [];
      console.error(error);
      return;
    }

    memberships = rows || [];
  }

  /* ---------- WORKSPACE REFRESH ---------- */

  async function refreshWorkspace() {
    if (loading) return;

    loading = true;

    try {
      activeOrganizationId = $("#caCompanySelect")?.value || null;

      if (!activeOrganizationId) return;

      await loadMemberships();

      const allowed = memberships.some(
        item => item.organization_id === activeOrganizationId
      );

      if (!allowed) {
        module.style.display = "none";
        return;
      }

      module.style.display = "block";

      await loadTenants();
      await Promise.all([loadUnits(), loadTenancies()]);

    } catch (error) {
      console.error("Tenant workspace refresh failed:", error);
    } finally {
      loading = false;
    }
  }

  /* ---------- TENANTS ---------- */

  async function loadTenants() {
    const list = $("#tmTenantList", module);
    list.textContent = "Loading tenants...";

    const { data, error } = await supabase
      .from("tenants")
      .select(`
        id, full_name, email, phone, address,
        emergency_contact_name, emergency_contact_phone,
        notes, status, created_at
      `)
      .eq("organization_id", activeOrganizationId)
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = "Unable to load tenants: " + error.message;
      return;
    }

    tenants = data || [];
    list.innerHTML = "";

    if (!tenants.length) {
      list.innerHTML = '<div class="tm-empty">No tenants registered yet.</div>';
    }

    tenants.forEach(tenant => {
      const record = document.createElement("article");
      record.className = "tm-record";

      const name = document.createElement("strong");
      name.textContent = tenant.full_name;

      const details = document.createElement("small");
      details.textContent = [
        tenant.email, tenant.phone, tenant.address
      ].filter(Boolean).join(" • ") || "No contact details supplied.";

      const status = document.createElement("span");
      status.className = "tm-tag";
      status.textContent = tenant.status || "Active";

      const actions = document.createElement("div");
      actions.className = "tm-record-actions";

      actions.appendChild(makeButton("Edit Tenant", () =>
        startEditingTenant(tenant)
      ));

      record.append(name, details, status, actions);
      list.appendChild(record);
    });

    refreshTenantSelector();
  }

  function refreshTenantSelector() {
    const select = $("#tmSelectTenant", module);
    const previous = select.value;

    select.innerHTML = '<option value="">Select a tenant</option>';

    tenants.filter(t => t.status === "active").forEach(tenant => {
      const option = document.createElement("option");
      option.value = tenant.id;
      option.textContent = tenant.full_name;
      select.appendChild(option);
    });

    if (tenants.some(t => t.id === previous)) select.value = previous;
  }

  /* ---------- TENANT FORMS ---------- */

  function bindForms() {
    $("#tmTenantForm", module).addEventListener("submit", saveTenant);
    $("#tmCancelTenant", module).addEventListener("click", resetTenantForm);
    $("#tmTenancyForm", module).addEventListener("submit", saveTenancy);
  }

  async function saveTenant(event) {
    event.preventDefault();

    const button = $("#tmSaveTenant", module);
    const wasEditing = Boolean(editingTenantId);

    const name = $("#tmFullName", module).value.trim();

    if (!name || !activeOrganizationId) {
      feedback("#tmTenantFeedback", "Enter a name and select a company.", "error");
      return;
    }

    button.disabled = true;
    button.textContent = wasEditing ? "Updating..." : "Registering...";

    const record = {
      organization_id: activeOrganizationId,
      full_name: name,
      email: $("#tmEmail", module).value.trim() || null,
      phone: $("#tmPhone", module).value.trim() || null,
      address: $("#tmAddress", module).value.trim() || null,
      emergency_contact_name: $("#tmEmergencyName", module).value.trim() || null,
      emergency_contact_phone: $("#tmEmergencyPhone", module).value.trim() || null,
      notes: $("#tmNotes", module).value.trim() || null
    };

    try {
      let result;

      if (wasEditing) {
        result = await supabase
          .from("tenants")
          .update(record)
          .eq("id", editingTenantId)
          .eq("organization_id", activeOrganizationId)
          .select("id")
          .maybeSingle();

        if (result.error) throw result.error;
        if (!result.data) throw new Error("Tenant could not be updated.");
      } else {
        record.created_by = currentUser?.id || null;

        result = await supabase
          .from("tenants")
          .insert(record)
          .select("id")
          .single();

        if (result.error) throw result.error;
      }

      resetTenantForm();

      feedback(
        "#tmTenantFeedback",
        wasEditing ? "Tenant details updated successfully." :
          "Tenant registered successfully.",
        "success"
      );

      await loadTenants();

    } catch (error) {
      feedback("#tmTenantFeedback",
        "Tenant could not be saved: " + error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Register Tenant";
    }
  }

  function startEditingTenant(tenant) {
    editingTenantId = tenant.id;

    $("#tmFullName", module).value = tenant.full_name || "";
    $("#tmEmail", module).value = tenant.email || "";
    $("#tmPhone", module).value = tenant.phone || "";
    $("#tmAddress", module).value = tenant.address || "";
    $("#tmEmergencyName", module).value = tenant.emergency_contact_name || "";
    $("#tmEmergencyPhone", module).value = tenant.emergency_contact_phone || "";
    $("#tmNotes", module).value = tenant.notes || "";

    $("#tmTenantFormTitle", module).textContent = "Edit Tenant";
    $("#tmSaveTenant", module).textContent = "Update Tenant";
    $("#tmCancelTenant", module).style.display = "inline-block";

    $("#tmTenantForm", module).scrollIntoView({
      behavior:"smooth", block:"center"
    });
  }

  function resetTenantForm() {
    $("#tmTenantForm", module).reset();
    editingTenantId = null;

    $("#tmTenantFormTitle", module).textContent = "Register New Tenant";
    $("#tmSaveTenant", module).textContent = "Register Tenant";
    $("#tmCancelTenant", module).style.display = "none";
    $("#tmTenantFeedback", module).className = "tm-feedback";
    $("#tmTenantFeedback", module).textContent = "";
  }

  /* ---------- AVAILABLE UNITS ---------- */

  async function loadUnits() {
    const select = $("#tmSelectUnit", module);
    select.innerHTML = '<option value="">Loading units...</option>';

    const { data: estates, error: estateError } = await supabase
      .from("estates")
      .select("id, name")
      .eq("organization_id", activeOrganizationId);

    if (estateError) throw estateError;

    if (!estates?.length) {
      availableUnits = [];
      select.innerHTML = '<option value="">No estates found</option>';
      return;
    }

    const { data: properties, error: propertyError } = await supabase
      .from("properties")
      .select("id, property_name, estate_id")
      .in("estate_id", estates.map(e => e.id));

    if (propertyError) throw propertyError;

    if (!properties?.length) {
      availableUnits = [];
      select.innerHTML = '<option value="">No properties found</option>';
      return;
    }

    const { data: units, error: unitError } = await supabase
      .from("property_units")
      .select("id, unit_code, unit_type, status, property_id, monthly_rent")
      .in("property_id", properties.map(p => p.id))
      .in("status", ["vacant", "reserved"]);

    if (unitError) throw unitError;

    const propertyMap = new Map(properties.map(p => [p.id, p]));
    const estateMap = new Map(estates.map(e => [e.id, e]));

    availableUnits = (units || []).map(unit => {
      const property = propertyMap.get(unit.property_id);
      const estate = property ? estateMap.get(property.estate_id) : null;

      return {
        ...unit,
        propertyName: property?.property_name || "Property",
        estateName: estate?.name || "Estate"
      };
    });

    select.innerHTML = '<option value="">Select an available unit</option>';

    availableUnits.forEach(unit => {
      const option = document.createElement("option");
      option.value = unit.id;
      option.textContent =
        `${unit.unit_code} — ${unit.propertyName} — ${unit.estateName}`;
      select.appendChild(option);
    });

    if (!availableUnits.length) {
      select.innerHTML =
        '<option value="">No vacant or reserved units available</option>';
    }
  }

  /* ---------- CREATE TENANCY ---------- */

  async function saveTenancy(event) {
    event.preventDefault();

    const button = $("#tmSaveTenancy", module);

    const tenantId = $("#tmSelectTenant", module).value;
    const unitId = $("#tmSelectUnit", module).value;
    const startDate = $("#tmStartDate", module).value;
    const endDate = $("#tmEndDate", module).value;
    const rent = Number($("#tmMonthlyRent", module).value);
    const deposit = Number($("#tmDeposit", module).value || 0);
    const dueDay = Number($("#tmDueDay", module).value);
    const status = $("#tmTenancyStatus", module).value;

    if (!tenantId || !unitId || !startDate || !Number.isFinite(rent)) {
      feedback("#tmTenancyFeedback",
        "Complete the tenant, unit, start date and rent fields.", "error");
      return;
    }

    if (endDate && endDate < startDate) {
      feedback("#tmTenancyFeedback",
        "End date cannot be earlier than start date.", "error");
      return;
    }

    if (rent < 0 || deposit < 0 || dueDay < 1 || dueDay > 28) {
      feedback("#tmTenancyFeedback",
        "Check the rent, deposit and rent due day.", "error");
      return;
    }

    button.disabled = true;
    button.textContent = "Saving Tenancy...";

    try {
      const record = {
        organization_id: activeOrganizationId,
        tenant_id: tenantId,
        unit_id: unitId,
        start_date: startDate,
        end_date: endDate || null,
        monthly_rent: rent,
        currency_code: "NGN",
        security_deposit: deposit,
        billing_frequency: $("#tmBilling", module).value,
        rent_due_day: dueDay,
        status,
        agreement_reference:
          $("#tmAgreementReference", module).value.trim() || null,
        notes: $("#tmTenancyNotes", module).value.trim() || null,
        created_by: currentUser?.id || null
      };

      const { error } = await supabase.from("tenancies").insert(record);
      if (error) throw error;

      $("#tmTenancyForm", module).reset();
      $("#tmDeposit", module).value = "0";
      $("#tmDueDay", module).value = "1";

      feedback("#tmTenancyFeedback",
        "Tenancy saved. Generate its agreement from the Tenancy Directory.",
        "success");

      await loadTenants();
      await Promise.all([loadUnits(), loadTenancies()]);

    } catch (error) {
      feedback("#tmTenancyFeedback",
        "Tenancy could not be saved: " + error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Save Tenancy";
    }
  }

  /* ---------- AGREEMENT GENERATION ---------- */

  async function generateAgreement(tenancy, tenant, unit) {
    if (!tenant || !unit) {
      alert("Tenant or unit details could not be loaded.");
      return;
    }

    const reference = tenancy.agreement_reference ||
      ("EST-" + String(tenancy.id).slice(0, 8).toUpperCase());

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("Allow pop-ups for EstatePro to generate the agreement.");
      return;
    }

    const agreementHTML = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Tenancy Agreement - ${escapeHTML(reference)}</title>
        <style>
          body {
            font-family:Arial,sans-serif;
            color:#172942;
            max-width:850px;
            margin:35px auto;
            padding:25px;
            line-height:1.65;
          }
          h1,h2 { color:#142541; }
          h1 { text-align:center; }
          .brand { text-align:center;color:#a78339;font-weight:bold; }
          .reference { text-align:center;margin-bottom:35px; }
          .details { border-collapse:collapse;width:100%;margin:20px 0; }
          .details td { border:1px solid #ddd;padding:10px; }
          .signatures { display:grid;grid-template-columns:1fr 1fr;
            gap:50px;margin-top:70px; }
          .signature { border-top:1px solid #333;padding-top:8px; }
          @media print {
            body { margin:10mm auto;padding:0; }
            .no-print { display:none; }
          }
        </style>
      </head>
      <body>
        <div class="brand">ESTATEPRO</div>
        <h1>RESIDENTIAL / PROPERTY TENANCY AGREEMENT</h1>
        <div class="reference">Agreement Reference: ${escapeHTML(reference)}</div>

        <p>This agreement records the proposed tenancy between the parties
        identified below, subject to review, execution and applicable law.</p>

        <h2>1. Parties and Property</h2>
        <table class="details">
          <tr><td>Tenant</td><td>${escapeHTML(tenant.full_name)}</td></tr>
          <tr><td>Tenant Email</td><td>${escapeHTML(tenant.email || "Not supplied")}</td></tr>
          <tr><td>Tenant Phone</td><td>${escapeHTML(tenant.phone || "Not supplied")}</td></tr>
          <tr><td>Unit</td><td>${escapeHTML(unit.unit_code || "")}</td></tr>
          <tr><td>Property</td><td>${escapeHTML(unit.propertyName || "")}</td></tr>
          <tr><td>Estate</td><td>${escapeHTML(unit.estateName || "")}</td></tr>
        </table>

        <h2>2. Financial Terms</h2>
        <table class="details">
          <tr><td>Monthly Rent</td><td>${money(tenancy.monthly_rent)}</td></tr>
          <tr><td>Security Deposit</td><td>${money(tenancy.security_deposit)}</td></tr>
          <tr><td>Billing Frequency</td><td>${escapeHTML(tenancy.billing_frequency)}</td></tr>
          <tr><td>Rent Due Day</td><td>${escapeHTML(tenancy.rent_due_day)}</td></tr>
        </table>

        <h2>3. Tenancy Period</h2>
        <p>Commencement date: <strong>${escapeHTML(tenancy.start_date)}</strong></p>
        <p>End date: <strong>${escapeHTML(tenancy.end_date || "Not specified")}</strong></p>

        <h2>4. Terms and Conditions</h2>
        <p>The tenant agrees to pay rent and other agreed charges when due,
        use the premises responsibly, comply with estate rules and report
        maintenance issues promptly.</p>
        <p>The landlord or authorised management shall maintain the premises
        in accordance with applicable obligations and the agreed terms.</p>
        <p>Any additional conditions must be reviewed and inserted by the
        management company before this document is treated as the final agreement.</p>

        <h2>5. Signatures</h2>
        <p>By signing, the parties confirm that they have read and accepted
        the final terms of this agreement.</p>

        <div class="signatures">
          <div class="signature">
            Tenant Signature<br><br>
            Name: ${escapeHTML(tenant.full_name)}<br><br>
            Date: ____________________
          </div>
          <div class="signature">
            Landlord / Authorised Representative<br><br>
            Name: ____________________<br><br>
            Date: ____________________
          </div>
        </div>

        <p class="no-print" style="margin-top:40px">
          Select Print and choose Save as PDF to create the agreement.
        </p>

        <script>
          window.onload = function() {
            setTimeout(function(){ window.print(); }, 500);
          };
        <\/script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(agreementHTML);
    printWindow.document.close();

    try {
      const { error } = await supabase
        .from("tenancies")
        .update({
          agreement_reference: reference,
          agreement_status: "awaiting_signature",
          agreement_rejection_reason: null
        })
        .eq("id", tenancy.id)
        .eq("organization_id", activeOrganizationId);

      if (error) throw error;

      await loadTenancies();

    } catch (error) {
      console.error("Agreement status update failed:", error);
      alert("The agreement opened, but its status could not be updated: " + error.message);
    }
  }

  /* ---------- SIGNED AGREEMENT UPLOAD ---------- */

  async function uploadSignedAgreement(tenancy) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf,.jpg,.jpeg,.png";

    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;

      const allowed = [
        "application/pdf",
        "image/jpeg",
        "image/png"
      ];

      if (!allowed.includes(file.type)) {
        alert("Upload a PDF, JPG or PNG file.");
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        alert("The agreement must not exceed 10 MB.");
        return;
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${activeOrganizationId}/${tenancy.id}/${Date.now()}_${safeName}`;

      try {
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, {
            contentType: file.type,
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { error: updateError } = await supabase
          .from("tenancies")
          .update({
            signed_agreement_url: path,
            agreement_status: "submitted",
            agreement_submitted_at: new Date().toISOString(),
            agreement_reviewed_by: null,
            agreement_reviewed_at: null,
            agreement_rejection_reason: null
          })
          .eq("id", tenancy.id)
          .eq("organization_id", activeOrganizationId);

        if (updateError) throw updateError;

        alert("Signed agreement uploaded successfully. It is awaiting management review.");
        await loadTenancies();

      } catch (error) {
        console.error("Agreement upload failed:", error);
        alert("Agreement upload failed: " + error.message);
      }
    });

    input.click();
  }

  /* ---------- VIEW SIGNED AGREEMENT ---------- */

  async function viewSignedAgreement(tenancy) {
    if (!tenancy.signed_agreement_url) return;

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(tenancy.signed_agreement_url, 300);

    if (error) {
      alert("Unable to open agreement: " + error.message);
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener");
  }

  /* ---------- APPROVE AGREEMENT ---------- */

  async function approveAgreement(tenancy) {
    if (!tenancy.signed_agreement_url) {
      alert("A signed agreement must be uploaded first.");
      return;
    }

    if (!confirm("Approve this signed tenancy agreement?")) return;

    try {
      const { error } = await supabase
        .from("tenancies")
        .update({
          agreement_status: "approved",
          agreement_reviewed_by: currentUser.id,
          agreement_reviewed_at: new Date().toISOString(),
          agreement_rejection_reason: null
        })
        .eq("id", tenancy.id)
        .eq("organization_id", activeOrganizationId);

      if (error) throw error;

      alert("Agreement approved. The tenancy can now be activated.");
      await loadTenancies();

    } catch (error) {
      alert("Agreement approval failed: " + error.message);
    }
  }

  /* ---------- REJECT AGREEMENT ---------- */

  async function rejectAgreement(tenancy) {
    const reason = prompt("Enter the reason for rejecting this agreement:");

    if (!reason || !reason.trim()) return;

    try {
      const { error } = await supabase
        .from("tenancies")
        .update({
          agreement_status: "rejected",
          agreement_rejection_reason: reason.trim(),
          agreement_reviewed_by: currentUser.id,
          agreement_reviewed_at: new Date().toISOString()
        })
        .eq("id", tenancy.id)
        .eq("organization_id", activeOrganizationId);

      if (error) throw error;

      alert("Agreement rejected. The tenant must submit a corrected document.");
      await loadTenancies();

    } catch (error) {
      alert("Unable to reject agreement: " + error.message);
    }
  }

  /* ---------- ACTIVATE TENANCY ---------- */

  async function activateTenancy(tenancy) {
    if (tenancy.agreement_status !== "approved" ||
        !tenancy.signed_agreement_url) {
      alert("The signed agreement must be approved before activation.");
      return;
    }

    if (!confirm(
      "Activate this tenancy? The unit will automatically become Occupied."
    )) return;

    try {
      const { error } = await supabase
        .from("tenancies")
        .update({ status: "active" })
        .eq("id", tenancy.id)
        .eq("organization_id", activeOrganizationId);

      if (error) throw error;

      alert("Tenancy activated successfully. Unit occupancy has been updated.");
      await loadTenancies();
      await loadUnits();

    } catch (error) {
      alert("Tenancy activation failed: " + error.message);
    }
  }

  /* ---------- TENANCY DIRECTORY ---------- */

  async function loadTenancies() {
    const list = $("#tmTenancyList", module);
    list.textContent = "Loading tenancy records...";

    const { data, error } = await supabase
      .from("tenancies")
      .select(`
        id, tenant_id, unit_id, start_date, end_date,
        monthly_rent, security_deposit, billing_frequency,
        rent_due_day, status, agreement_reference,
        agreement_status, signed_agreement_url,
        agreement_submitted_at, agreement_rejection_reason,
        created_at
      `)
      .eq("organization_id", activeOrganizationId)
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = "Unable to load tenancies: " + error.message;
      return;
    }

    list.innerHTML = "";

    if (!data?.length) {
      list.innerHTML =
        '<div class="tm-empty">No tenancy records have been created yet.</div>';
      return;
    }

    const tenantMap = new Map(tenants.map(t => [t.id, t]));
    const unitIds = [...new Set(data.map(t => t.unit_id))];

    const { data: unitRows } = await supabase
      .from("property_units")
      .select("id, unit_code, property_id")
      .in("id", unitIds);

    const unitMap = new Map(
      (unitRows || []).map(u => [u.id, u])
    );

    data.forEach(tenancy => {
      const tenant = tenantMap.get(tenancy.tenant_id);
      const unit = unitMap.get(tenancy.unit_id);

      const record = document.createElement("article");
      record.className = "tm-record";

      const name = document.createElement("strong");
      name.textContent = tenant?.full_name || "Tenant";

      const details = document.createElement("small");
      details.textContent = [
        "Unit: " + (unit?.unit_code || "Unit"),
        "Rent: " + money(tenancy.monthly_rent),
        "Deposit: " + money(tenancy.security_deposit),
        "Start: " + tenancy.start_date,
        "End: " + (tenancy.end_date || "Not specified"),
        "Billing: " + tenancy.billing_frequency
      ].join(" • ");

      const tenancyStatus = document.createElement("span");
      tenancyStatus.className = "tm-tag";
      tenancyStatus.textContent = "Tenancy: " + tenancy.status;

      const agreementStatus = document.createElement("span");
      agreementStatus.className = "tm-tag";
      agreementStatus.textContent =
        "Agreement: " + (tenancy.agreement_status || "Not generated");

      record.append(name, details, tenancyStatus, agreementStatus);

      if (tenancy.agreement_reference) {
        const reference = document.createElement("small");
        reference.textContent =
          "Agreement Reference: " + tenancy.agreement_reference;
        record.appendChild(reference);
      }

      if (tenancy.agreement_rejection_reason) {
        const rejection = document.createElement("small");
        rejection.textContent =
          "Review comment: " + tenancy.agreement_rejection_reason;
        record.appendChild(rejection);
      }

      const actions = document.createElement("div");
      actions.className = "tm-record-actions";

      if (tenancy.status !== "active" &&
          tenancy.status !== "ended" &&
          tenancy.status !== "terminated" &&
          tenancy.status !== "cancelled") {

        actions.appendChild(makeButton(
          "Generate Agreement",
          () => generateAgreement(
            tenancy,
            tenant,
            unit ? {
              ...unit,
              propertyName: "Property",
              estateName: "Estate"
            } : null
          )
        ));

        actions.appendChild(makeButton(
          tenancy.agreement_status === "rejected"
            ? "Upload Corrected Agreement"
            : "Upload Signed Agreement",
          () => uploadSignedAgreement(tenancy),
          "light"
        ));
      }

      if (tenancy.signed_agreement_url) {
        actions.appendChild(makeButton(
          "View Signed Agreement",
          () => viewSignedAgreement(tenancy),
          "light"
        ));
      }

      if (tenancy.agreement_status === "submitted") {
        actions.appendChild(makeButton(
          "Approve Agreement",
          () => approveAgreement(tenancy)
        ));

        actions.appendChild(makeButton(
          "Reject Agreement",
          () => rejectAgreement(tenancy),
          "danger"
        ));
      }

      if (tenancy.agreement_status === "approved" &&
          tenancy.status !== "active") {
        actions.appendChild(makeButton(
          "Activate Tenancy",
          () => activateTenancy(tenancy)
        ));
      }

      record.appendChild(actions);
      list.appendChild(record);
    });
  }

  /* ---------- WORKSPACE EVENT ---------- */

  async function handleWorkspaceOpen() {
    if (!mountModule()) {
      let attempts = 0;

      const retry = setInterval(async () => {
        attempts++;

        if (mountModule()) {
          clearInterval(retry);
          await waitForCompanySelection();
        }

        if (attempts >= 24) clearInterval(retry);
      }, 250);

      return;
    }

    await waitForCompanySelection();
  }

  async function waitForCompanySelection() {
    for (let attempt = 0; attempt < 24; attempt++) {
      if ($("#caCompanySelect")?.value) {
        await refreshWorkspace();
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 250));
    }

    console.warn("Tenant Management: Company selection unavailable.");
  }

  window.addEventListener(
    "estatepro:company-workspace-open",
    handleWorkspaceOpen
  );

  document.addEventListener("change", event => {
    if (event.target?.id === "caCompanySelect") {
      refreshWorkspace();
    }
  });

  /* ---------- AUTHENTICATION ---------- */

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      currentUser = null;
      activeOrganizationId = null;
      memberships = [];
      module.style.display = "none";
      return;
    }

    if (session?.user) currentUser = session.user;
  });

  /* ---------- INITIALISE ---------- */

  async function initialise() {
    const { data } = await supabase.auth.getSession();
    currentUser = data.session?.user || null;
    mountModule();
    module.style.display = "none";
  }

  initialise();

})();
