
/* =====================================================
   ESTATEPRO — LANDLORD MANAGEMENT
   LANDLORD REGISTRATION + EDITING
   PROPERTY / UNIT OWNERSHIP ASSIGNMENTS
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
  let memberships = [];
  let activeOrganizationId = null;
  let editingLandlordId = null;
  let properties = [];
  let units = [];
  let estates = [];
  let landlords = [];
  let ownershipRecords = [];

  /* ---------- STYLES ---------- */

  const styles = document.createElement("style");

  styles.textContent = `
    .lm-panel { margin-top: 18px; }

    .lm-subsection {
      margin-top: 20px;
      padding: 18px;
      border: 1px solid #e5eaf1;
      border-radius: 11px;
      background: #fbfcfe;
    }

    .lm-subsection h3 {
      margin: 0 0 15px;
      color: #142541;
      font-size: 16px;
    }

    .lm-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 13px;
    }

    .lm-field {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .lm-field.full { grid-column: 1 / -1; }

    .lm-field label {
      color: #46566d;
      font-size: 12px;
      font-weight: 800;
    }

    .lm-field input,
    .lm-field select {
      width: 100%;
      box-sizing: border-box;
      padding: 12px;
      border: 1px solid #dce2eb;
      border-radius: 8px;
      background: white;
      color: #172942;
      font: inherit;
      font-size: 13px;
    }

    .lm-field input:focus,
    .lm-field select:focus {
      outline: 2px solid rgba(216,183,106,.3);
      border-color: #c6a454;
    }

    .lm-btn {
      margin-top: 15px;
      padding: 12px 17px;
      border: 0;
      border-radius: 8px;
      background: #142541;
      color: #f0d58e;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }

    .lm-btn.secondary {
      margin-left: 7px;
      border: 1px solid #dce2eb;
      background: white;
      color: #46566d;
    }

    .lm-btn.danger {
      border: 1px solid #f0caca;
      background: #fff1f1;
      color: #a32f2f;
    }

    .lm-btn:disabled {
      opacity: .6;
      cursor: wait;
    }

    .lm-feedback {
      display: none;
      margin-top: 12px;
      padding: 12px;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1.5;
    }

    .lm-feedback.success {
      display: block;
      background: #edf7f0;
      color: #287444;
    }

    .lm-feedback.error {
      display: block;
      background: #fff0f0;
      color: #a32f2f;
    }

    .lm-landlord-card {
      padding: 17px 0;
      border-bottom: 1px solid #e9edf3;
    }

    .lm-landlord-card:last-child { border-bottom: 0; }

    .lm-landlord-card strong {
      display: block;
      color: #142541;
      font-size: 15px;
    }

    .lm-landlord-card small {
      display: block;
      margin-top: 5px;
      color: #718096;
      font-size: 12px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    .lm-owner-item {
      margin-top: 9px;
      padding: 11px;
      border: 1px solid #e5eaf1;
      border-radius: 8px;
      background: white;
    }

    .lm-owner-item strong { font-size: 12px; }
    .lm-owner-item small { margin-top: 4px; }

    .lm-empty {
      padding: 18px 8px;
      color: #718096;
      text-align: center;
      font-size: 13px;
      line-height: 1.6;
    }

    .lm-tag {
      display: inline-block;
      margin-top: 8px;
      padding: 5px 9px;
      border-radius: 20px;
      background: #f4edda;
      color: #795e20;
      font-size: 10px;
      font-weight: 800;
    }

    @media(max-width:600px) {
      .lm-grid { grid-template-columns: 1fr; }
      .lm-field.full { grid-column: auto; }
      .lm-subsection { padding: 14px; }
    }
  `;

  document.head.appendChild(styles);

  /* ---------- HELPERS ---------- */

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  function showFeedback(element, message, type) {
    element.textContent = message;
    element.className = "lm-feedback " + type;
  }

  function clearFeedback(element) {
    element.textContent = "";
    element.className = "lm-feedback";
  }

  function getCompanyMembership(organizationId) {
    return memberships.some(item =>
      item.organization_id === organizationId &&
      ["company_admin", "estate_admin"].includes(item.role)
    );
  }

  /* ---------- FIND MANAGEMENT MODULES ---------- */

  function mountWorkspace() {
    const overlay = $("#companyAdminOverlay");

    if (!overlay) return false;

    const sections = [...overlay.querySelectorAll(".ca-section")];

    const moduleSection = sections.find(section => {
      const heading = $("h2", section);
      return heading &&
        heading.textContent.trim() === "Management Modules";
    });

    if (!moduleSection) return false;

    if ($("#landlordManagementModule", moduleSection)) {
      return true;
    }

    const oldMessage = $(".ca-message", moduleSection);

    if (oldMessage) oldMessage.remove();

    const module = document.createElement("div");
    module.id = "landlordManagementModule";
    module.className = "lm-panel";

    module.innerHTML = `
      <div class="lm-subsection">
        <h3 id="lmLandlordFormTitle">Register Landlord</h3>

        <form id="lmLandlordForm">
          <div class="lm-grid">

            <div class="lm-field full">
              <label for="lmFullName">Full Name *</label>
              <input id="lmFullName"
                name="full_name"
                placeholder="Landlord's full name"
                required>
            </div>

            <div class="lm-field">
              <label for="lmEmail">Email Address</label>
              <input id="lmEmail"
                name="email"
                type="email"
                placeholder="name@example.com">
            </div>

            <div class="lm-field">
              <label for="lmPhone">Phone Number</label>
              <input id="lmPhone"
                name="phone"
                type="tel"
                placeholder="e.g. 08012345678">
            </div>

            <div class="lm-field full">
              <label for="lmAddress">Residential / Contact Address</label>
              <input id="lmAddress"
                name="address"
                placeholder="Landlord's contact address">
            </div>

          </div>

          <button class="lm-btn" id="lmSaveLandlord" type="submit">
            Save Landlord
          </button>

          <button class="lm-btn secondary"
            id="lmCancelEdit"
            type="button"
            style="display:none;">
            Cancel Edit
          </button>

          <div id="lmLandlordFeedback" class="lm-feedback"></div>
        </form>
      </div>

      <div class="lm-subsection">
        <h3>Assign Property Ownership</h3>

        <form id="lmOwnershipForm">
          <div class="lm-grid">

            <div class="lm-field full">
              <label for="lmOwnerSelect">Select Landlord *</label>
              <select id="lmOwnerSelect" required>
                <option value="">Select landlord</option>
              </select>
            </div>

            <div class="lm-field">
              <label for="lmAssetType">Ownership Type *</label>
              <select id="lmAssetType" required>
                <option value="property">Entire Property</option>
                <option value="unit">Individual Unit</option>
              </select>
            </div>

            <div class="lm-field">
              <label for="lmAssetSelect">Select Property / Unit *</label>
              <select id="lmAssetSelect" required>
                <option value="">Select an asset</option>
              </select>
            </div>

            <div class="lm-field full">
              <label for="lmOwnershipShare">Ownership Percentage *</label>
              <input id="lmOwnershipShare"
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                placeholder="e.g. 50"
                required>
            </div>

          </div>

          <button class="lm-btn" id="lmSaveOwnership" type="submit">
            Save Ownership Assignment
          </button>

          <div id="lmOwnershipFeedback" class="lm-feedback"></div>
        </form>

        <small style="display:block;margin-top:12px;color:#718096;line-height:1.6;">
          Ownership percentages for the same property or unit cannot
          exceed 100% in total.
        </small>
      </div>

      <div class="lm-subsection">
        <h3>Landlord Directory</h3>
        <div id="lmLandlordList">
          <div class="lm-empty">Loading landlords...</div>
        </div>
      </div>
    `;

    moduleSection.appendChild(module);

    bindModuleEvents();

    return true;
  }

  /* ---------- LOAD COMPANY ASSETS ---------- */

  async function loadCompanyAssets() {
    if (!activeOrganizationId) return;

    const { data: estateData, error: estateError } = await supabase
      .from("estates")
      .select("id, name")
      .eq("organization_id", activeOrganizationId);

    if (estateError) throw estateError;

    estates = estateData || [];

    if (!estates.length) {
      properties = [];
      units = [];
      return;
    }

    const estateIds = estates.map(item => item.id);

    const { data: propertyData, error: propertyError } = await supabase
      .from("properties")
      .select("id, property_name, estate_id")
      .in("estate_id", estateIds);

    if (propertyError) throw propertyError;

    properties = propertyData || [];

    if (!properties.length) {
      units = [];
      return;
    }

    const propertyIds = properties.map(item => item.id);

    const { data: unitData, error: unitError } = await supabase
      .from("property_units")
      .select("id, unit_code, property_id")
      .in("property_id", propertyIds);

    if (unitError) throw unitError;

    units = unitData || [];
  }

  /* ---------- ASSET SELECTOR ---------- */

  function refreshAssetOptions() {
    const type = $("#lmAssetType");
    const select = $("#lmAssetSelect");

    if (!type || !select) return;

    select.innerHTML = "";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select an asset";
    select.appendChild(placeholder);

    if (type.value === "property") {
      properties.forEach(property => {
        const estate = estates.find(item =>
          item.id === property.estate_id
        );

        const option = document.createElement("option");
        option.value = property.id;
        option.textContent =
          property.property_name +
          (estate ? " — " + estate.name : "");

        select.appendChild(option);
      });
    } else {
      units.forEach(unit => {
        const property = properties.find(item =>
          item.id === unit.property_id
        );

        const estate = property
          ? estates.find(item => item.id === property.estate_id)
          : null;

        const option = document.createElement("option");
        option.value = unit.id;
        option.textContent =
          unit.unit_code +
          (property ? " — " + property.property_name : "") +
          (estate ? " — " + estate.name : "");

        select.appendChild(option);
      });
    }
  }

  /* ---------- LOAD LANDLORDS ---------- */

  async function loadLandlords() {
    const list = $("#lmLandlordList");

    if (!list || !activeOrganizationId) return;

    list.textContent = "Loading landlords...";

    const { data, error } = await supabase
      .from("landlords")
      .select("id, full_name, email, phone, address")
      .eq("organization_id", activeOrganizationId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Landlord lookup failed:", error.message);
      list.textContent = "Unable to load landlords.";
      return;
    }

    landlords = data || [];

    await loadOwnershipRecords();

    renderLandlords();
    refreshLandlordOptions();
  }

  /* ---------- LOAD OWNERSHIP RECORDS ---------- */

  async function loadOwnershipRecords() {
    ownershipRecords = [];

    if (!landlords.length) return;

    const landlordIds = landlords.map(item => item.id);

    const { data, error } = await supabase
      .from("property_owners")
      .select("id, landlord_id, property_id, unit_id, ownership_share")
      .in("landlord_id", landlordIds);

    if (error) {
      console.error("Ownership lookup failed:", error.message);
      return;
    }

    ownershipRecords = data || [];
  }

  /* ---------- LANDLORD SELECTOR ---------- */

  function refreshLandlordOptions() {
    const select = $("#lmOwnerSelect");

    if (!select) return;

    select.innerHTML = "";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select landlord";
    select.appendChild(placeholder);

    landlords.forEach(landlord => {
      const option = document.createElement("option");
      option.value = landlord.id;
      option.textContent = landlord.full_name;
      select.appendChild(option);
    });
  }

  /* ---------- RENDER DIRECTORY ---------- */

  function renderLandlords() {
    const list = $("#lmLandlordList");

    if (!list) return;

    list.innerHTML = "";

    if (!landlords.length) {
      list.appendChild(createElement(
        "div",
        "lm-empty",
        "No landlords have been registered for this company yet."
      ));
      return;
    }

    landlords.forEach(landlord => {
      const card = createElement("article", "lm-landlord-card");

      card.appendChild(createElement(
        "strong",
        "",
        landlord.full_name
      ));

      if (landlord.email) {
        card.appendChild(createElement(
          "small",
          "",
          "Email: " + landlord.email
        ));
      }

      if (landlord.phone) {
        card.appendChild(createElement(
          "small",
          "",
          "Phone: " + landlord.phone
        ));
      }

      if (landlord.address) {
        card.appendChild(createElement(
          "small",
          "",
          "Address: " + landlord.address
        ));
      }

      const tag = createElement("span", "lm-tag", "REGISTERED LANDLORD");
      card.appendChild(tag);

      const assigned = ownershipRecords.filter(item =>
        item.landlord_id === landlord.id
      );

      if (assigned.length) {
        const heading = createElement("small", "", "Ownership assignments:");
        heading.style.fontWeight = "800";
        heading.style.marginTop = "13px";
        card.appendChild(heading);

        assigned.forEach(record => {
          const ownerItem = createElement("div", "lm-owner-item");

          let assetName = "Unknown asset";

          if (record.property_id) {
            const property = properties.find(item =>
              item.id === record.property_id
            );

            const estate = property
              ? estates.find(item => item.id === property.estate_id)
              : null;

            assetName = property
              ? property.property_name +
                (estate ? " — " + estate.name : "")
              : assetName;
          } else if (record.unit_id) {
            const unit = units.find(item =>
              item.id === record.unit_id
            );

            const property = unit
              ? properties.find(item => item.id === unit.property_id)
              : null;

            assetName = unit
              ? unit.unit_code +
                (property ? " — " + property.property_name : "")
              : assetName;
          }

          ownerItem.appendChild(createElement(
            "strong",
            "",
            assetName
          ));

          ownerItem.appendChild(createElement(
            "small",
            "",
            (record.property_id ? "Property" : "Unit") +
            " ownership: " +
            Number(record.ownership_share) +
            "%"
          ));

          const removeButton = createElement(
            "button",
            "lm-btn danger",
            "Remove Assignment"
          );

          removeButton.type = "button";

          removeButton.addEventListener("click", () => {
            removeOwnership(record);
          });

          ownerItem.appendChild(removeButton);
          card.appendChild(ownerItem);
        });
      } else {
        card.appendChild(createElement(
          "small",
          "",
          "No ownership assignments yet."
        ));
      }

      const editButton = createElement(
        "button",
        "lm-btn",
        "Edit Landlord"
      );

      editButton.type = "button";
      editButton.addEventListener("click", () => {
        startEditingLandlord(landlord);
      });

      card.appendChild(editButton);
      list.appendChild(card);
    });
  }

  /* ---------- EDIT LANDLORD ---------- */

  function startEditingLandlord(landlord) {
    const form = $("#lmLandlordForm");

    editingLandlordId = landlord.id;

    form.elements["full_name"].value = landlord.full_name || "";
    form.elements["email"].value = landlord.email || "";
    form.elements["phone"].value = landlord.phone || "";
    form.elements["address"].value = landlord.address || "";

    $("#lmLandlordFormTitle").textContent = "Edit Landlord";
    $("#lmSaveLandlord").textContent = "Update Landlord";
    $("#lmCancelEdit").style.display = "inline-block";

    clearFeedback($("#lmLandlordFeedback"));

    form.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function resetLandlordForm() {
    $("#lmLandlordForm").reset();

    editingLandlordId = null;

    $("#lmLandlordFormTitle").textContent = "Register Landlord";
    $("#lmSaveLandlord").textContent = "Save Landlord";
    $("#lmCancelEdit").style.display = "none";

    clearFeedback($("#lmLandlordFeedback"));
  }

  /* ---------- SAVE LANDLORD ---------- */

  async function saveLandlord(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = $("#lmSaveLandlord");
    const feedback = $("#lmLandlordFeedback");

    // Resolve the selected company and refresh membership data
    // before checking permissions.
    const companySelect = $("#caCompanySelect");

    if (companySelect && companySelect.value) {
      activeOrganizationId = companySelect.value;
    }

    if (!currentUser) {
      const { data } = await supabase.auth.getSession();
      currentUser = data.session?.user || null;
    }

    if (currentUser) {
      await loadMemberships();
    }

    if (!activeOrganizationId ||
        !getCompanyMembership(activeOrganizationId)) {
      showFeedback(
        feedback,
        "Your account does not have an active Company Admin or Estate Admin membership for the selected company. Please close and reopen Company Admin, then try again.",
        "error"
      );
      return;
    }

    const record = {
      full_name: form.elements["full_name"].value.trim(),
      email: form.elements["email"].value.trim() || null,
      phone: form.elements["phone"].value.trim() || null,
      address: form.elements["address"].value.trim() || null
    };

    if (!record.full_name) {
      showFeedback(feedback, "Enter the landlord's full name.", "error");
      return;
    }

    button.disabled = true;
    button.textContent = editingLandlordId
      ? "Updating..."
      : "Saving...";

    try {
      let result;

      if (editingLandlordId) {
        result = await supabase
          .from("landlords")
          .update(record)
          .eq("id", editingLandlordId)
          .eq("organization_id", activeOrganizationId)
          .select("id")
          .maybeSingle();

        if (result.error) throw result.error;

        if (!result.data) {
          throw new Error("No landlord was updated. Check your permissions.");
        }
      } else {
        result = await supabase
          .from("landlords")
          .insert({
            ...record,
            organization_id: activeOrganizationId
          })
          .select("id")
          .single();

        if (result.error) throw result.error;
      }

      resetLandlordForm();

      showFeedback(
        feedback,
        "Landlord details saved successfully.",
        "success"
      );

      await loadLandlords();

    } catch (error) {
      console.error("Landlord save failed:", error);

      showFeedback(
        feedback,
        error.message || "Unable to save landlord.",
        "error"
      );
    } finally {
      button.disabled = false;

      button.textContent = editingLandlordId
        ? "Update Landlord"
        : "Save Landlord";
    }
  }

  /* ---------- SAVE OWNERSHIP ---------- */

  async function saveOwnership(event) {
    event.preventDefault();

    const feedback = $("#lmOwnershipFeedback");
    const button = $("#lmSaveOwnership");

    const landlordId = $("#lmOwnerSelect").value;
    const assetType = $("#lmAssetType").value;
    const assetId = $("#lmAssetSelect").value;
    const share = Number($("#lmOwnershipShare").value);

    if (!landlordId || !assetId) {
      showFeedback(
        feedback,
        "Select a landlord and a property or unit.",
        "error"
      );
      return;
    }

    if (!Number.isFinite(share) || share <= 0 || share > 100) {
      showFeedback(
        feedback,
        "Ownership must be greater than 0% and no more than 100%.",
        "error"
      );
      return;
    }

    const landlordExists = landlords.some(item =>
      item.id === landlordId
    );

    if (!landlordExists) {
      showFeedback(feedback, "Select a valid landlord.", "error");
      return;
    }

    button.disabled = true;
    button.textContent = "Saving Assignment...";

    try {
      const target = assetType === "property"
        ? { property_id: assetId, unit_id: null }
        : { property_id: null, unit_id: assetId };

      const existing = ownershipRecords.find(item =>
        item.landlord_id === landlordId &&
        item.property_id === target.property_id &&
        item.unit_id === target.unit_id
      );

      let result;

      if (existing) {
        result = await supabase
          .from("property_owners")
          .update({ ownership_share: share })
          .eq("id", existing.id)
          .select("id")
          .maybeSingle();

        if (result.error) throw result.error;

        if (!result.data) {
          throw new Error("Unable to update this ownership assignment.");
        }
      } else {
        result = await supabase
          .from("property_owners")
          .insert({
            landlord_id: landlordId,
            ...target,
            ownership_share: share
          })
          .select("id")
          .single();

        if (result.error) throw result.error;
      }

      $("#lmOwnershipForm").reset();
      refreshAssetOptions();

      showFeedback(
        feedback,
        "Ownership assignment saved successfully.",
        "success"
      );

      await loadLandlords();

    } catch (error) {
      console.error("Ownership assignment failed:", error);

      showFeedback(
        feedback,
        error.message || "Unable to save ownership assignment.",
        "error"
      );
    } finally {
      button.disabled = false;
      button.textContent = "Save Ownership Assignment";
    }
  }

  /* ---------- REMOVE OWNERSHIP ---------- */

  async function removeOwnership(record) {
    if (!confirm(
      "Remove this landlord's ownership assignment?"
    )) return;

    try {
      const { error } = await supabase
        .from("property_owners")
        .delete()
        .eq("id", record.id);

      if (error) throw error;

      showFeedback(
        $("#lmOwnershipFeedback"),
        "Ownership assignment removed.",
        "success"
      );

      await loadLandlords();

    } catch (error) {
      console.error("Ownership removal failed:", error);

      showFeedback(
        $("#lmOwnershipFeedback"),
        error.message || "Unable to remove assignment.",
        "error"
      );
    }
  }

  /* ---------- EVENT BINDINGS ---------- */

  function bindModuleEvents() {
    $("#lmLandlordForm").addEventListener("submit", saveLandlord);

    $("#lmOwnershipForm").addEventListener("submit", saveOwnership);

    $("#lmCancelEdit").addEventListener("click", resetLandlordForm);

    $("#lmAssetType").addEventListener("change", refreshAssetOptions);
  }

  /* ---------- REFRESH WORKSPACE ---------- */

  async function refreshWorkspace() {
    const select = $("#caCompanySelect");

    if (!select || !select.value) return;

    activeOrganizationId = select.value;

    // Refresh memberships before checking access.
    await loadMemberships();

    if (!getCompanyMembership(activeOrganizationId)) {
      console.warn(
        "Landlord Management access check failed.",
        {
          activeOrganizationId,
          currentUserId: currentUser?.id,
          memberships
        }
      );

      const list = $("#lmLandlordList");

      if (list) {
        list.textContent =
          "Your account does not have an active Company Admin or Estate Admin membership for the selected company.";
      }

      return;
    }

    try {
      await loadCompanyAssets();
      await loadLandlords();
      refreshAssetOptions();

    } catch (error) {
      console.error("Landlord workspace loading failed:", error);

      const list = $("#lmLandlordList");

      if (list) {
        list.textContent =
          "Unable to load landlord information: " +
          (error.message || "Please try again.");
      }
    }
  }

  /* ---------- STARTUP ---------- */

  async function initialise() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Landlord session lookup failed:", error.message);
      return;
    }

    currentUser = data.session?.user || null;

    if (currentUser) {
      await loadMemberships();
    }

    supabase.auth.onAuthStateChange((event, session) => {
      Promise.resolve().then(async () => {
        currentUser = session?.user || null;

        if (!currentUser) {
          memberships = [];
          activeOrganizationId = null;
          return;
        }

        await loadMemberships();
      });
    });

    window.addEventListener(
      "estatepro:company-workspace-open",
      () => {
        // Company Admin dispatches this event before its company
        // list has finished loading. Wait for the selector to be ready.
        mountWorkspace();

        let attempts = 0;

        const waitForCompany = async () => {
          mountWorkspace();

          const select = $("#caCompanySelect");

          if (select && select.value) {
            await refreshWorkspace();
            return;
          }

          attempts++;

          if (attempts < 24) {
            setTimeout(waitForCompany, 250);
          } else {
            console.warn(
              "Landlord Management: company selector did not become ready."
            );
          }
        };

        waitForCompany();
      }
    );

    const companySelect = $("#caCompanySelect");

    if (companySelect) {
      companySelect.addEventListener("change", () => {
        setTimeout(refreshWorkspace, 100);
      });
    }
  }

  /* ---------- LOAD MEMBERSHIPS ---------- */

  async function loadMemberships() {
    if (!currentUser) return;

    const { data, error } = await supabase
      .from("organization_memberships")
      .select("organization_id, role, is_active")
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .in("role", ["company_admin", "estate_admin"]);

    if (error) {
      console.error("Landlord membership lookup failed:", error.message);
      memberships = [];
      return;
    }

    memberships = data || [];
  }

  initialise();

})();
