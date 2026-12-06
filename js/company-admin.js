
/* =====================================================
   ESTATEPRO — COMPANY ADMIN WORKSPACE
   ESTATE CREATION + ESTATE EDITING
   PROPERTY MANAGEMENT WORKSPACE EVENT ENABLED
   WORKSPACE PERSISTENCE FIX
   FOCUSED MANAGEMENT SCREENS
   ===================================================== */

(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const supabase = window.supabaseClient;

  if (!supabase) {
    console.error("EstatePro: Supabase client unavailable.");
    return;
  }

  let currentUser = null;
  let memberships = [];
  let activeOrganizationId = null;
  let previewObjectUrl = null;
  let editingEstateId = null;
  let editingEstateImageUrl = null;

  /* ---------- STYLES ---------- */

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

    .ca-view-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 22px;
      padding: 15px 17px;
      border-radius: 11px;
      background: #142541;
      color: white;
    }

    .ca-view-bar strong {
      font-size: 16px;
    }

    .ca-back-btn {
      padding: 10px 14px;
      border: 1px solid #d8b76a;
      border-radius: 8px;
      background: transparent;
      color: #f0d58e;
      font-weight: 800;
      cursor: pointer;
    }

    .ca-container > [hidden],
    .ca-container [hidden] {
      display: none !important;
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
      scroll-margin-top: 90px;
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

    .ca-estate-image {
      display: block;
      width: 100%;
      max-height: 220px;
      object-fit: cover;
      border-radius: 10px;
      margin-bottom: 12px;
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

    .ca-form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    .ca-field {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .ca-field.full {
      grid-column: 1 / -1;
    }

    .ca-field label {
      font-size: 12px;
      font-weight: 800;
      color: #46566d;
    }

    .ca-field input,
    .ca-field textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 12px;
      border: 1px solid #dce2eb;
      border-radius: 8px;
      background: #fff;
      color: #172942;
      font: inherit;
      font-size: 13px;
    }

    .ca-field textarea {
      min-height: 85px;
      resize: vertical;
    }

    .ca-field input:focus,
    .ca-field textarea:focus {
      outline: 2px solid rgba(216,183,106,.35);
      border-color: #c6a454;
    }

    .ca-primary-btn {
      margin-top: 17px;
      padding: 13px 20px;
      border: 0;
      border-radius: 8px;
      background: #142541;
      color: #f0d58e;
      font-weight: 800;
      cursor: pointer;
    }

    .ca-secondary-btn {
      margin-top: 17px;
      margin-left: 8px;
      padding: 12px 18px;
      border: 1px solid #dce2eb;
      border-radius: 8px;
      background: white;
      color: #46566d;
      font-weight: 800;
      cursor: pointer;
    }

    .ca-edit-btn {
      margin-top: 12px;
      padding: 10px 16px;
      border: 1px solid #d8b76a;
      border-radius: 8px;
      background: #142541;
      color: #f0d58e;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }

    .ca-primary-btn:disabled,
    .ca-edit-btn:disabled {
      opacity: .6;
      cursor: wait;
    }

    .ca-form-feedback {
      display: none;
      margin-top: 14px;
      padding: 12px;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1.5;
    }

    .ca-form-feedback.success {
      display: block;
      background: #edf7f0;
      color: #287444;
    }

    .ca-form-feedback.error {
      display: block;
      background: #fff0f0;
      color: #a32f2f;
    }

    @media(max-width:600px) {
      .ca-stats {
        grid-template-columns: 1fr;
      }

      .ca-form-grid {
        grid-template-columns: 1fr;
      }

      .ca-field.full {
        grid-column: auto;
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

      <div class="ca-view-bar" id="caViewBar" hidden>
        <strong id="caViewTitle">Management</strong>

        <button type="button" class="ca-back-btn" id="caBackDashboard">
          ← Back to Dashboard
        </button>
      </div>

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

      <section class="ca-section" id="caEstateFormSection">
        <h2 id="caFormTitle">Add New Estate</h2>

        <form id="caEstateForm">

          <div class="ca-form-grid">

            <div class="ca-field full">
              <label for="caEstateName">Estate Name *</label>
              <input id="caEstateName" name="name"
                placeholder="e.g. Greenfield Estate" required>
            </div>

            <div class="ca-field">
              <label for="caEstateCode">Estate Code</label>
              <input id="caEstateCode" name="estate_code"
                placeholder="e.g. GFE001">
            </div>

            <div class="ca-field">
              <label for="caEstateCountry">Country *</label>
              <input id="caEstateCountry" name="country"
                value="Nigeria" required>
            </div>

            <div class="ca-field full">
              <label for="caEstateDescription">Description</label>
              <textarea id="caEstateDescription" name="description"
                placeholder="Brief description of the estate"></textarea>
            </div>

            <div class="ca-field full">
              <label for="caEstateAddress">Street Address *</label>
              <input id="caEstateAddress" name="address_line1"
                placeholder="e.g. 15 Admiralty Road" required>
            </div>

            <div class="ca-field full">
              <label for="caEstateAddress2">Additional Address Details</label>
              <input id="caEstateAddress2" name="address_line2"
                placeholder="e.g. Lekki Phase 1">
            </div>

            <div class="ca-field">
              <label for="caEstateCity">City *</label>
              <input id="caEstateCity" name="city"
                placeholder="e.g. Lagos" required>
            </div>

            <div class="ca-field">
              <label for="caEstateState">State *</label>
              <input id="caEstateState" name="state"
                placeholder="e.g. Lagos State" required>
            </div>

            <div class="ca-field">
              <label for="caEstatePostal">Postal Code</label>
              <input id="caEstatePostal" name="postal_code"
                placeholder="Optional">
            </div>

            <div class="ca-field full">
              <label for="caEstateImage">Upload Estate Picture</label>

              <input id="caEstateImage" name="cover_image"
                type="file" accept="image/jpeg,image/png,image/webp">

              <small style="color:#718096;">
                Choose a picture from your phone. Maximum size: 5 MB.
                JPG, PNG or WebP. Leave empty to keep the current picture.
              </small>

              <img id="caEstatePreview"
                alt="Estate picture preview"
                style="display:none;width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin-top:10px;">
            </div>

            <div class="ca-field">
              <label for="caEstateLatitude">Latitude</label>
              <input id="caEstateLatitude" name="latitude"
                type="number" step="any" placeholder="Optional">
            </div>

            <div class="ca-field">
              <label for="caEstateLongitude">Longitude</label>
              <input id="caEstateLongitude" name="longitude"
                type="number" step="any" placeholder="Optional">
            </div>

          </div>

          <button type="submit" class="ca-primary-btn" id="caSaveEstate">
            Save Estate
          </button>

          <button type="button" class="ca-secondary-btn"
            id="caCancelEdit" style="display:none;">
            Cancel Edit
          </button>

          <div id="caEstateFeedback" class="ca-form-feedback"></div>

        </form>
      </section>

      <section class="ca-section" id="caEstateDirectorySection">
        <h2>Estate Directory</h2>
        <div id="caEstateList">
          <div class="ca-empty">Loading estates...</div>
        </div>
      </section>

      <section class="ca-section" id="caManagementModulesSection">
        <h2>Management Modules</h2>
        <div class="ca-message">
          Property units, landlords, tenants, staff, payments,
          maintenance and reports will be connected in upcoming stages.
        </div>
      </section>

    </main>
  `;

  document.body.appendChild(overlay);

  /* ---------- OPEN AND CLOSE ---------- */

  function showCompanyDashboard() {
    const main = overlay.querySelector(".ca-container");
    const viewBar = $("#caViewBar");

    [...main.children].forEach(child => {
      child.hidden = false;
    });

    viewBar.hidden = true;

    const title = $("#caViewTitle");
    if (title) title.textContent = "Management";
  }

  function openWorkspace() {
    showCompanyDashboard();
    overlay.classList.add("open");

    window.dispatchEvent(
      new Event("estatepro:company-workspace-open")
    );

    loadCompanyData();
  }

  function closeWorkspace() {
    overlay.classList.remove("open");
  }

  /* ---------- FOCUSED MANAGEMENT NAVIGATION ---------- */

  window.estateProOpenCompanySection = function(sectionName) {
    openWorkspace();

    const main = overlay.querySelector(".ca-container");
    const viewBar = $("#caViewBar");
    const viewTitle = $("#caViewTitle");

    const views = {
      estates: {
        title: "Estate Management",
        selectors: [
          "#caEstateFormSection",
          "#caEstateDirectorySection"
        ]
      },

      properties: {
        title: "Properties & Units",
        selectors: [
          "#propertyManagementSection"
        ]
      },

      tenants: {
        title: "Tenant Management",
        selectors: [
          "#tenantManagementModule"
        ]
      },

      landlords: {
        title: "Landlord Management",
        selectors: [
          "#landlordManagementModule"
        ]
      }
    };

    const selectedView = views[sectionName];

    if (!selectedView) {
      console.warn(
        "EstatePro: Unknown company section:",
        sectionName
      );
      return;
    }

    let attempts = 0;
    const maxAttempts = 40;

    function displayView() {
      const targets = selectedView.selectors
        .map(selector => main.querySelector(selector))
        .filter(Boolean);

      if (targets.length !== selectedView.selectors.length) {
        attempts++;

        if (attempts < maxAttempts) {
          window.setTimeout(displayView, 250);
        } else {
          console.warn(
            "EstatePro: Management section could not be loaded:",
            sectionName
          );
        }

        return;
      }

      /*
       * Find the direct children of the main container
       * that contain the requested module(s).
       */

      const visibleTopLevel = new Set();

      targets.forEach(target => {
        let node = target;

        while (
          node &&
          node.parentElement &&
          node.parentElement !== main
        ) {
          node = node.parentElement;
        }

        if (node && node.parentElement === main) {
          visibleTopLevel.add(node);
        }
      });

      /*
       * Hide the dashboard and unrelated sections.
       */

      [...main.children].forEach(child => {
        child.hidden =
          child !== viewBar &&
          !visibleTopLevel.has(child);
      });

      /*
       * For nested modules, hide unrelated siblings
       * inside their containing section.
       */

      targets.forEach(target => {
        let node = target;

        while (
          node &&
          node.parentElement &&
          node.parentElement !== main
        ) {
          const parent = node.parentElement;

          [...parent.children].forEach(sibling => {
            if (sibling !== node) {
              sibling.hidden = true;
            }
          });

          node.hidden = false;
          node = parent;
        }
      });

      targets.forEach(target => {
        target.hidden = false;
      });

      viewTitle.textContent = selectedView.title;
      viewBar.hidden = false;

      main.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }

    displayView();
  };

  $("#caClose").addEventListener("click", closeWorkspace);

  $("#caBackDashboard").addEventListener("click", () => {
    showCompanyDashboard();

    const main = overlay.querySelector(".ca-container");

    main.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });

  /* ---------- ADMIN BUTTON ---------- */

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

    // Do not close the workspace here.
    // Authentication refreshes can call this function.
    // Closing here would interrupt file selection and form editing.
  }

  /* ---------- CHECK COMPANY ADMIN ---------- */

  async function checkCompanyAdmin(user) {
    currentUser = user;

    // Remove the button if necessary, but preserve the workspace.
    hideAdminButton();

    memberships = [];
    activeOrganizationId = null;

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

  /* ---------- LOAD COMPANY DATA ---------- */

  async function loadCompanyData() {
    const companySelect = $("#caCompanySelect");
    const estateList = $("#caEstateList");

    estateList.textContent = "Loading company information...";

    const organizationIds = [
      ...new Set(memberships.map(item => item.organization_id))
    ];

    if (!organizationIds.length) {
      estateList.textContent = "No company membership found.";
      return;
    }

    const { data: companies, error } = await supabase
      .from("organizations")
      .select("id, name")
      .in("id", organizationIds);

    if (error) {
      estateList.textContent = "Unable to load company information.";
      console.error(error.message);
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
      .select(`
        id,
        name,
        estate_code,
        description,
        address_line1,
        address_line2,
        city,
        state,
        country,
        postal_code,
        latitude,
        longitude,
        status,
        cover_image_url
      `)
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

      if (estate.cover_image_url) {
        const image = document.createElement("img");

        image.src = estate.cover_image_url;
        image.alt = estate.name;
        image.loading = "lazy";
        image.className = "ca-estate-image";

        item.appendChild(image);
      }

      const name = document.createElement("strong");
      name.textContent = estate.name;

      const address = document.createElement("small");

      address.textContent = [
        estate.address_line1,
        estate.address_line2,
        estate.city,
        estate.state,
        estate.country
      ].filter(Boolean).join(", ");

      const status = document.createElement("span");
      status.className = "ca-status";
      status.textContent = estate.status || "Active";

      item.append(name, address, status);

      if (estate.estate_code) {
        const code = document.createElement("small");
        code.textContent = "Estate Code: " + estate.estate_code;
        item.appendChild(code);
      }

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "ca-edit-btn";
      editButton.textContent = "Edit Estate";

      editButton.addEventListener("click", () => {
        startEditingEstate(estate);
      });

      item.appendChild(editButton);
      estateList.appendChild(item);
    });
  }

  /* ---------- ESTATE IMAGE PREVIEW ---------- */

  function clearPreviewObjectUrl() {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
  }

  $("#caEstateImage").addEventListener("change", event => {
    const file = event.target.files[0];
    const preview = $("#caEstatePreview");

    clearPreviewObjectUrl();

    preview.style.display = "none";
    preview.removeAttribute("src");

    if (!file) {
      if (editingEstateImageUrl) {
        preview.src = editingEstateImageUrl;
        preview.style.display = "block";
      }
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      event.target.value = "";
      alert("Please select a JPG, PNG or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      event.target.value = "";
      alert("Image must not exceed 5 MB.");
      return;
    }

    previewObjectUrl = URL.createObjectURL(file);
    preview.src = previewObjectUrl;
    preview.style.display = "block";
  });

  /* ---------- ESTATE FEEDBACK ---------- */

  function showEstateFeedback(message, type) {
    const feedback = $("#caEstateFeedback");

    feedback.textContent = message;
    feedback.className = "ca-form-feedback " + type;
  }

  /* ---------- RESET FORM ---------- */

  function resetEstateForm() {
    const form = $("#caEstateForm");

    form.reset();

    $("#caEstateCountry").value = "Nigeria";

    clearPreviewObjectUrl();

    const preview = $("#caEstatePreview");
    preview.style.display = "none";
    preview.removeAttribute("src");

    editingEstateId = null;
    editingEstateImageUrl = null;

    $("#caFormTitle").textContent = "Add New Estate";
    $("#caSaveEstate").textContent = "Save Estate";
    $("#caCancelEdit").style.display = "none";

    $("#caEstateFeedback").className = "ca-form-feedback";
    $("#caEstateFeedback").textContent = "";
  }

  /* ---------- START EDITING ---------- */

  function startEditingEstate(estate) {
    if (!estate || !estate.id) return;

    editingEstateId = estate.id;
    editingEstateImageUrl = estate.cover_image_url || null;

    const form = $("#caEstateForm");

    form.elements["name"].value = estate.name || "";
    form.elements["estate_code"].value = estate.estate_code || "";
    form.elements["country"].value = estate.country || "Nigeria";
    form.elements["description"].value = estate.description || "";
    form.elements["address_line1"].value = estate.address_line1 || "";
    form.elements["address_line2"].value = estate.address_line2 || "";
    form.elements["city"].value = estate.city || "";
    form.elements["state"].value = estate.state || "";
    form.elements["postal_code"].value = estate.postal_code || "";
    form.elements["latitude"].value =
      estate.latitude ?? "";
    form.elements["longitude"].value =
      estate.longitude ?? "";

    form.elements["cover_image"].value = "";

    clearPreviewObjectUrl();

    const preview = $("#caEstatePreview");

    if (editingEstateImageUrl) {
      preview.src = editingEstateImageUrl;
      preview.style.display = "block";
    } else {
      preview.removeAttribute("src");
      preview.style.display = "none";
    }

    $("#caFormTitle").textContent = "Edit Estate";
    $("#caSaveEstate").textContent = "Update Estate";
    $("#caCancelEdit").style.display = "inline-block";

    $("#caEstateFeedback").className = "ca-form-feedback";
    $("#caEstateFeedback").textContent = "";

    $("#caEstateFormSection").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  $("#caCancelEdit").addEventListener("click", () => {
    resetEstateForm();
  });

  /* ---------- VALIDATE COORDINATES ---------- */

  function getCoordinates(form) {
    const latitudeText = String(
      form.elements["latitude"].value || ""
    ).trim();

    const longitudeText = String(
      form.elements["longitude"].value || ""
    ).trim();

    if (
      (latitudeText && !longitudeText) ||
      (!latitudeText && longitudeText)
    ) {
      throw new Error(
        "Enter both latitude and longitude, or leave both empty."
      );
    }

    const latitude = latitudeText ? Number(latitudeText) : null;
    const longitude = longitudeText ? Number(longitudeText) : null;

    if (
      latitude !== null &&
      (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)
    ) {
      throw new Error("Latitude must be between -90 and 90.");
    }

    if (
      longitude !== null &&
      (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    ) {
      throw new Error("Longitude must be between -180 and 180.");
    }

    return { latitude, longitude };
  }

  /* ---------- UPLOAD ESTATE PICTURE ---------- */

  async function uploadEstatePicture(file) {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      throw new Error("Please select a JPG, PNG or WebP image.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image must not exceed 5 MB.");
    }

    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };

    const uniqueId = crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now() + "-" + Math.random().toString(36).slice(2);

    const fileName =
      uniqueId + "." + extensions[file.type];

    const path = activeOrganizationId + "/" + fileName;

    const { error } = await supabase.storage
      .from("estate-photos")
      .upload(path, file, {
        contentType: file.type,
        upsert: false
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("estate-photos")
      .getPublicUrl(path);

    return {
      url: data.publicUrl,
      path
    };
  }

  /* ---------- SAVE OR UPDATE ESTATE ---------- */

  $("#caEstateForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#caSaveEstate");
    const form = event.currentTarget;

    if (!currentUser || !activeOrganizationId) {
      showEstateFeedback(
        "Please select a valid management company.",
        "error"
      );
      return;
    }

    const value = name =>
      String(form.elements[name].value || "").trim();

    let uploadedImagePath = null;

    button.disabled = true;
    button.textContent = editingEstateId
      ? "Updating Estate..."
      : "Saving Estate...";

    try {
      const { latitude, longitude } = getCoordinates(form);

      const imageFile = form.elements["cover_image"].files[0];

      let imageUrl = editingEstateImageUrl;

      if (imageFile) {
        showEstateFeedback(
          "Uploading estate picture...",
          "success"
        );

        const uploaded = await uploadEstatePicture(imageFile);

        imageUrl = uploaded.url;
        uploadedImagePath = uploaded.path;
      }

      const estate = {
        name: value("name"),
        estate_code: value("estate_code") || null,
        description: value("description") || null,
        address_line1: value("address_line1"),
        address_line2: value("address_line2") || null,
        city: value("city"),
        state: value("state"),
        country: value("country"),
        postal_code: value("postal_code") || null,
        latitude,
        longitude,
        cover_image_url: imageUrl
      };

      if (!estate.name || !estate.address_line1 ||
          !estate.city || !estate.state || !estate.country) {
        throw new Error("Please complete all required fields.");
      }

      let result;

      if (editingEstateId) {
        result = await supabase
          .from("estates")
          .update(estate)
          .eq("id", editingEstateId)
          .eq("organization_id", activeOrganizationId)
          .select("id")
          .maybeSingle();

        if (result.error) throw result.error;

        if (!result.data) {
          throw new Error(
            "No estate was updated. Check your Company Admin permissions."
          );
        }

      } else {
        result = await supabase
          .from("estates")
          .insert({
            ...estate,
            organization_id: activeOrganizationId,
            created_by: currentUser.id
          })
          .select("id")
          .single();

        if (result.error) throw result.error;
      }

      const wasEditing = Boolean(editingEstateId);

      resetEstateForm();

      showEstateFeedback(
        wasEditing
          ? "Estate details updated successfully!"
          : "Estate and picture saved successfully!",
        "success"
      );

      await loadEstates(activeOrganizationId);

    } catch (error) {
      console.error("Estate save failed:", error);

      if (uploadedImagePath) {
        const { error: cleanupError } = await supabase.storage
          .from("estate-photos")
          .remove([uploadedImagePath]);

        if (cleanupError) {
          console.error(
            "Uploaded picture cleanup failed:",
            cleanupError.message
          );
        }
      }

      showEstateFeedback(
        "Estate could not be saved: " +
        (error.message || "An unexpected error occurred."),
        "error"
      );

    } finally {
      button.disabled = false;

      button.textContent = editingEstateId
        ? "Update Estate"
        : "Save Estate";
    }
  });

  /* ---------- COMPANY SWITCHER ---------- */

  $("#caCompanySelect").addEventListener("change", async event => {
    resetEstateForm();
    activeOrganizationId = event.target.value;

    await loadEstates(activeOrganizationId);
  });

  /* ---------- AUTHENTICATION ---------- */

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
        resetEstateForm();
        hideAdminButton();

        // Close the workspace only on an actual sign-out.
        closeWorkspace();
        return;
      }

      if (session?.user) {
        checkCompanyAdmin(session.user);
      }
    });
  }

  initialiseCompanyAdmin();

})();
