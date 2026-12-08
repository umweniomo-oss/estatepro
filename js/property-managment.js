
/* =====================================================
   ESTATEPRO — PROPERTY & UNIT MANAGEMENT
   Embedded interactive maps for properties and units
   Company workspace detection and dynamic switching
   ===================================================== */

(() => {
  "use strict";

  const supabase = window.supabaseClient;

  if (!supabase) {
    console.error("Property Management: Supabase client unavailable.");
    return;
  }

  let user = null;
  let companyId = null;
  let estates = [];
  let properties = [];
  let editingPropertyId = null;
  let editingUnitId = null;
  let activePropertyId = null;
  let workspaceObserver = null;

  let leafletPromise = null;
  let propertyMapInstances = [];
  let unitMapInstances = [];
  let mapCounter = 0;

  /* ---------- STYLES ---------- */

  const styles = document.createElement("style");

  styles.textContent = `
    .pm-wrap { margin-top:25px; }

    .pm-panel {
      background:#fff;
      border:1px solid #e5eaf1;
      border-radius:13px;
      padding:20px;
      margin-top:18px;
    }

    .pm-panel h2,.pm-panel h3 {
      color:#142541;
      margin:0 0 15px;
    }

    .pm-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:12px;
    }

    .pm-field {
      display:flex;
      flex-direction:column;
      gap:6px;
    }

    .pm-field.full { grid-column:1/-1; }

    .pm-field label {
      font-size:12px;
      font-weight:800;
      color:#46566d;
    }

    .pm-field input,
    .pm-field select,
    .pm-field textarea {
      box-sizing:border-box;
      width:100%;
      padding:11px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:#fff;
      color:#172942;
      font:inherit;
      font-size:13px;
    }

    .pm-field textarea {
      min-height:80px;
      resize:vertical;
    }

    .pm-btn {
      margin-top:13px;
      padding:11px 16px;
      border:0;
      border-radius:8px;
      background:#142541;
      color:#f0d58e;
      font-weight:800;
      cursor:pointer;
    }

    .pm-btn.alt {
      background:#fff;
      color:#46566d;
      border:1px solid #dce2eb;
      margin-left:6px;
    }

    .pm-btn:disabled {
      opacity:.6;
      cursor:wait;
    }

    .pm-card {
      padding:15px 0;
      border-bottom:1px solid #edf0f5;
    }

    .pm-card:last-child { border-bottom:0; }

    .pm-card strong {
      display:block;
      color:#142541;
      font-size:15px;
    }

    .pm-muted {
      display:block;
      color:#718096;
      font-size:12px;
      line-height:1.6;
      margin-top:5px;
    }

    .pm-tag {
      display:inline-block;
      margin-top:7px;
      padding:4px 8px;
      border-radius:20px;
      background:#edf2f8;
      color:#42536c;
      font-size:10px;
      font-weight:800;
      text-transform:uppercase;
    }

    .pm-feedback {
      display:none;
      margin-top:12px;
      padding:11px;
      border-radius:8px;
      font-size:13px;
      line-height:1.5;
    }

    .pm-feedback.ok {
      display:block;
      background:#edf7f0;
      color:#287444;
    }

    .pm-feedback.bad {
      display:block;
      background:#fff0f0;
      color:#a32f2f;
    }

    .pm-empty {
      padding:16px 0;
      color:#718096;
      font-size:13px;
    }

    .pm-address {
      margin-top:8px;
      padding:10px;
      border-radius:8px;
      background:#f3f5f9;
      color:#46566d;
      font-size:12px;
      line-height:1.6;
    }

    .pm-coordinate-note {
      margin-top:7px;
      color:#718096;
      font-size:11px;
      line-height:1.5;
    }

    /* EMBEDDED MAP PREVIEW */

    .pm-map-heading {
      display:block;
      margin-top:12px;
      margin-bottom:7px;
      color:#46566d;
      font-size:11px;
      font-weight:800;
    }

    .pm-mini-map {
      display:block;
      width:100%;
      height:165px;
      margin-top:5px;
      border:1px solid #dce2eb;
      border-radius:10px;
      overflow:hidden;
      background:#edf2f8;
      z-index:0;
    }

    .pm-mini-map .leaflet-control-attribution {
      font-size:8px;
    }

    .pm-mini-map .leaflet-control-zoom a {
      width:25px;
      height:25px;
      line-height:25px;
    }

    .pm-map-status {
      padding:11px;
      margin-top:9px;
      border-radius:8px;
      background:#f3f5f9;
      color:#718096;
      font-size:11px;
      line-height:1.5;
    }

    @media(max-width:600px) {
      .pm-grid { grid-template-columns:1fr; }
      .pm-field.full { grid-column:auto; }
      .pm-panel { padding:15px; }
      .pm-mini-map { height:155px; }
    }
  `;

  document.head.appendChild(styles);

  /* ---------- PROPERTY MANAGEMENT SECTION ---------- */

  const section = document.createElement("section");

  section.className = "ca-section pm-wrap";
  section.id = "propertyManagementSection";

  section.innerHTML = `
    <h2>Property Management</h2>

    <p class="pm-muted">
      Add residential, commercial and mixed-use properties
      under your estates. Then manage their individual units.
    </p>

    <div class="pm-panel">
      <h3 id="pmPropertyTitle">Add Property</h3>

      <form id="pmPropertyForm">
        <div class="pm-grid">

          <div class="pm-field full">
            <label for="pmEstate">Select Estate *</label>
            <select id="pmEstate" required></select>
          </div>

          <div class="pm-field full">
            <label for="pmPropertyName">Property Name *</label>
            <input id="pmPropertyName" required
              placeholder="e.g. Block A, Shopping Plaza, Villa 1">
          </div>

          <div class="pm-field">
            <label for="pmPropertyType">Property Type *</label>
            <select id="pmPropertyType" required>
              <option value="residential">Residential</option>
              <option value="commercial">Commercial</option>
              <option value="mixed_use">Mixed Use</option>
            </select>
          </div>

          <div class="pm-field">
            <label for="pmPropertyStatus">Status</label>
            <select id="pmPropertyStatus">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>

          <div class="pm-field full">
            <label for="pmPropertyDescription">Description</label>
            <textarea id="pmPropertyDescription"
              placeholder="Optional property description"></textarea>
          </div>

          <div class="pm-field">
            <label for="pmPropertyLat">Latitude</label>
            <input id="pmPropertyLat" type="number" step="any">
          </div>

          <div class="pm-field">
            <label for="pmPropertyLng">Longitude</label>
            <input id="pmPropertyLng" type="number" step="any">
          </div>

        </div>

        <button class="pm-btn" id="pmSaveProperty" type="submit">
          Save Property
        </button>

        <button class="pm-btn alt" id="pmCancelProperty"
          type="button" hidden>Cancel</button>

        <div id="pmPropertyFeedback" class="pm-feedback"></div>
      </form>
    </div>

    <div class="pm-panel">
      <h3>Property Directory</h3>
      <div id="pmPropertyList" class="pm-empty">
        Select a company to load its estates.
      </div>
    </div>

    <div class="pm-panel" id="pmUnitPanel" hidden>

      <h3 id="pmUnitTitle">Add Unit</h3>
      <p id="pmUnitPropertyName" class="pm-muted"></p>
      <div id="pmInheritedAddress" class="pm-address"></div>

      <form id="pmUnitForm">
        <div class="pm-grid">

          <div class="pm-field">
            <label for="pmUnitCode">Unit Code / Number *</label>
            <input id="pmUnitCode" required
              placeholder="e.g. House 1, Flat 2, Shop 4">
          </div>

          <div class="pm-field">
            <label for="pmUnitType">Unit Type</label>
            <input id="pmUnitType"
              placeholder="e.g. 3-bedroom flat, Shop">
          </div>

          <div class="pm-field">
            <label for="pmFloor">Floor / Level</label>
            <input id="pmFloor" placeholder="e.g. Ground floor">
          </div>

          <div class="pm-field">
            <label for="pmBedrooms">Bedrooms</label>
            <input id="pmBedrooms" type="number" min="0" step="1">
          </div>

          <div class="pm-field">
            <label for="pmBathrooms">Bathrooms</label>
            <input id="pmBathrooms" type="number" min="0" step="0.5">
          </div>

          <div class="pm-field">
            <label for="pmSize">Size (sqm)</label>
            <input id="pmSize" type="number" min="0" step="any">
          </div>

          <div class="pm-field">
            <label for="pmRent">Monthly Rent (₦)</label>
            <input id="pmRent" type="number" min="0" step="any">
          </div>

          <div class="pm-field">
            <label for="pmUnitStatus">Unit Status</label>
            <select id="pmUnitStatus">
              <option value="vacant">Vacant</option>
              <option value="occupied">Occupied</option>
              <option value="reserved">Reserved</option>
              <option value="maintenance">Maintenance</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div class="pm-field full">
            <label>Unit Map Coordinates</label>
            <p class="pm-coordinate-note">
              Enter the actual latitude and longitude of this
              individual unit if available. Both fields must be
              supplied together. These coordinates will be used
              to locate the unit on the EstatePro maps.
            </p>
          </div>

          <div class="pm-field">
            <label for="pmUnitLat">Unit Latitude</label>
            <input id="pmUnitLat" type="number" step="any"
              placeholder="e.g. 6.5244">
          </div>

          <div class="pm-field">
            <label for="pmUnitLng">Unit Longitude</label>
            <input id="pmUnitLng" type="number" step="any"
              placeholder="e.g. 3.3792">
          </div>

        </div>

        <button class="pm-btn" id="pmSaveUnit" type="submit">
          Save Unit
        </button>

        <button class="pm-btn alt" id="pmCancelUnit"
          type="button" hidden>Cancel</button>

        <div id="pmUnitFeedback" class="pm-feedback"></div>
      </form>

      <div class="pm-panel">
        <h3>Units in this Property</h3>
        <div id="pmUnitList" class="pm-empty">
          Loading units...
        </div>
      </div>
    </div>
  `;

  const $ = (selector, root = section) =>
    root.querySelector(selector);

  /* ---------- MOUNT SECTION ---------- */

  function mount() {
    const estateList = document.querySelector("#caEstateList");
    const estateSection = estateList?.closest(".ca-section");

    if (!estateSection) return false;

    if (!section.isConnected) {
      estateSection.insertAdjacentElement("afterend", section);
    }

    if (workspaceObserver) {
      workspaceObserver.disconnect();
      workspaceObserver = null;
    }

    return true;
  }

  function waitForCompanyWorkspace() {
    if (mount()) {
      loadEstates().catch(error => {
        console.error("Property Management loading error:", error);
      });
      return;
    }

    if (workspaceObserver) return;

    workspaceObserver = new MutationObserver(() => {
      if (mount()) {
        loadEstates().catch(error => {
          console.error("Property Management loading error:", error);
        });
      }
    });

    workspaceObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  /* ---------- GENERAL HELPERS ---------- */

  function feedback(id, message, type) {
    const el = $("#" + id);
    if (!el) return;

    el.textContent = message;
    el.className = "pm-feedback " + type;
  }

  function clearFeedback(id) {
    const el = $("#" + id);
    if (!el) return;

    el.textContent = "";
    el.className = "pm-feedback";
  }

  function numberOrNull(value) {
    if (value === "" || value == null) return null;

    const n = Number(value);

    if (!Number.isFinite(n)) {
      throw new Error("Enter a valid number.");
    }

    return n;
  }

  function addressOf(estate) {
    return [
      estate.address_line1,
      estate.address_line2,
      estate.city,
      estate.state,
      estate.country
    ].filter(Boolean).join(", ");
  }

  function validateCoordinates(lat, lng) {
    if ((lat === null) !== (lng === null)) {
      throw new Error(
        "Enter both latitude and longitude or leave both empty."
      );
    }

    if (lat !== null && (lat < -90 || lat > 90)) {
      throw new Error("Latitude must be between -90 and 90.");
    }

    if (lng !== null && (lng < -180 || lng > 180)) {
      throw new Error("Longitude must be between -180 and 180.");
    }
  }

  /* ---------- EMBEDDED MAP SYSTEM ---------- */

  function loadLeaflet() {
    if (window.L) {
      return Promise.resolve(window.L);
    }

    if (leafletPromise) {
      return leafletPromise;
    }

    leafletPromise = new Promise((resolve, reject) => {
      let css = document.querySelector(
        'link[href*="leaflet.css"]'
      );

      if (!css) {
        css = document.createElement("link");
        css.rel = "stylesheet";
        css.href =
          "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";

        document.head.appendChild(css);
      }

      const existingScript = document.querySelector(
        'script[src*="leaflet.js"]'
      );

      if (existingScript) {
        if (window.L) {
          resolve(window.L);
          return;
        }

        existingScript.addEventListener("load", () => {
          if (window.L) resolve(window.L);
          else reject(new Error("Leaflet did not initialise."));
        }, { once: true });

        existingScript.addEventListener("error", () => {
          reject(new Error("Could not load the map library."));
        }, { once: true });

        return;
      }

      const script = document.createElement("script");
      script.src =
        "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;

      script.onload = () => {
        if (window.L) {
          resolve(window.L);
        } else {
          reject(new Error("Leaflet did not initialise."));
        }
      };

      script.onerror = () => {
        reject(new Error("Could not load the map library."));
      };

      document.head.appendChild(script);
    }).catch(error => {
      leafletPromise = null;
      throw error;
    });

    return leafletPromise;
  }

  function clearMapInstances(instances) {
    instances.forEach(map => {
      try {
        map.remove();
      } catch (error) {
        console.warn("Map cleanup warning:", error);
      }
    });

    instances.length = 0;
  }

  function appendMapPreview(card, lat, lng, label, instances) {
    const heading = document.createElement("span");
    heading.className = "pm-map-heading";
    heading.textContent = "Location Map";

    card.appendChild(heading);

    if (lat == null || lng == null) {
      const note = document.createElement("div");
      note.className = "pm-map-status";
      note.textContent =
        "Map coordinates have not been added for this location.";

      card.appendChild(note);
      return;
    }

    const latitude = Number(lat);
    const longitude = Number(lng);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      const note = document.createElement("div");
      note.className = "pm-map-status";
      note.textContent =
        "The saved map coordinates are invalid. Edit this record to correct them.";

      card.appendChild(note);
      return;
    }

    const mapElement = document.createElement("div");

    mapElement.className = "pm-mini-map";
    mapElement.id = "pmMiniMap" + (++mapCounter);
    mapElement.setAttribute("role", "img");
    mapElement.setAttribute(
      "aria-label",
      "Map showing the location of " + label
    );

    card.appendChild(mapElement);

    const coordinates = document.createElement("span");
    coordinates.className = "pm-coordinate-note";
    coordinates.textContent =
      latitude.toFixed(6) + ", " + longitude.toFixed(6);

    card.appendChild(coordinates);

    initialiseMiniMap(
      mapElement,
      latitude,
      longitude,
      label,
      instances
    );
  }

  async function initialiseMiniMap(
    mapElement,
    latitude,
    longitude,
    label,
    instances
  ) {
    try {
      const L = await loadLeaflet();

      if (!mapElement.isConnected) return;

      const map = L.map(mapElement, {
        scrollWheelZoom: false,
        dragging: true,
        zoomControl: true
      }).setView([latitude, longitude], 16);

      L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap contributors"
        }
      ).addTo(map);

      L.marker([latitude, longitude])
        .addTo(map)
        .bindPopup(label);

      instances.push(map);

      requestAnimationFrame(() => {
        if (mapElement.isConnected) {
          map.invalidateSize();
        }
      });

    } catch (error) {
      console.error("EstatePro map error:", error);

      if (mapElement.isConnected) {
        mapElement.textContent =
          "Map could not be loaded. Check your internet connection.";
        mapElement.style.padding = "15px";
        mapElement.style.boxSizing = "border-box";
        mapElement.style.color = "#718096";
        mapElement.style.fontSize = "12px";
      }
    }
  }

  /* ---------- ACCESS CHECK ---------- */

  async function checkAccess() {
    const { data, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    user = data.session?.user || null;

    if (!user) return;

    const { data: rows, error } = await supabase
      .from("organization_memberships")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("role", "company_admin")
      .eq("is_active", true);

    if (error) throw error;

    if (!rows?.length) {
      if (workspaceObserver) workspaceObserver.disconnect();
      workspaceObserver = null;
      section.remove();
      return;
    }

    waitForCompanyWorkspace();
  }

  /* ---------- LOAD ESTATES ---------- */

  async function loadEstates() {
    if (!user) return;

    const { data: memberships, error: membershipError } =
      await supabase
        .from("organization_memberships")
        .select("organization_id")
        .eq("user_id", user.id)
        .eq("role", "company_admin")
        .eq("is_active", true);

    if (membershipError) throw membershipError;

    const ids = [
      ...new Set(
        (memberships || []).map(x => x.organization_id)
      )
    ];

    const companySelect =
      document.querySelector("#caCompanySelect");

    const selectedCompany = companySelect?.value;

    companyId = ids.includes(selectedCompany)
      ? selectedCompany
      : ids[0];

    if (!companyId) {
      estates = [];
      properties = [];

      clearMapInstances(propertyMapInstances);
      clearMapInstances(unitMapInstances);

      $("#pmEstate").innerHTML = "";
      $("#pmPropertyList").textContent =
        "No management company is available.";

      $("#pmUnitPanel").hidden = true;
      return;
    }

    const { data, error } = await supabase
      .from("estates")
      .select(`
        id,
        name,
        address_line1,
        address_line2,
        city,
        state,
        country
      `)
      .eq("organization_id", companyId)
      .order("name");

    if (error) throw error;

    estates = data || [];

    const select = $("#pmEstate");
    const previousEstate = select.value;

    select.innerHTML = "";

    estates.forEach(estate => {
      const option = document.createElement("option");
      option.value = estate.id;
      option.textContent = estate.name;
      select.appendChild(option);
    });

    if (previousEstate && estates.some(x => x.id === previousEstate)) {
      select.value = previousEstate;
    }

    if (!estates.length) {
      properties = [];

      clearMapInstances(propertyMapInstances);
      clearMapInstances(unitMapInstances);

      $("#pmPropertyList").textContent =
        "Add an estate first before adding properties.";

      $("#pmUnitPanel").hidden = true;
      return;
    }

    await loadProperties();
  }

  /* ---------- LOAD PROPERTIES ---------- */

  async function loadProperties() {
    const list = $("#pmPropertyList");
    const estateId = $("#pmEstate").value;

    clearMapInstances(propertyMapInstances);

    if (!estateId) {
      list.textContent = "Select an estate first.";
      return;
    }

    list.textContent = "Loading properties...";

    const { data, error } = await supabase
      .from("properties")
      .select(`
        id,
        estate_id,
        property_name,
        property_type,
        description,
        status,
        latitude,
        longitude
      `)
      .eq("estate_id", estateId)
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent =
        "Unable to load properties: " + error.message;
      return;
    }

    properties = data || [];
    list.innerHTML = "";

    if (!properties.length) {
      list.className = "pm-empty";
      list.textContent = "No properties in this estate yet.";
      return;
    }

    list.className = "";

    for (const property of properties) {
      const card = document.createElement("article");
      card.className = "pm-card";

      const title = document.createElement("strong");
      title.textContent = property.property_name;

      const details = document.createElement("span");
      details.className = "pm-muted";
      details.textContent =
        (property.property_type || "property").replace(/_/g, " ") +
        " · " + (property.status || "active");

      const estate = estates.find(
        x => x.id === property.estate_id
      );

      const address = document.createElement("span");
      address.className = "pm-muted";
      address.textContent = estate ? addressOf(estate) : "";

      const edit = document.createElement("button");
      edit.className = "pm-btn alt";
      edit.type = "button";
      edit.textContent = "Edit Property";
      edit.addEventListener("click", () => editProperty(property));

      const units = document.createElement("button");
      units.className = "pm-btn";
      units.type = "button";
      units.textContent = "Manage Units";
      units.addEventListener("click", () => openUnits(property));

      card.append(title, details, address);

      appendMapPreview(
        card,
        property.latitude,
        property.longitude,
        property.property_name,
        propertyMapInstances
      );

      card.append(edit, units);
      list.appendChild(card);
    }
  }

  /* ---------- PROPERTY FORM ---------- */

  function resetPropertyForm() {
    $("#pmPropertyForm").reset();

    editingPropertyId = null;

    $("#pmPropertyTitle").textContent = "Add Property";
    $("#pmSaveProperty").textContent = "Save Property";
    $("#pmCancelProperty").hidden = true;

    clearFeedback("pmPropertyFeedback");
  }

  function editProperty(property) {
    editingPropertyId = property.id;

    $("#pmEstate").value = property.estate_id;
    $("#pmPropertyName").value = property.property_name || "";
    $("#pmPropertyType").value = property.property_type || "residential";
    $("#pmPropertyStatus").value = property.status || "active";
    $("#pmPropertyDescription").value = property.description || "";
    $("#pmPropertyLat").value = property.latitude ?? "";
    $("#pmPropertyLng").value = property.longitude ?? "";

    $("#pmPropertyTitle").textContent = "Edit Property";
    $("#pmSaveProperty").textContent = "Update Property";
    $("#pmCancelProperty").hidden = false;

    clearFeedback("pmPropertyFeedback");

    $("#pmPropertyForm").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  $("#pmPropertyForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#pmSaveProperty");
    button.disabled = true;

    try {
      const lat = numberOrNull($("#pmPropertyLat").value);
      const lng = numberOrNull($("#pmPropertyLng").value);

      validateCoordinates(lat, lng);

      const record = {
        estate_id: $("#pmEstate").value,
        property_name: $("#pmPropertyName").value.trim(),
        property_type: $("#pmPropertyType").value,
        status: $("#pmPropertyStatus").value,
        description: $("#pmPropertyDescription").value.trim() || null,
        latitude: lat,
        longitude: lng
      };

      if (!record.property_name || !record.estate_id) {
        throw new Error("Choose an estate and enter a property name.");
      }

      let result;

      if (editingPropertyId) {
        result = await supabase
          .from("properties")
          .update(record)
          .eq("id", editingPropertyId)
          .select("id")
          .maybeSingle();
      } else {
        result = await supabase
          .from("properties")
          .insert(record)
          .select("id")
          .single();
      }

      if (result.error) throw result.error;

      if (!result.data) {
        throw new Error("No property was saved. Check your permissions.");
      }

      resetPropertyForm();

      feedback(
        "pmPropertyFeedback",
        "Property saved successfully.",
        "ok"
      );

      await loadProperties();

    } catch (error) {
      feedback(
        "pmPropertyFeedback",
        error.message || "Could not save property.",
        "bad"
      );

    } finally {
      button.disabled = false;
      button.textContent = editingPropertyId
        ? "Update Property"
        : "Save Property";
    }
  });

  $("#pmCancelProperty").addEventListener("click", resetPropertyForm);

  $("#pmEstate").addEventListener("change", async () => {
    resetPropertyForm();
    $("#pmUnitPanel").hidden = true;
    activePropertyId = null;

    clearMapInstances(unitMapInstances);

    await loadProperties();
  });

  /* ---------- UNIT MANAGEMENT ---------- */

  async function openUnits(property) {
    activePropertyId = property.id;
    editingUnitId = null;

    const panel = $("#pmUnitPanel");
    panel.hidden = false;

    $("#pmUnitPropertyName").textContent = property.property_name;

    const estate = estates.find(x => x.id === property.estate_id);

    $("#pmInheritedAddress").textContent =
      "Estate address: " +
      (estate ? addressOf(estate) : "Estate address unavailable");

    resetUnitForm();

    await loadUnits();

    panel.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  /* ---------- LOAD UNITS ---------- */

  async function loadUnits() {
    if (!activePropertyId) return;

    const list = $("#pmUnitList");

    clearMapInstances(unitMapInstances);

    list.textContent = "Loading units...";

    const { data, error } = await supabase
      .from("property_units")
      .select(`
        id,
        property_id,
        unit_code,
        unit_type,
        floor_label,
        bedrooms,
        bathrooms,
        size_sqm,
        monthly_rent,
        currency_code,
        status,
        latitude,
        longitude
      `)
      .eq("property_id", activePropertyId)
      .order("unit_code");

    if (error) {
      list.textContent = "Unable to load units: " + error.message;
      return;
    }

    list.innerHTML = "";

    if (!data?.length) {
      list.className = "pm-empty";
      list.textContent = "No units have been added to this property yet.";
      return;
    }

    list.className = "";

    data.forEach(unit => {
      const card = document.createElement("article");
      card.className = "pm-card";

      const title = document.createElement("strong");
      title.textContent = unit.unit_code;

      const info = document.createElement("span");
      info.className = "pm-muted";
      info.textContent = [
        unit.unit_type,
        unit.floor_label,
        unit.bedrooms != null ? unit.bedrooms + " bedrooms" : null,
        unit.bathrooms != null ? unit.bathrooms + " bathrooms" : null,
        unit.size_sqm != null ? unit.size_sqm + " sqm" : null
      ].filter(Boolean).join(" · ");

      const rent = document.createElement("span");
      rent.className = "pm-muted";
      rent.textContent = unit.monthly_rent != null
        ? "Monthly rent: ₦" +
          Number(unit.monthly_rent).toLocaleString("en-NG")
        : "Rent not specified";

      const property = properties.find(x => x.id === unit.property_id);
      const estate = estates.find(x => x.id === property?.estate_id);

      const address = document.createElement("span");
      address.className = "pm-muted";
      address.textContent = "Address: " + [
        unit.unit_code,
        estate ? addressOf(estate) : ""
      ].filter(Boolean).join(", ");

      const status = document.createElement("span");
      status.className = "pm-tag";
      status.textContent = unit.status || "vacant";

      const edit = document.createElement("button");
      edit.className = "pm-btn alt";
      edit.type = "button";
      edit.textContent = "Edit Unit";
      edit.addEventListener("click", () => editUnit(unit));

      card.append(title, info, rent, address);

      appendMapPreview(
        card,
        unit.latitude,
        unit.longitude,
        unit.unit_code,
        unitMapInstances
      );

      card.append(status, edit);
      list.appendChild(card);
    });
  }

  /* ---------- UNIT FORM ---------- */

  function resetUnitForm() {
    $("#pmUnitForm").reset();

    editingUnitId = null;

    $("#pmUnitTitle").textContent = "Add Unit";
    $("#pmSaveUnit").textContent = "Save Unit";
    $("#pmCancelUnit").hidden = true;

    clearFeedback("pmUnitFeedback");
  }

  function editUnit(unit) {
    editingUnitId = unit.id;

    $("#pmUnitCode").value = unit.unit_code || "";
    $("#pmUnitType").value = unit.unit_type || "";
    $("#pmFloor").value = unit.floor_label || "";
    $("#pmBedrooms").value = unit.bedrooms ?? "";
    $("#pmBathrooms").value = unit.bathrooms ?? "";
    $("#pmSize").value = unit.size_sqm ?? "";
    $("#pmRent").value = unit.monthly_rent ?? "";
    $("#pmUnitStatus").value = unit.status || "vacant";

    $("#pmUnitLat").value = unit.latitude ?? "";
    $("#pmUnitLng").value = unit.longitude ?? "";

    $("#pmUnitTitle").textContent = "Edit Unit";
    $("#pmSaveUnit").textContent = "Update Unit";
    $("#pmCancelUnit").hidden = false;

    clearFeedback("pmUnitFeedback");

    $("#pmUnitForm").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  $("#pmUnitForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#pmSaveUnit");
    button.disabled = true;

    try {
      if (!activePropertyId) {
        throw new Error("Select a property before adding a unit.");
      }

      const lat = numberOrNull($("#pmUnitLat").value);
      const lng = numberOrNull($("#pmUnitLng").value);

      validateCoordinates(lat, lng);

      const record = {
        property_id: activePropertyId,
        unit_code: $("#pmUnitCode").value.trim(),
        unit_type: $("#pmUnitType").value.trim() || null,
        floor_label: $("#pmFloor").value.trim() || null,
        bedrooms: numberOrNull($("#pmBedrooms").value),
        bathrooms: numberOrNull($("#pmBathrooms").value),
        size_sqm: numberOrNull($("#pmSize").value),
        monthly_rent: numberOrNull($("#pmRent").value),
        currency_code: "NGN",
        status: $("#pmUnitStatus").value,
        latitude: lat,
        longitude: lng
      };

      if (!record.unit_code) {
        throw new Error("Enter a unit code or number.");
      }

      for (const field of [
        "bedrooms",
        "bathrooms",
        "size_sqm",
        "monthly_rent"
      ]) {
        if (record[field] !== null && record[field] < 0) {
          throw new Error(
            "Bedrooms, bathrooms, size and rent cannot be negative."
          );
        }
      }

      let result;

      if (editingUnitId) {
        result = await supabase
          .from("property_units")
          .update(record)
          .eq("id", editingUnitId)
          .select("id")
          .maybeSingle();
      } else {
        result = await supabase
          .from("property_units")
          .insert(record)
          .select("id")
          .single();
      }

      if (result.error) throw result.error;

      if (!result.data) {
        throw new Error("No unit was saved. Check your permissions.");
      }

      resetUnitForm();

      feedback("pmUnitFeedback", "Unit saved successfully.", "ok");

      await loadUnits();

    } catch (error) {
      feedback(
        "pmUnitFeedback",
        error.message || "Could not save unit.",
        "bad"
      );

    } finally {
      button.disabled = false;
      button.textContent = editingUnitId
        ? "Update Unit"
        : "Save Unit";
    }
  });

  $("#pmCancelUnit").addEventListener("click", resetUnitForm);

  /* ---------- COMPANY SWITCHER ---------- */

  document.addEventListener("change", async event => {
    if (!event.target.matches("#caCompanySelect")) return;

    $("#pmUnitPanel").hidden = true;

    activePropertyId = null;

    clearMapInstances(propertyMapInstances);
    clearMapInstances(unitMapInstances);

    resetPropertyForm();
    resetUnitForm();

    try {
      await loadEstates();
    } catch (error) {
      $("#pmPropertyList").textContent =
        error.message || "Unable to load company estates.";
    }
  });

  /* ---------- AUTHENTICATION ---------- */

  async function initialise() {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      user = data.session?.user || null;

      if (user) {
        await checkAccess();
      }

      supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT") {
          user = null;
          companyId = null;
          estates = [];
          properties = [];
          activePropertyId = null;

          clearMapInstances(propertyMapInstances);
          clearMapInstances(unitMapInstances);

          if (workspaceObserver) {
            workspaceObserver.disconnect();
            workspaceObserver = null;
          }

          section.remove();
          return;
        }

        if (session?.user) {
          user = session.user;

          checkAccess().catch(error => {
            console.error(
              "Property Management access error:",
              error
            );
          });
        }
      });

    } catch (error) {
      console.error(
        "Property Management initialisation failed:",
        error
      );
    }
  }

  initialise();

})();
