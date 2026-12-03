
/* =====================================================
   ESTATEPRO — TENANT MANAGEMENT
   TENANT REGISTRATION + TENANCY MANAGEMENT
   PASSPORT PHOTO + ID DOCUMENT UPLOAD
   EDITABLE AGREEMENT + VERSION HISTORY
   SIGNATURE UPLOAD + MANAGEMENT REVIEW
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
  const TENANT_DOCUMENT_BUCKET = "tenant-documents";
  const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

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

    .tm-field input[type="file"] {
      background:#f8fafc;
      font-size:12px;
    }

    .tm-field small {
      color:#718096;
      font-size:11px;
      line-height:1.5;
    }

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
      margin-right:5px;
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

    .tm-tenant-photo {
      width:65px;
      height:65px;
      flex-shrink:0;
      border-radius:10px;
      object-fit:cover;
      background:#edf2f8;
      border:1px solid #e5eaf1;
    }

    .tm-tenant-heading {
      display:flex;
      align-items:center;
      gap:13px;
    }

    .tm-document-note {
      margin-top:8px;
      padding:10px;
      border-radius:8px;
      background:#f4f7fb;
      color:#53647c;
      font-size:11px;
      line-height:1.6;
    }

    #tmAgreementEditor {
      position:fixed;
      inset:0;
      z-index:100000;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:12px;
      background:rgba(8,18,35,.82);
    }

    .tm-editor-panel {
      box-sizing:border-box;
      width:min(950px,100%);
      max-height:95vh;
      overflow:auto;
      padding:20px;
      border-radius:14px;
      background:#fff;
      box-shadow:0 20px 60px rgba(0,0,0,.3);
    }

    .tm-editor-panel h2 {
      margin:0 0 7px;
      color:#142541;
    }

    .tm-editor-note {
      color:#64748b;
      font-size:12px;
      line-height:1.6;
    }

    #tmAgreementDraftText {
      box-sizing:border-box;
      width:100%;
      min-height:55vh;
      padding:15px;
      border:1px solid #dce2eb;
      border-radius:9px;
      color:#172942;
      font:13px/1.7 Arial,sans-serif;
      resize:vertical;
    }

    .tm-editor-actions {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
      margin-top:12px;
    }

    .tm-editor-feedback {
      min-height:20px;
      margin-top:10px;
      font-size:12px;
      line-height:1.5;
    }

    .tm-editor-btn {
      padding:11px 15px;
      border:0;
      border-radius:8px;
      background:#142541;
      color:#f0d58e;
      font-weight:800;
      cursor:pointer;
    }

    .tm-editor-btn.light {
      background:#edf1f6;
      color:#142541;
    }

    @media(max-width:600px) {
      .tm-grid { grid-template-columns:1fr; }
      .tm-field.full { grid-column:auto; }
      .tm-panel { padding:15px; }
      .tm-editor-panel { padding:14px; }
      #tmAgreementDraftText { min-height:50vh; }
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

          <div class="tm-field full">
            <label>Passport Photograph *</label>
            <input
              id="tmPassportPhoto"
              type="file"
              accept="image/jpeg,image/png,image/webp"
            >
            <small>
              Required for new tenant registrations.
              JPG, PNG or WEBP. Maximum size: 10 MB.
            </small>
          </div>

          <div class="tm-field full">
            <label>Valid Identification Document (Optional)</label>
            <input
              id="tmIdDocument"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            >
            <small>
              National ID, driver's licence or passport bio-data page.
              PDF, JPG or PNG. Maximum size: 10 MB.
            </small>
          </div>

          <div class="tm-field full">
            <div id="tmExistingDocuments" class="tm-document-note"
              style="display:none;"></div>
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

  function validateDocument(file, type) {
    if (!file) return;

    const allowed = type === "passport"
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["application/pdf", "image/jpeg", "image/png"];

    if (!allowed.includes(file.type)) {
      throw new Error(
        type === "passport"
          ? "Passport photograph must be JPG, PNG or WEBP."
          : "Identification document must be PDF, JPG or PNG."
      );
    }

    if (file.size > MAX_DOCUMENT_SIZE) {
      throw new Error("Each document must not exceed 10 MB.");
    }
  }

  /* ---------- TENANT DOCUMENT UPLOAD ---------- */

  async function uploadTenantDocument(file, tenantId, documentType) {
    validateDocument(file, documentType);

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const path =
      `${activeOrganizationId}/${tenantId}/` +
      `${documentType}_${Date.now()}_${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from(TENANT_DOCUMENT_BUCKET)
      .upload(path, file, {
        contentType: file.type,
        upsert: false
      });

    if (uploadError) throw uploadError;

    return path;
  }

  async function viewTenantDocument(path, label) {
     async function downloadTenantDocument(path, label) {
  if (!path) {
    alert(label + " has not been uploaded.");
    return;
  }

  try {
    const { data, error } = await supabase.storage
      .from(TENANT_DOCUMENT_BUCKET)
      .createSignedUrl(path, 300, {
        download: true
      });

    if (error) throw error;

    window.location.href = data.signedUrl;

  } catch (error) {
    console.error("Tenant document download failed:", error);
    alert("Unable to download " + label + ": " + error.message);
  }
     }
    if (!path) {
      alert(label + " has not been uploaded.");
      return;
    }

    try {
      const { data, error } = await supabase.storage
        .from(TENANT_DOCUMENT_BUCKET)
        .createSignedUrl(path, 300);

      if (error) throw error;

      window.open(data.signedUrl, "_blank", "noopener");

    } catch (error) {
      alert("Unable to open " + label + ": " + error.message);
    }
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
        notes, status, created_at,
        passport_photo_path, id_document_path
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

      const heading = document.createElement("div");
      heading.className = "tm-tenant-heading";

      const photo = document.createElement("img");
      photo.className = "tm-tenant-photo";
      photo.alt = "Tenant passport photograph";
      photo.src =
        "data:image/svg+xml;charset=UTF-8," +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">' +
          '<rect width="100" height="100" fill="#edf2f8"/>' +
          '<circle cx="50" cy="36" r="19" fill="#9aa9bc"/>' +
          '<path d="M15 100c2-25 15-37 35-37s33 12 35 37" fill="#9aa9bc"/>' +
          '</svg>'
        );

      const titleArea = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = tenant.full_name;

      const details = document.createElement("small");
      details.textContent = [
        tenant.email, tenant.phone, tenant.address
      ].filter(Boolean).join(" • ") || "No contact details supplied.";

      titleArea.append(name, details);
      heading.append(photo, titleArea);

      if (tenant.passport_photo_path) {
        supabase.storage
          .from(TENANT_DOCUMENT_BUCKET)
          .createSignedUrl(tenant.passport_photo_path, 300)
          .then(({ data: signed, error: signedError }) => {
            if (!signedError && signed?.signedUrl) {
              photo.src = signed.signedUrl;
            }
          })
          .catch(error => console.error("Passport preview error:", error));
      }

      const status = document.createElement("span");
      status.className = "tm-tag";
      status.textContent = tenant.status || "Active";

      const actions = document.createElement("div");
      actions.className = "tm-record-actions";

      actions.appendChild(makeButton("Edit Tenant", () =>
        startEditingTenant(tenant)
      ));

      if (tenant.passport_photo_path) {
  actions.appendChild(makeButton(
    "View Passport Photo",
    () => viewTenantDocument(
      tenant.passport_photo_path,
      "Passport photograph"
    ),
    "light"
  ));

  actions.appendChild(makeButton(
    "Download Passport",
    () => downloadTenantDocument(
      tenant.passport_photo_path,
      "Passport photograph"
    ),
    "light"
  ));
}

if (tenant.id_document_path) {
  actions.appendChild(makeButton(
    "View ID Document",
    () => viewTenantDocument(
      tenant.id_document_path,
      "Identification document"
    ),
    "light"
  ));

  actions.appendChild(makeButton(
    "Download ID",
    () => downloadTenantDocument(
      tenant.id_document_path,
      "Identification document"
    ),
    "light"
  ));
}
      }

      if (tenant.id_document_path) {
        actions.appendChild(makeButton(
          "View ID Document",
          () => viewTenantDocument(
            tenant.id_document_path,
            "Identification document"
          ),
          "light"
        ));
      }

      record.append(heading, status, actions);
      list.appendChild(record);
    });

    refreshTenantSelector();
  }

  function refreshTenantSelector() {
    const select = $("#tmSelectTenant", module);
    const previous = select.value;

    select.innerHTML = '<option value="">Select a tenant</option>';

    tenants.filter(t =>
      !t.status || t.status === "active"
    ).forEach(tenant => {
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

    const passportFile = $("#tmPassportPhoto", module).files?.[0] || null;
    const idFile = $("#tmIdDocument", module).files?.[0] || null;

    if (!name || !activeOrganizationId) {
      feedback("#tmTenantFeedback", "Enter a name and select a company.", "error");
      return;
    }

    if (!wasEditing && !passportFile) {
      feedback(
        "#tmTenantFeedback",
        "Please upload the tenant's passport photograph before registration.",
        "error"
      );
      return;
    }

    try {
      validateDocument(passportFile, "passport");
      validateDocument(idFile, "id");
    } catch (error) {
      feedback("#tmTenantFeedback", error.message, "error");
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

    let savedTenantId = editingTenantId;
    let tenantWasSaved = false;

    try {
      if (wasEditing) {
        const { data, error } = await supabase
          .from("tenants")
          .update(record)
          .eq("id", editingTenantId)
          .eq("organization_id", activeOrganizationId)
          .select("id")
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error("Tenant could not be updated.");

        savedTenantId = data.id;
        tenantWasSaved = true;

      } else {
        record.created_by = currentUser?.id || null;

        const { data, error } = await supabase
          .from("tenants")
          .insert(record)
          .select("id")
          .single();

        if (error) throw error;

        savedTenantId = data.id;
        tenantWasSaved = true;
      }

      const documentUpdates = {};

      if (passportFile) {
        documentUpdates.passport_photo_path =
          await uploadTenantDocument(
            passportFile,
            savedTenantId,
            "passport"
          );
      }

      if (idFile) {
        documentUpdates.id_document_path =
          await uploadTenantDocument(
            idFile,
            savedTenantId,
            "identification"
          );
      }

      if (Object.keys(documentUpdates).length) {
        const { error: documentUpdateError } = await supabase
          .from("tenants")
          .update(documentUpdates)
          .eq("id", savedTenantId)
          .eq("organization_id", activeOrganizationId);

        if (documentUpdateError) throw documentUpdateError;
      }

      resetTenantForm();

      feedback(
        "#tmTenantFeedback",
        wasEditing
          ? "Tenant details and documents updated successfully."
          : "Tenant registered successfully with the uploaded passport photograph.",
        "success"
      );

      await loadTenants();

    } catch (error) {
      console.error("Tenant save/document upload error:", error);

      if (tenantWasSaved) {
        feedback(
          "#tmTenantFeedback",
          "Tenant details were saved, but a document could not be uploaded or linked: " +
          error.message +
          ". Edit the tenant and try uploading the document again.",
          "error"
        );

        await loadTenants();
      } else {
        feedback(
          "#tmTenantFeedback",
          "Tenant could not be saved: " + error.message,
          "error"
        );
      }

    } finally {
      button.disabled = false;
      button.textContent = editingTenantId ? "Update Tenant" : "Register Tenant";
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

    $("#tmPassportPhoto", module).value = "";
    $("#tmIdDocument", module).value = "";

    const documentNote = $("#tmExistingDocuments", module);
    documentNote.style.display = "block";

    documentNote.textContent =
      "Existing documents: " +
      (tenant.passport_photo_path
        ? "Passport photograph uploaded. "
        : "No passport photograph saved. ") +
      (tenant.id_document_path
        ? "Identification document uploaded. "
        : "No identification document saved. ") +
      "Leave a file field empty to retain its existing document. Select a new file only when replacing it.";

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

    const documentNote = $("#tmExistingDocuments", module);
    documentNote.textContent = "";
    documentNote.style.display = "none";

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
        "Tenancy saved. Prepare its agreement from the Tenancy Directory.",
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

  /* ---------- DEFAULT AGREEMENT TEXT ---------- */

  function defaultAgreementText(tenancy, tenant, unit) {
    return [
      "ESTATEPRO — TENANCY AGREEMENT",
      "Agreement Reference: " + (
        tenancy.agreement_reference ||
        ("EST-" + String(tenancy.id).slice(0, 8).toUpperCase())
      ),
      "",
      "DRAFT — This document must be reviewed and customised by management before signing. It is not a substitute for legal review.",
      "",
      "1. PARTIES",
      "Landlord / Lessor: __________________________________________",
      "Management Company: _______________________________________",
      "Tenant: " + (tenant.full_name || ""),
      "Tenant Email: " + (tenant.email || "Not supplied"),
      "Tenant Phone: " + (tenant.phone || "Not supplied"),
      "",
      "2. PROPERTY",
      "Estate: " + (unit.estateName || ""),
      "Property: " + (unit.propertyName || ""),
      "Unit: " + (unit.unit_code || ""),
      "Property Address: " + (unit.propertyAddress || "To be completed"),
      "",
      "3. TENANCY PERIOD",
      "Commencement Date: " + (tenancy.start_date || ""),
      "Expiry Date: " + (tenancy.end_date || "Not specified"),
      "",
      "4. RENT AND FINANCIAL TERMS",
      "Rent: " + money(tenancy.monthly_rent),
      "Security Deposit: " + money(tenancy.security_deposit),
      "Billing Frequency: " + (tenancy.billing_frequency || "monthly"),
      "Rent Due Day: " + (tenancy.rent_due_day || "1"),
      "Service Charge / Other Fees: _______________________________",
      "Payment Instructions: _____________________________________",
      "",
      "5. LANDLORD OBLIGATIONS",
      "The landlord shall fulfil the responsibilities imposed by applicable law and the terms agreed by the parties, including applicable maintenance obligations.",
      "",
      "6. TENANT OBLIGATIONS",
      "The tenant shall pay rent and agreed charges when due, keep the premises reasonably clean, avoid damage beyond fair wear and tear, comply with lawful estate rules and promptly report maintenance concerns.",
      "",
      "7. USE AND OCCUPATION",
      "Permitted use: ______________________________________________",
      "Authorised occupants: _______________________________________",
      "Alterations require prior written consent where required by law or this agreement.",
      "",
      "8. REPAIRS AND UTILITIES",
      "Repair responsibilities: _____________________________________",
      "Utility responsibilities: ____________________________________",
      "Access and inspection arrangements: ________________________",
      "",
      "9. TERMINATION AND RENEWAL",
      "Notice, renewal, termination and handover terms must comply with applicable law and the parties' agreed terms:",
      "____________________________________________________________",
      "",
      "10. SPECIAL CONDITIONS",
      "____________________________________________________________",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "11. GOVERNING LAW",
      "This agreement shall be interpreted in accordance with the applicable laws governing the location of the property.",
      "",
      "12. SIGNATURES",
      "LANDLORD / AUTHORISED REPRESENTATIVE",
      "Name: _____________________ Signature: _____________________",
      "Date: _____________________",
      "",
      "TENANT",
      "Name: " + (tenant.full_name || "") + " Signature: _____________________",
      "Date: _____________________",
      "",
      "WITNESS (IF REQUIRED)",
      "Name: _____________________ Signature: _____________________",
      "Date: _____________________"
    ].join("\n");
  }

  /* ---------- EDITABLE AGREEMENT EDITOR ---------- */

  function openAgreementEditor(tenancy, tenant, unit) {
    if (!tenant || !unit) {
      alert("Tenant or unit details could not be loaded.");
      return;
    }

    document.getElementById("tmAgreementEditor")?.remove();

    const reference = tenancy.agreement_reference ||
      ("EST-" + String(tenancy.id).slice(0, 8).toUpperCase());

    const overlay = document.createElement("div");
    overlay.id = "tmAgreementEditor";

    const panel = document.createElement("div");
    panel.className = "tm-editor-panel";

    const heading = document.createElement("h2");
    heading.textContent = "Tenancy Agreement Editor";

    const note = document.createElement("p");
    note.className = "tm-editor-note";
    note.textContent =
      "Edit the agreement below before printing. Save your draft to preserve your changes and create a version-history entry. This does not change the tenancy's current status.";

    const ref = document.createElement("p");
    ref.style.cssText = "font-weight:800;color:#a78339;font-size:12px;";
    ref.textContent = "Agreement Reference: " + reference;

    const editor = document.createElement("textarea");
    editor.id = "tmAgreementDraftText";
    editor.value = tenancy.agreement_draft_text ||
      defaultAgreementText(tenancy, tenant, unit);

    const message = document.createElement("div");
    message.className = "tm-editor-feedback";

    const actions = document.createElement("div");
    actions.className = "tm-editor-actions";

    function addEditorButton(label, handler, light = false) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tm-editor-btn" + (light ? " light" : "");
      button.textContent = label;
      button.addEventListener("click", handler);
      actions.appendChild(button);
      return button;
    }

    async function saveDraft() {
      const text = editor.value.trim();

      if (text.length < 100) {
        message.style.color = "#a32f2f";
        message.textContent = "Please complete the agreement before saving.";
        return false;
      }

      const saveButton = [...actions.children].find(
        button => button.textContent === "Save Draft"
      );

      if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
      }

      try {
        const { data: versions, error: historyError } = await supabase
          .from("tenancy_agreement_versions")
          .select("version_number")
          .eq("tenancy_id", tenancy.id)
          .order("version_number", { ascending: false })
          .limit(1);

        if (historyError) throw historyError;

        const nextVersion =
          Number(versions?.[0]?.version_number || 0) + 1;

        const { error: updateError } = await supabase
          .from("tenancies")
          .update({
            agreement_reference: reference,
            agreement_draft_text: text,
            agreement_draft_updated_at: new Date().toISOString(),
            agreement_draft_updated_by: currentUser.id,
            agreement_status: "awaiting_signature",
            agreement_rejection_reason: null
          })
          .eq("id", tenancy.id)
          .eq("organization_id", activeOrganizationId);

        if (updateError) throw updateError;

        const { error: versionError } = await supabase
          .from("tenancy_agreement_versions")
          .insert({
            tenancy_id: tenancy.id,
            organization_id: activeOrganizationId,
            version_number: nextVersion,
            agreement_text: text,
            created_by: currentUser.id
          });

        if (versionError) throw versionError;

        tenancy.agreement_reference = reference;
        tenancy.agreement_draft_text = text;
        tenancy.agreement_status = "awaiting_signature";

        message.style.color = "#287444";
        message.textContent =
          "Draft saved successfully. Version " + nextVersion + ".";

        await loadTenancies();
        return true;

      } catch (error) {
        message.style.color = "#a32f2f";
        message.textContent = "Unable to save draft: " + error.message;
        return false;

      } finally {
        if (saveButton) {
          saveButton.disabled = false;
          saveButton.textContent = "Save Draft";
        }
      }
    }

    function printDraft() {
      const printWindow = window.open("", "_blank");

      if (!printWindow) {
        alert("Allow pop-ups for EstatePro to preview or print the agreement.");
        return;
      }

      printWindow.document.open();
      printWindow.document.write(`
        <!doctype html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>${escapeHTML(reference)}</title>
          <style>
            body {
              font-family:Arial,sans-serif;
              color:#172942;
              max-width:850px;
              margin:25px auto;
              padding:20px;
              line-height:1.65;
            }
            pre {
              white-space:pre-wrap;
              overflow-wrap:anywhere;
              font:14px/1.65 Arial,sans-serif;
            }
            @media print {
              body { margin:10mm auto;padding:0; }
            }
          </style>
        </head>
        <body>
          <pre>${escapeHTML(editor.value)}</pre>
          <script>
            window.onload = function() {
              setTimeout(function(){ window.print(); }, 400);
            };
          <\/script>
        </body>
        </html>
      `);
      printWindow.document.close();
    }

    addEditorButton("Save Draft", saveDraft);

    addEditorButton("Preview / Print", async () => {
      if (await saveDraft()) printDraft();
    });

    addEditorButton("Version History", async () => {
      const { data, error } = await supabase
        .from("tenancy_agreement_versions")
        .select("version_number, created_at")
        .eq("tenancy_id", tenancy.id)
        .order("version_number", { ascending: false })
        .limit(20);

      if (error) {
        message.style.color = "#a32f2f";
        message.textContent = "Unable to load history: " + error.message;
        return;
      }

      const history = (data || []).map(item =>
        "Version " + item.version_number + " — " +
        new Date(item.created_at).toLocaleString()
      ).join("\n");

      alert(history || "No saved agreement versions yet.");
    }, true);

    addEditorButton("Close", () => overlay.remove(), true);

    panel.append(heading, note, ref, editor, message, actions);
    overlay.appendChild(panel);

    overlay.addEventListener("click", event => {
      if (event.target === overlay) overlay.remove();
    });

    document.body.appendChild(overlay);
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

      alert(
        tenancy.status === "active"
          ? "Agreement approved. The existing tenancy remains Active."
          : "Agreement approved. The tenancy can now be activated."
      );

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
        agreement_status, agreement_draft_text,
        signed_agreement_url, agreement_submitted_at,
        agreement_rejection_reason, created_at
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

    const { data: unitRows, error: unitError } = unitIds.length
      ? await supabase
          .from("property_units")
          .select("id, unit_code, property_id")
          .in("id", unitIds)
      : { data: [], error: null };

    if (unitError) {
      list.textContent = "Unable to load unit details: " + unitError.message;
      return;
    }

    const propertyIds = [...new Set((unitRows || []).map(u => u.property_id))];

    const { data: propertyRows, error: propertyError } = propertyIds.length
      ? await supabase
          .from("properties")
          .select("id, property_name, estate_id")
          .in("id", propertyIds)
      : { data: [], error: null };

    if (propertyError) {
      list.textContent = "Unable to load property details: " + propertyError.message;
      return;
    }

    const estateIds = [...new Set((propertyRows || []).map(p => p.estate_id))];

    const { data: estateRows, error: estateError } = estateIds.length
      ? await supabase
          .from("estates")
          .select("id, name, address_line1, address_line2, city, state, country")
          .in("id", estateIds)
      : { data: [], error: null };

    if (estateError) {
      list.textContent = "Unable to load estate details: " + estateError.message;
      return;
    }

    const propertyMap = new Map(
      (propertyRows || []).map(p => [p.id, p])
    );

    const estateMap = new Map(
      (estateRows || []).map(e => [e.id, e])
    );

    const unitMap = new Map(
      (unitRows || []).map(u => {
        const property = propertyMap.get(u.property_id);
        const estate = property ? estateMap.get(property.estate_id) : null;

        return [u.id, {
          ...u,
          propertyName: property?.property_name || "Property",
          estateName: estate?.name || "Estate",
          propertyAddress: estate
            ? [
                estate.address_line1,
                estate.address_line2,
                estate.city,
                estate.state,
                estate.country
              ].filter(Boolean).join(", ")
            : ""
        }];
      })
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
        "Property: " + (unit?.propertyName || "Property"),
        "Estate: " + (unit?.estateName || "Estate"),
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

      /* Existing Active tenancies can also receive agreements.
         Ended, terminated and cancelled tenancies are excluded. */

      if (!["ended", "terminated", "cancelled"].includes(tenancy.status)) {

        actions.appendChild(makeButton(
          "Edit / Prepare Agreement",
          () => openAgreementEditor(tenancy, tenant, unit)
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
