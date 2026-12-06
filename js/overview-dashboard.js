
/* =====================================================
   ESTATEPRO — LIVE OVERVIEW DASHBOARD
   Real Supabase data with organisation filtering
   ===================================================== */

(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) return;

  const $ = (selector) => document.querySelector(selector);

  let organisations = [];
  let selectedOrganisationId = "all";
  let isSuperAdmin = false;
  let loading = false;

  const money = (amount) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0
    }).format(Number(amount || 0));

  const number = (value) =>
    new Intl.NumberFormat("en-NG").format(Number(value || 0));

  const dateText = (value) => {
    if (!value) return "Date unavailable";

    return new Date(value).toLocaleString("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  };

  const safeText = (element, value) => {
    if (element) element.textContent = value;
  };

  function setStat(index, value, subtitle) {
    const cards = document.querySelectorAll(".stats-grid .stat-card");
    const card = cards[index];

    if (!card) return;

    const strong = card.querySelector("strong");
    const small = card.querySelector("small");
    const sparkline = card.querySelector(".sparkline");

    safeText(strong, value);
    safeText(small, subtitle);

    if (sparkline) sparkline.textContent = "";
  }

  function installFilter() {
    const heading = document.querySelector(".section-heading");
    if (!heading || $("#overviewCompanyFilter")) return;

    const wrapper = document.createElement("div");
    wrapper.style.cssText =
      "display:flex;align-items:center;gap:8px;flex-wrap:wrap;";

    const label = document.createElement("label");
    label.textContent = "Company";
    label.style.cssText =
      "font-size:12px;color:#718096;font-weight:700;";

    const select = document.createElement("select");
    select.id = "overviewCompanyFilter";
    select.style.cssText = `
      min-width:150px;
      max-width:220px;
      padding:10px 12px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:#fff;
      color:#172942;
      font:inherit;
      font-size:12px;
    `;

    select.addEventListener("change", async () => {
      selectedOrganisationId = select.value;
      await loadOverview();
    });

    wrapper.append(label, select);
    heading.appendChild(wrapper);
  }

  function updateFilter() {
    const select = $("#overviewCompanyFilter");
    if (!select) return;

    select.innerHTML = "";

    const all = document.createElement("option");
    all.value = "all";
    all.textContent = "All companies";
    select.appendChild(all);

    organisations.forEach(org => {
      const option = document.createElement("option");
      option.value = org.id;
      option.textContent = org.name;
      select.appendChild(option);
    });

    const canFilter =
      isSuperAdmin || organisations.length > 1;

    select.parentElement.style.display =
      canFilter ? "flex" : "none";

    if (
      selectedOrganisationId !== "all" &&
      !organisations.some(o => o.id === selectedOrganisationId)
    ) {
      selectedOrganisationId = "all";
    }

    select.value = selectedOrganisationId;
  }

  async function getAccess() {
    const { data: sessionData, error: sessionError } =
      await db.auth.getSession();

    if (sessionError) throw sessionError;

    const user = sessionData.session?.user;
    if (!user) return [];

    const { data: platformRole, error: roleError } =
      await db
        .from("platform_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

    if (roleError) throw roleError;

    isSuperAdmin = platformRole?.role === "super_admin";

    if (isSuperAdmin) {
      const { data, error } = await db
        .from("organizations")
        .select("id,name")
        .order("name");

      if (error) throw error;

      organisations = data || [];
      return organisations.map(o => o.id);
    }

    const { data: memberships, error: membershipError } =
      await db
        .from("organization_memberships")
        .select("organization_id")
        .eq("user_id", user.id)
        .eq("is_active", true);

    if (membershipError) throw membershipError;

    const ids = [
      ...new Set((memberships || []).map(m => m.organization_id))
    ];

    if (!ids.length) {
      organisations = [];
      return [];
    }

    const { data, error } = await db
      .from("organizations")
      .select("id,name")
      .in("id", ids)
      .order("name");

    if (error) throw error;

    organisations = data || [];
    return ids;
  }

  async function loadOverview() {
    if (loading) return;
    loading = true;

    try {
      const accessibleIds = await getAccess();

      installFilter();
      updateFilter();

      if (!accessibleIds.length) {
        showEmptyDashboard(
          "No company access is linked to this account yet."
        );
        return;
      }

      const activeIds =
        selectedOrganisationId === "all"
          ? accessibleIds
          : [selectedOrganisationId];

      const [estateResult, tenantResult, tenancyResult, paymentResult] =
        await Promise.all([
          db.from("estates")
            .select("id,organization_id,name,address_line1,address_line2,city,state,country,cover_image_url,status,created_at")
            .in("organization_id", activeIds)
            .order("created_at", { ascending: false }),

          db.from("tenants")
            .select("id,organization_id,full_name,created_at")
            .in("organization_id", activeIds)
            .order("created_at", { ascending: false }),

          db.from("tenancies")
            .select("id,organization_id,tenant_id,unit_id,status")
            .in("organization_id", activeIds),

          db.from("payments")
            .select("id,organization_id,amount,currency_code,payment_date,status,receipt_number,created_at")
            .in("organization_id", activeIds)
            .eq("status", "confirmed")
            .order("created_at", { ascending: false })
        ]);

      if (estateResult.error) throw estateResult.error;
      if (tenantResult.error) throw tenantResult.error;
      if (tenancyResult.error) throw tenancyResult.error;
      if (paymentResult.error) throw paymentResult.error;

      const estates = estateResult.data || [];
      const tenants = tenantResult.data || [];
      const tenancies = tenancyResult.data || [];
      const payments = paymentResult.data || [];

      const estateIds = estates.map(e => e.id);

      let properties = [];

      if (estateIds.length) {
        const result = await db
          .from("properties")
          .select("id,estate_id,property_name,property_type")
          .in("estate_id", estateIds);

        if (result.error) throw result.error;
        properties = result.data || [];
      }

      const propertyIds = properties.map(p => p.id);

      let units = [];

      if (propertyIds.length) {
        const result = await db
          .from("property_units")
          .select("id,property_id,unit_code,status,monthly_rent")
          .in("property_id", propertyIds);

        if (result.error) throw result.error;
        units = result.data || [];
      }

      const activeTenancies = tenancies.filter(
        t => t.status === "active"
      );

      const occupiedUnitIds = new Set(
        activeTenancies.map(t => t.unit_id)
      );

      const occupiedUnits = units.filter(
        u => occupiedUnitIds.has(u.id)
      ).length;

      const currentMonth = new Date();
      const monthStart = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth(),
        1
      );

      const monthPayments = payments.filter(payment => {
        const paymentDate = new Date(payment.payment_date);
        return paymentDate >= monthStart;
      });

      const collected = monthPayments.reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0
      );

      setStat(0, number(estates.length), "Registered estates");
      setStat(1, number(units.length), "Registered property units");

      const occupancy = units.length
        ? ((occupiedUnits / units.length) * 100).toFixed(1)
        : "0.0";

      setStat(
        2,
        number(occupiedUnits),
        `${occupancy}% occupancy rate`
      );

      setStat(
        3,
        money(collected),
        `Confirmed payments this month · ${monthPayments.length} transactions`
      );

      renderEstateCards(estates, properties, units, occupiedUnitIds);
      renderActivities(payments, tenants, units, properties, estates);

    } catch (error) {
      console.error("Overview dashboard error:", error);
      showEmptyDashboard(
        "Unable to load live dashboard information. Please refresh and try again."
      );
    } finally {
      loading = false;
    }
  }

  function renderEstateCards(estates, properties, units, occupiedIds) {
    const list = $("#estateList");
    if (!list) return;

    list.innerHTML = "";

    if (!estates.length) {
      list.textContent = "No estates have been registered yet.";
      return;
    }

    const orgNames = new Map(
      organisations.map(o => [o.id, o.name])
    );

    estates.slice(0, 6).forEach((estate, index) => {
      const estateProperties = properties.filter(
        p => p.estate_id === estate.id
      );

      const propertyIds = estateProperties.map(p => p.id);

      const estateUnits = units.filter(
        u => propertyIds.includes(u.property_id)
      );

      const occupied = estateUnits.filter(
        u => occupiedIds.has(u.id)
      ).length;

      const rate = estateUnits.length
        ? Math.round((occupied / estateUnits.length) * 100)
        : 0;

      const address = [
        estate.address_line1,
        estate.address_line2,
        estate.city,
        estate.state,
        estate.country
      ].filter(Boolean).join(", ");

      const card = document.createElement("article");
      card.className = "estate-card";

      const photo = document.createElement("div");
      photo.className =
        "estate-photo " +
        ["photo-one", "photo-two", "photo-three"][index % 3];

      if (estate.cover_image_url) {
        photo.style.backgroundImage =
          `url("${estate.cover_image_url}")`;
        photo.style.backgroundSize = "cover";
        photo.style.backgroundPosition = "center";
      }

      const tag = document.createElement("span");
      tag.className = "photo-tag";
      tag.textContent = "ESTATE";
      photo.appendChild(tag);

      const info = document.createElement("div");
      info.className = "estate-info";

      const details = document.createElement("div");

      const name = document.createElement("h3");
      name.textContent = estate.name || "Unnamed estate";

      const location = document.createElement("p");
      location.textContent = address
        ? "📍 " + address
        : "Address not provided";

      if (selectedOrganisationId === "all") {
        const company = document.createElement("small");
        company.textContent =
          orgNames.get(estate.organization_id) || "";
        details.append(name, location, company);
      } else {
        details.append(name, location);
      }

      const occupancy = document.createElement("span");
      occupancy.className = "occupancy";
      occupancy.textContent =
        estateUnits.length
          ? `${rate}% occupied`
          : "No units yet";

      info.append(details, occupancy);

      const meta = document.createElement("div");
      meta.className = "estate-meta";
      meta.textContent =
        `${estateUnits.length} units · ${estateProperties.length} properties · ${estate.status || "active"}`;

      card.append(photo, info, meta);
      list.appendChild(card);
    });
  }

  function renderActivities(payments, tenants, units, properties, estates) {
    const list = document.querySelector(".activity-list");
    if (!list) return;

    list.innerHTML = "";

    const activities = [];

    payments.slice(0, 8).forEach(payment => {
      const unit = units.find(u => u.id === payment.unit_id);
      const property = unit
        ? properties.find(p => p.id === unit.property_id)
        : null;

      const estate = property
        ? estates.find(e => e.id === property.estate_id)
        : null;

      activities.push({
        date: payment.created_at || payment.payment_date,
        title: "Payment recorded",
        detail: [
          unit?.unit_code || "Unit not specified",
          estate?.name || property?.property_name || ""
        ].filter(Boolean).join(" · "),
        amount: money(payment.amount),
        icon: "₦",
        color: "green"
      });
    });

    tenants.slice(0, 8).forEach(tenant => {
      activities.push({
        date: tenant.created_at,
        title: "Tenant registered",
        detail: tenant.full_name || "New tenant",
        amount: "",
        icon: "⌂",
        color: "amber"
      });
    });

    activities.sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

    if (!activities.length) {
      list.textContent = "No recent activity has been recorded.";
      return;
    }

    activities.slice(0, 6).forEach(activity => {
      const item = document.createElement("div");
      item.className = "activity-item";

      const icon = document.createElement("span");
      icon.className = `activity-icon ${activity.color}`;
      icon.textContent = activity.icon;

      const details = document.createElement("div");

      const title = document.createElement("strong");
      title.textContent = activity.title;

      const detail = document.createElement("p");
      detail.textContent = activity.detail;

      const date = document.createElement("small");
      date.textContent = dateText(activity.date);

      details.append(title, detail, date);
      item.append(icon, details);

      if (activity.amount) {
        const amount = document.createElement("b");
        amount.className = "activity-amount";
        amount.textContent = activity.amount;
        item.appendChild(amount);
      }

      list.appendChild(item);
    });
  }

  function showEmptyDashboard(message) {
    setStat(0, "—", message);
    setStat(1, "—", "Waiting for data");
    setStat(2, "—", "Waiting for data");
    setStat(3, "—", "Waiting for data");

    const estateList = $("#estateList");
    const activityList = document.querySelector(".activity-list");

    if (estateList) estateList.textContent = message;
    if (activityList) activityList.textContent = message;
  }

  db.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
      window.setTimeout(loadOverview, 300);
    }

    if (event === "SIGNED_OUT") {
      organisations = [];
      selectedOrganisationId = "all";
      showEmptyDashboard("Sign in to view your management portfolio.");
    }
  });

  document.addEventListener(
    "estatepro:company-workspace-open",
    loadOverview
  );

  document.addEventListener("DOMContentLoaded", loadOverview);

  // The main application may already be loaded before this module.
  window.setTimeout(loadOverview, 500);

})();
