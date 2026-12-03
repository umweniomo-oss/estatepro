
/* =====================================================
   ESTATEPRO — TENANT MANAGEMENT
   TENANT REGISTRATION + DIRECTORY
   UNIT ALLOCATION + TENANCY AGREEMENTS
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

  /* ---------- STYLES ---------- */

  const styles = document.createElement("style");

  styles.textContent = `
    #tenantManagementModule {
      margin-top: 25px;
    }

    .tm-panel {
      margin-top: 20px;
      padding: 20px;
      border: 1px solid #e5eaf1;
      border-radius: 13px;
      background: #fff;
    }

    .tm-panel h3 {
      margin: 0 0 16px;
      color: #142541;
      font-size: 17px;
    }

    .tm-grid {
      display: grid;
      grid-template-columns: repeat(2,minmax(0,1fr));
      gap: 13px;
    }

    .tm-field {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .tm-field.full {
      grid-column: 1 / -1;
    }

    .tm-field label {
      color: #46566d;
      font-size: 12px;
      font-weight: 800;
    }

    .tm-field input,
    .tm-field select,
    .tm-field textarea {
      box-sizing: border-box;
      width: 100%;
      padding: 12px;
      border: 1px solid #dce2eb;
      border-radius: 8px;
      background: #fff;
      color: #172942;
      font: inherit;
      font-size: 13px;
    }

    .tm-field textarea {
      min-height: 75px;
      resize: vertical;
    }

    .tm-btn {
      margin-top: 15px;
      padding: 12px 18px;
      border: 0;
      border-radius: 8px;
      background: #142541;
      color: #f0d58e;
      font-weight: 800;
      cursor: pointer;
    }

    .tm-btn.secondary {
      margin-left: 7px;
      border: 1px solid #dce2eb;
      background: #fff;
      color: #46566d;
    }

    .tm-btn:disabled {
      opacity: .6;
      cursor: wait;
    }

    .tm-feedback {
      display: none;
      margin-top: 13px;
      padding: 12px;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1.5;
    }

    .tm-feedback.success {
      display: block;
      background: #edf7f0;
      color: #287444;
    }

    .tm-feedback.error {
      display: block;
      background: #fff0f0;
      color: #a32f2f;
    }

    .tm-record {
      padding: 15px 0;
      border-bottom: 1px solid #edf0f5;
    }

    .tm-record:last-child {
      border-bottom: 0;
    }

    .tm-record strong {
      display: block;
      color: #142541;
      font-size: 14px;
    }

    .tm-record small {
      display: block;
      margin-top: 5px;
      color: #718096;
      font-size: 12px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    .tm-tag {
      display: inline-block;
      margin-top: 8px;
      padding: 5px 9px;
      border-radius: 20px;
      background: #edf2f8;
      color: #40536e;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
    }

    .tm-empty {
      padding: 18px 5px;
      color: #718096;
      text-align: center;
      font-size: 13px;
      line-height: 1.6;
    }

    .tm-record-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
    }

    .tm-small-btn {
      padding: 8px 12px;
      border: 1px solid #d8b76a;
      border-radius: 7px;
      background: #142541;
      color: #f0d58e;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    }

    @media(max-width:600px) {
      .tm-grid {
        grid-template-columns: 1fr;
      }

      .tm-field.full {
        grid-column: auto;
      }

      .tm-panel {
        padding: 15px;
      }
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
            <label for="tmFullName">Full Name *</label>
            <input id="tmFullName" required
              placeholder="Tenant's full name">
          </div>

          <div class="tm-field">
            <label for="tmEmail">Email Address</label>
            <input id="tmEmail" type="email"
              placeholder="tenant@example.com">
          </div>

          <div class="tm-field">
            <label for="tmPhone">Phone Number</label>
            <input id="tmPhone" type="tel"
              placeholder="08012345678">
          </div>

          <div class="tm-field full">
            <label for="tmAddress">Residential Address</label>
            <textarea id="tmAddress"
              placeholder="Tenant's contact address"></textarea>
          </div>

          <div class="tm-field">
            <label for="tmEmergencyName">Emergency Contact Name</label>
            <input id="tmEmergencyName">
          </div>

          <div class="tm-field">
            <label for="tmEmergencyPhone">Emergency Contact Phone</label>
            <input id="tmEmergencyPhone" type="tel">
          </div>

          <div class="tm-field full">
            <label for="tmNotes">Additional Notes</label>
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
            <label for="tmSelectTenant">Select Tenant *</label>
            <select id="tmSelectTenant" required>
              <option value="">Select a tenant</option>
            </select>
          </div>

          <div class="tm-field full">
            <label for="tmSelectUnit">Select Available Unit *</label>
            <select id="tmSelectUnit" required>
              <option value="">Select a unit</option>
            </select>
          </div>

          <div class="tm-field">
            <label for="tmStartDate">Tenancy Start Date *</label>
            <input id="tmStartDate" type="date" required>
          </div>

          <div class="tm-field">
            <label for="tmEndDate">Tenancy End Date</label>
            <input id="tmEndDate" type="date">
          </div>

          <div class="tm-field">
            <label for="tmMonthlyRent">Monthly Rent (₦) *</label>
            <input id="tmMonthlyRent" type="number"
              min="0" step="0.01" required>
          </div>

          <div class="tm-field">
            <label for="tmDeposit">Security Deposit (₦)</label>
            <input id="tmDeposit" type="number"
              min="0" step="0.01" value="0">
          </div>

          <div class="tm-field">
            <label for="tmBilling">Billing Frequency</label>
            <select id="tmBilling">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="biannual">Every 6 Months</option>
              <option value="annual">Annually</option>
            </select>
          </div>

          <div class="tm-field">
            <label for="tmDueDay">Rent Due Day</label>
            <input id="tmDueDay" type="number"
              min="1" max="28" value="1" required>
          </div>

          <div class="tm-field">
            <label for="tmTenancyStatus">Tenancy Status</label>
            <select id="tmTenancyStatus">
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div class="tm-field">
            <label for="tmAgreementReference">Agreement Reference</label>
            <input id="tmAgreementReference"
              placeholder="Optional reference">
          </div>

          <div class="tm-field full">
            <label for="tmTenancyNotes">Tenancy Notes</label>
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
      <h3>Tenancy Directory</h3>
      <div id="tmTenancyList">
        <div class="tm-empty">Loading tenancy records...</div>
      </div>
    </div>
  `;

  /* ---------- MOUNT MODULE ---------- */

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

  /* ---------- FEEDBACK ---------- */

  function feedback(selector, message, type) {
    const element = $(selector, module);
    element.textContent = message;
    element.className = "tm-feedback " + type;
  }

  /* ---------- MEMBERSHIPS ---------- */

  async function loadMemberships() {
    const { data: sessionData } = await supabase.auth.getSession();
    currentUser = sessionData.session?.user || currentUser;

    if (!currentUser) {
      memberships = [];
      return;
    }

    const { data, error } = await supabase
      .from("organization_memberships")
      .select("organization_id, role")
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .in("role", ["company_admin", "estate_admin"]);

    if (error) {
      console.error("Tenant module membership lookup failed:", error.message);
      memberships = [];
      return;
    }

    memberships = data || [];
  }

  /* ---------- WORKSPACE REFRESH ---------- */

  async function refreshWorkspace() {
    if (loading) return;

    loading = true;

    try {
      const companySelect = $("#caCompanySelect");
      activeOrganizationId = companySelect?.value || null;

      if (!activeOrganizationId) {
        return;
      }

      await loadMemberships();

      const allowed = memberships.some(
        item => item.organization_id === activeOrganizationId
      );

      if (!allowed) {
        module.style.display = "none";
        return;
      }

      module.style.display = "block";

      await Promise.all([
        loadTenants(),
        loadUnits(),
        loadTenancies()
      ]);

    } catch (error) {
      console.error("Tenant workspace refresh failed:", error);
    } finally {
      loading = false;
    }
  }

  /* ---------- LOAD TENANTS ---------- */

  async function loadTenants() {
    const list = $("#tmTenantList", module);
    list.textContent = "Loading tenants...";

    const { data, error } = await supabase
      .from("tenants")
      .select(`
        id,
        full_name,
        email,
        phone,
        address,
        emergency_contact_name,
        emergency_contact_phone,
        notes,
        status,
        created_at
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
      list.innerHTML =
        '<div class="tm-empty">No tenants registered yet.</div>';
    }

    tenants.forEach(tenant => {
      const record = document.createElement("article");
      record.className = "tm-record";

      const name = document.createElement("strong");
      name.textContent = tenant.full_name;

      const details = document.createElement("small");
      details.textContent = [
        tenant.email,
        tenant.phone,
        tenant.address
      ].filter(Boolean).join(" • ") || "No contact details supplied.";

      const status = document.createElement("span");
      status.className = "tm-tag";
      status.textContent = tenant.status || "Active";

      const actions = document.createElement("div");
      actions.className = "tm-record-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "tm-small-btn";
      edit.textContent = "Edit Tenant";
      edit.addEventListener("click", () => startEditingTenant(tenant));

      actions.appendChild(edit);
      record.append(name, details, status, actions);
      list.appendChild(record);
    });

    refreshTenantSelector();
  }

  /* ---------- TENANT SELECTOR ---------- */

  function refreshTenantSelector() {
    const select = $("#tmSelectTenant", module);
    const previous = select.value;

    select.innerHTML = '<option value="">Select a tenant</option>';

    tenants
      .filter(tenant => tenant.status === "active")
      .forEach(tenant => {
        const option = document.createElement("option");
        option.value = tenant.id;
        option.textContent = tenant.full_name;
        select.appendChild(option);
      });

    if (tenants.some(tenant => tenant.id === previous)) {
      select.value = previous;
    }
  }

  /* ---------- REGISTER OR UPDATE TENANT ---------- */

  function bindForms() {
    $("#tmTenantForm", module).addEventListener("submit", saveTenant);

    $("#tmCancelTenant", module).addEventListener("click", resetTenantForm);

    $("#tmTenancyForm", module).addEventListener("submit", saveTenancy);
  }

  async function saveTenant(event) {
    event.preventDefault();

    const button = $("#tmSaveTenant", module);
    const name = $("#tmFullName", module).value.trim();

    if (!name) {
      feedback("#tmTenantFeedback", "Enter the tenant's full name.", "error");
      return;
    }

    if (!activeOrganizationId) {
      feedback("#tmTenantFeedback", "Select a management company first.", "error");
      return;
    }

    button.disabled = true;
    button.textContent = editingTenantId ? "Updating..." : "Registering...";

    const record = {
      organization_id: activeOrganizationId,
      full_name: name,
      email: $("#tmEmail", module).value.trim() || null,
      phone: $("#tmPhone", module).value.trim() || null,
      address: $("#tmAddress", module).value.trim() || null,
      emergency_contact_name:
        $("#tmEmergencyName", module).value.trim() || null,
      emergency_contact_phone:
        $("#tmEmergencyPhone", module).value.trim() || null,
      notes: $("#tmNotes", module).value.trim() || null
    };

    try {
      let result;

      if (editingTenantId) {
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
        editingTenantId
          ? "Tenant details updated successfully."
          : "Tenant registered successfully.",
        "success"
      );

      await loadTenants();

    } catch (error) {
      console.error("Tenant save failed:", error);
      feedback(
        "#tmTenantFeedback",
        "Tenant could not be saved: " + (error.message || "Unknown error."),
        "error"
      );
    } finally {
      button.disabled = false;
      button.textContent = editingTenantId
        ? "Update Tenant"
        : "Register Tenant";
    }
  }

  /* ---------- EDIT TENANT ---------- */

  function startEditingTenant(tenant) {
    editingTenantId = tenant.id;

    $("#tmFullName", module).value = tenant.full_name || "";
    $("#tmEmail", module).value = tenant.email || "";
    $("#tmPhone", module).value = tenant.phone || "";
    $("#tmAddress", module).value = tenant.address || "";
    $("#tmEmergencyName", module).value =
      tenant.emergency_contact_name || "";
    $("#tmEmergencyPhone", module).value =
      tenant.emergency_contact_phone || "";
    $("#tmNotes", module).value = tenant.notes || "";

    $("#tmTenantFormTitle", module).textContent = "Edit Tenant";
    $("#tmSaveTenant", module).textContent = "Update Tenant";
    $("#tmCancelTenant", module).style.display = "inline-block";

    $("#tmTenantForm", module).scrollIntoView({
      behavior: "smooth",
      block: "center"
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

  /* ---------- LOAD AVAILABLE UNITS ---------- */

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

    const estateIds = estates.map(item => item.id);

    const { data: properties, error: propertyError } = await supabase
      .from("properties")
      .select("id, property_name, estate_id")
      .in("estate_id", estateIds);

    if (propertyError) throw propertyError;

    if (!properties?.length) {
      availableUnits = [];
      select.innerHTML = '<option value="">No properties found</option>';
      return;
    }

    const propertyIds = properties.map(item => item.id);

    const { data: units, error: unitError } = await supabase
      .from("property_units")
      .select("id, unit_code, unit_type, status, property_id, monthly_rent")
      .in("property_id", propertyIds)
      .in("status", ["vacant", "reserved"]);

    if (unitError) throw unitError;

    const propertyMap = new Map(properties.map(item => [item.id, item]));
    const estateMap = new Map(estates.map(item => [item.id, item]));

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
      select.innerHTML = '<option value="">No vacant or reserved units available</option>';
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
      feedback(
        "#tmTenancyFeedback",
        "Complete the tenant, unit, start date and rent fields.",
        "error"
      );
      return;
    }

    if (endDate && endDate < startDate) {
      feedback(
        "#tmTenancyFeedback",
        "The tenancy end date cannot be earlier than its start date.",
        "error"
      );
      return;
    }

    if (rent < 0 || deposit < 0 || dueDay < 1 || dueDay > 28) {
      feedback(
        "#tmTenancyFeedback",
        "Check the rent, deposit and rent due day.",
        "error"
      );
      return;
    }

    button.disabled = true;
    button.textContent = "Saving Tenancy...";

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

    try {
      const { error } = await supabase
        .from("tenancies")
        .insert(record);

      if (error) throw error;

      $("#tmTenancyForm", module).reset();
      $("#tmDeposit", module).value = "0";
      $("#tmDueDay", module).value = "1";

      feedback(
        "#tmTenancyFeedback",
        "Tenancy saved successfully. Unit occupancy has been updated automatically if the tenancy is active.",
        "success"
      );

      await Promise.all([loadUnits(), loadTenancies()]);

    } catch (error) {
      console.error("Tenancy save failed:", error);

      feedback(
        "#tmTenancyFeedback",
        "Tenancy could not be saved: " + (error.message || "Unknown error."),
        "error"
      );
    } finally {
      button.disabled = false;
      button.textContent = "Save Tenancy";
    }
  }

  /* ---------- LOAD TENANCY DIRECTORY ---------- */

  async function loadTenancies() {
    const list = $("#tmTenancyList", module);
    list.textContent = "Loading tenancy records...";

    const { data, error } = await supabase
      .from("tenancies")
      .select(`
        id,
        tenant_id,
        unit_id,
        start_date,
        end_date,
        monthly_rent,
        security_deposit,
        billing_frequency,
        status,
        agreement_reference,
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
        '<div class="tm-empty">No tenancy agreements have been created yet.</div>';
      return;
    }

    const tenantMap = new Map(tenants.map(item => [item.id, item]));

    const unitIds = [...new Set(data.map(item => item.unit_id))];

    const { data: unitRows } = await supabase
      .from("property_units")
      .select("id, unit_code")
      .in("id", unitIds);

    const unitMap = new Map(
      (unitRows || []).map(item => [item.id, item])
    );

    data.forEach(tenancy => {
      const record = document.createElement("article");
      record.className = "tm-record";

      const tenant = tenantMap.get(tenancy.tenant_id);
      const unit = unitMap.get(tenancy.unit_id);

      const name = document.createElement("strong");
      name.textContent = tenant?.full_name || "Tenant";

      const details = document.createElement("small");
      details.textContent = [
        "Unit: " + (unit?.unit_code || "Unit"),
        "Rent: ₦" + Number(tenancy.monthly_rent).toLocaleString("en-NG"),
        "Start: " + tenancy.start_date,
        "End: " + (tenancy.end_date || "Not specified"),
        "Billing: " + tenancy.billing_frequency
      ].join(" • ");

      const status = document.createElement("span");
      status.className = "tm-tag";
      status.textContent = tenancy.status;

      record.append(name, details, status);

      if (tenancy.agreement_reference) {
        const reference = document.createElement("small");
        reference.textContent =
          "Agreement Reference: " + tenancy.agreement_reference;
        record.appendChild(reference);
      }

      list.appendChild(record);
    });
  }

  /* ---------- COMPANY WORKSPACE EVENT ---------- */

  async function handleWorkspaceOpen() {
    if (!mountModule()) {
      let attempts = 0;

      const retry = setInterval(async () => {
        attempts++;

        if (mountModule()) {
          clearInterval(retry);
          await waitForCompanySelection();
          return;
        }

        if (attempts >= 24) clearInterval(retry);
      }, 250);

      return;
    }

    await waitForCompanySelection();
  }

  async function waitForCompanySelection() {
    for (let attempt = 0; attempt < 24; attempt++) {
      const select = $("#caCompanySelect");

      if (select?.value) {
        await refreshWorkspace();
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 250));
    }

    console.warn("Tenant Management: Company selection was not available.");
  }

  window.addEventListener(
    "estatepro:company-workspace-open",
    handleWorkspaceOpen
  );

  /* ---------- COMPANY SWITCHER ---------- */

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

    if (session?.user) {
      currentUser = session.user;
    }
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
