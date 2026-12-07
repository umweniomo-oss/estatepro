
/* =====================================================
   ESTATEPRO — AUTHENTICATION + EXISTING DASHBOARD
   COMPANY WORKSPACE + TENANT PORTAL CONNECTED
   ===================================================== */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const supabaseClient = window.supabaseClient;

const appShell = $(".app-shell");
const mobileNav = $(".mobile-nav");
const modal = $("#modalBackdrop");
const form = $("#estateForm");
const toast = $("#toast");

let currentUser = null;
let authMode = "login";
let roleLoadSequence = 0;

/* ---------- AUTHENTICATION INTERFACE ---------- */

const authStyles = document.createElement("style");

authStyles.textContent = `
[hidden] { display: none !important; }

#authScreen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    linear-gradient(135deg,rgba(9,20,40,.96),rgba(16,36,65,.88)),
    url('https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1800&q=85') center/cover;
  font-family: 'DM Sans',sans-serif;
}

.auth-card {
  width: 100%;
  max-width: 440px;
  padding: 36px;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 25px 80px rgba(0,0,0,.3);
}

.auth-brand {
  display:flex;
  align-items:center;
  gap:12px;
  margin-bottom:32px;
  color:#142541;
  font-family:'Manrope',sans-serif;
  font-weight:800;
  letter-spacing:1px;
  font-size:21px;
}

.auth-brand-mark {
  width:42px;
  height:42px;
  display:grid;
  place-items:center;
  background:#142541;
  color:#d8b76a;
  border-radius:11px;
  font-size:25px;
}

.auth-gold { color:#b58c3b; }

.auth-card h1 {
  margin:0 0 8px;
  color:#142541;
  font-family:'Manrope',sans-serif;
  font-size:27px;
}

.auth-subtitle {
  margin:0 0 25px;
  color:#718096;
  font-size:14px;
  line-height:1.6;
}

.auth-field { margin-bottom:17px; }

.auth-field label {
  display:block;
  margin-bottom:7px;
  color:#253650;
  font-size:13px;
  font-weight:700;
}

.auth-field input {
  box-sizing:border-box;
  width:100%;
  padding:14px;
  border:1px solid #dce2eb;
  border-radius:9px;
  outline:none;
  font:inherit;
  font-size:14px;
  background:#fbfcfe;
  color:#172942;
}

.auth-field input:focus {
  border-color:#b58c3b;
  box-shadow:0 0 0 3px rgba(181,140,59,.12);
}

.auth-submit {
  width:100%;
  padding:15px;
  margin-top:5px;
  border:0;
  border-radius:9px;
  background:#142541;
  color:white;
  font-size:14px;
  font-weight:700;
  cursor:pointer;
}

.auth-submit:disabled { opacity:.6; }

.auth-switch {
  margin-top:22px;
  text-align:center;
  color:#718096;
  font-size:13px;
}

.auth-switch button {
  border:0;
  background:none;
  color:#a47b2e;
  font-weight:700;
  cursor:pointer;
}

.auth-message {
  display:none;
  margin:0 0 17px;
  padding:12px;
  border-radius:8px;
  background:#f1f5f9;
  color:#263b59;
  font-size:13px;
  line-height:1.5;
}

.auth-message.show { display:block; }

.auth-message.error {
  background:#fff0f0;
  color:#a52c2c;
}

.auth-footer {
  margin-top:28px;
  text-align:center;
  color:#9aa4b2;
  font-size:11px;
}

.logout-btn {
  padding:9px 13px;
  border:1px solid #dce2eb;
  border-radius:8px;
  background:white;
  color:#263b59;
  font-size:12px;
  font-weight:700;
  cursor:pointer;
  margin-left:12px;
}

.role-badge {
  display: inline-block;
  padding: 8px 12px;
  margin-left: 10px;
  border-radius: 20px;
  background: #fff6df;
  color: #8a6825;
  border: 1px solid #e8d39c;
  font-size: 11px;
  font-weight: 800;
}

@media(max-width:480px) {
  .auth-card { padding:27px 21px; }
  .auth-card h1 { font-size:24px; }
}
`;

document.head.appendChild(authStyles);

const authScreen = document.createElement("section");
authScreen.id = "authScreen";

authScreen.innerHTML = `
  <div class="auth-card">
    <div class="auth-brand">
      <span class="auth-brand-mark">E</span>
      <span>ESTATE<span class="auth-gold">PRO</span></span>
    </div>

    <h1 id="authHeading">Welcome back</h1>
    <p class="auth-subtitle" id="authSubtitle">
      Sign in to access your property management workspace.
    </p>

    <div class="auth-message" id="authMessage" role="status"></div>

    <form id="authForm">
      <div class="auth-field" id="nameField" hidden>
        <label for="authName">Full name</label>
        <input id="authName" type="text" autocomplete="name"
          placeholder="Enter your full name">
      </div>

      <div class="auth-field">
        <label for="authEmail">Email address</label>
        <input id="authEmail" type="email" required
          autocomplete="email" placeholder="you@example.com">
      </div>

      <div class="auth-field">
        <label for="authPassword">Password</label>
        <input id="authPassword" type="password" required
          minlength="6" autocomplete="current-password"
          placeholder="Enter your password">
      </div>

      <button class="auth-submit" id="authSubmit" type="submit">
        Sign in
      </button>
    </form>

    <div class="auth-switch">
      <span id="authSwitchText">Don't have an account?</span>
      <button type="button" id="authSwitchButton">Create account</button>
    </div>

    <div class="auth-footer">
      SECURE PROPERTY MANAGEMENT · ESTATEPRO
    </div>
  </div>
`;

document.body.prepend(authScreen);

/* ---------- HIDE DASHBOARD UNTIL LOGIN ---------- */

if (appShell) appShell.hidden = true;
if (mobileNav) mobileNav.hidden = true;

function showAuthMessage(message, isError = false) {
  const box = $("#authMessage");
  box.textContent = message;
  box.className = "auth-message show" + (isError ? " error" : "");
}

function clearAuthMessage() {
  const box = $("#authMessage");
  box.textContent = "";
  box.className = "auth-message";
}

function setAuthMode(mode) {
  authMode = mode;
  clearAuthMessage();

  const registering = mode === "register";

  $("#authHeading").textContent = registering
    ? "Create your account"
    : "Welcome back";

  $("#authSubtitle").textContent = registering
    ? "Register to access the EstatePro workspace."
    : "Sign in to access your property management workspace.";

  $("#nameField").hidden = !registering;
  $("#authName").required = registering;

  $("#authPassword").autocomplete = registering
    ? "new-password"
    : "current-password";

  $("#authSubmit").textContent = registering
    ? "Create account"
    : "Sign in";

  $("#authSwitchText").textContent = registering
    ? "Already have an account?"
    : "Don't have an account?";

  $("#authSwitchButton").textContent = registering
    ? "Sign in"
    : "Create account";
}

$("#authSwitchButton").addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "register" : "login");
});

/* ---------- USER DISPLAY ---------- */

function updateUserDisplay() {
  if (!currentUser) return;

  const email = currentUser.email || "Signed-in user";

  const displayName =
    currentUser.user_metadata?.full_name ||
    email.split("@")[0];

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join("");

  $$(".user-mini strong, .top-user strong").forEach(el => {
    el.textContent = displayName;
  });

  $$(".user-mini small, .top-user small").forEach(el => {
    el.textContent = email;
  });

  $$(".avatar").forEach(el => {
    el.textContent = initials || "EP";
  });
}

/* ---------- SHOW DASHBOARD ---------- */

function showDashboard(session) {
  if (!session?.user) return;

  currentUser = session.user;

  authScreen.hidden = true;

  // Keep the workspace hidden until the user's role is checked.
  if (appShell) appShell.hidden = true;
  if (mobileNav) mobileNav.hidden = true;

  updateUserDisplay();

  if (!$("#logoutBtn")) {
    const logout = document.createElement("button");
    logout.id = "logoutBtn";
    logout.className = "logout-btn";
    logout.textContent = "Sign out";
    logout.addEventListener("click", signOut);

    const actions = $(".top-actions");
    if (actions) actions.append(logout);
  }

  loadUserRole();
}

/* ---------- USER ROLE IDENTIFICATION ---------- */

async function loadUserRole() {
  if (!currentUser || !supabaseClient) return;

  const userBeingChecked = currentUser.id;
  const requestNumber = ++roleLoadSequence;

  const topActions = $(".top-actions");

  let badge = $("#userRoleBadge");

  if (topActions && !badge) {
    badge = document.createElement("span");
    badge.id = "userRoleBadge";
    badge.className = "role-badge";
    topActions.prepend(badge);
  }

  if (badge) badge.textContent = "Checking role...";

  try {
    const { data: platformData, error: platformError } =
      await supabaseClient
        .from("platform_roles")
        .select("role")
        .eq("user_id", userBeingChecked)
        .maybeSingle();

    if (
      requestNumber !== roleLoadSequence ||
      currentUser?.id !== userBeingChecked
    ) return;

    if (platformError) throw platformError;

    if (platformData?.role === "super_admin") {
      window.estateProDestroyTenantPortal?.();

      if (badge) badge.textContent = "PLATFORM SUPER ADMIN";

      if (appShell) appShell.hidden = false;
      if (mobileNav) mobileNav.hidden = false;

      return;
    }

    const { data: membership, error: membershipError } =
      await supabaseClient
        .from("organization_memberships")
        .select("role")
        .eq("user_id", userBeingChecked)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();

    if (
      requestNumber !== roleLoadSequence ||
      currentUser?.id !== userBeingChecked
    ) return;

    if (membershipError) throw membershipError;

    const role = membership?.role;

    const roleLabels = {
      company_admin: "COMPANY ADMIN",
      estate_admin: "ESTATE ADMIN",
      finance_officer: "FINANCE OFFICER",
      staff: "STAFF",
      landlord: "LANDLORD",
      tenant: "TENANT"
    };

    if (badge) {
      badge.textContent = roleLabels[role] || "STANDARD ACCOUNT";
    }

    // TENANT: Open the dedicated Tenant Portal.
    if (role === "tenant") {
      if (appShell) appShell.hidden = true;
      if (mobileNav) mobileNav.hidden = true;

      if (typeof window.estateProInitTenantPortal !== "function") {
        console.error("Tenant Portal script is not available.");

        showAuthMessage(
          "The Tenant Portal could not load. Please refresh the page or contact your administrator.",
          true
        );

        return;
      }

      await window.estateProInitTenantPortal(currentUser);

      return;
    }

    // Other roles retain the existing company dashboard.
    window.estateProDestroyTenantPortal?.();

    if (appShell) appShell.hidden = false;
    if (mobileNav) mobileNav.hidden = false;

  } catch (error) {
    console.error("User role identification failed:", error);

    if (badge) badge.textContent = "Role unavailable";

    showToast(
      "Unable to verify your account role. Please refresh and try again."
    );
  }
}

/* ---------- LOGIN SCREEN ---------- */

function showLogin() {
  roleLoadSequence++;

  window.estateProDestroyTenantPortal?.();

  currentUser = null;

  authScreen.hidden = false;

  if (appShell) appShell.hidden = true;
  if (mobileNav) mobileNav.hidden = true;

  const logout = $("#logoutBtn");
  if (logout) logout.remove();

  const badge = $("#userRoleBadge");
  if (badge) badge.remove();

  setAuthMode("login");
}

/* ---------- SIGN OUT ---------- */

async function signOut() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast(error.message);
    return;
  }

  showLogin();
}

/* ---------- REGISTER AND SIGN IN ---------- */

$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!supabaseClient) {
    showAuthMessage(
      "Supabase could not initialise. Please check your connection file.",
      true
    );
    return;
  }

  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const fullName = $("#authName").value.trim();

  const submitButton = $("#authSubmit");

  submitButton.disabled = true;
  submitButton.textContent = "Please wait...";

  clearAuthMessage();

  try {
    if (authMode === "register") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        showDashboard(data.session);
      } else {
        setAuthMode("login");

        showAuthMessage(
          "Your account has been created. Please check your email and confirm your address before signing in."
        );
      }
    } else {
      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      showDashboard(data.session);
    }
  } catch (error) {
    showAuthMessage(
      error.message || "Authentication failed. Please try again.",
      true
    );
  } finally {
    submitButton.disabled = false;

    submitButton.textContent =
      authMode === "register" ? "Create account" : "Sign in";
  }
});

/* ---------- CHECK EXISTING SESSION ---------- */

async function initialiseAuthentication() {
  if (!supabaseClient) {
    showAuthMessage(
      "Supabase connection is unavailable. Check js/supabase.js.",
      true
    );
    return;
  }

  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    showAuthMessage(error.message, true);
    return;
  }

  if (data.session) {
    showDashboard(data.session);
  } else {
    showLogin();
  }

  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      showLogin();
      return;
    }

    if (session && event === "SIGNED_IN") {
      showDashboard(session);
    }
  });
}

/* ---------- TOAST MESSAGES ---------- */

function showToast(message) {
  if (!toast) {
    console.log(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  window.clearTimeout(showToast.timer);

  showToast.timer = window.setTimeout(
    () => toast.classList.remove("show"),
    2800
  );
}

/* ---------- ESTATE MODAL ---------- */

function openModal() {
  if (!modal) return;

  modal.hidden = false;

  const estateName = $("#estateName");
  if (estateName) estateName.focus();
}

function closeModal() {
  if (!modal) return;

  modal.hidden = true;
  if (form) form.reset();
}

if (form && modal) {
  $("#addEstateBtn")?.addEventListener("click", openModal);
  $("#modalClose")?.addEventListener("click", closeModal);
  $("#cancelModal")?.addEventListener("click", closeModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) closeModal();
  });
}

/* ---------- EXISTING ESTATE DISPLAY ---------- */

function loadEstates() {
  try {
    return JSON.parse(
      localStorage.getItem("estatepro_estates") || "[]"
    );
  } catch {
    return [];
  }
}

function renderEstates() {
  const estates = loadEstates();

  const stat = $("#statEstates");
  if (stat) {
    stat.textContent =
      String(8 + estates.length).padStart(2, "0");
  }

  const list = $("#estateList");
  if (!list) return;

  estates.slice().reverse().forEach((estate) => {
    const card = document.createElement("article");
    card.className = "estate-card";

    const photo = document.createElement("div");
    photo.className = "estate-photo photo-one";

    const tag = document.createElement("span");
    tag.className = "photo-tag";
    tag.textContent = String(estate.type || "Estate").toUpperCase();

    photo.append(tag);

    const info = document.createElement("div");
    info.className = "estate-info";

    const details = document.createElement("div");

    const name = document.createElement("h3");
    name.textContent = estate.name || "Unnamed estate";

    const address = document.createElement("p");
    address.textContent = "📍 " + (estate.address || "");

    details.append(name, address);

    const occupancy = document.createElement("span");
    occupancy.className = "occupancy";
    occupancy.textContent = "New estate";

    info.append(details, occupancy);

    const meta = document.createElement("div");
    meta.className = "estate-meta";
    meta.textContent = "0 units • Not yet configured";

    card.append(photo, info, meta);
    list.prepend(card);
  });
}

renderEstates();

/* ---------- SAVE NEW ESTATE LOCALLY ---------- */

if (form) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const estate = {
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()),

      name: $("#estateName")?.value.trim() || "",
      address: $("#estateAddress")?.value.trim() || "",
      type: $("#estateType")?.value || "Residential",
      createdAt: new Date().toISOString()
    };

    if (!estate.name || !estate.address) return;

    const estates = loadEstates();
    estates.push(estate);

    localStorage.setItem(
      "estatepro_estates",
      JSON.stringify(estates)
    );

    closeModal();

    renderNewEstate(estate);

    const stat = $("#statEstates");
    if (stat) {
      stat.textContent =
        String(8 + estates.length).padStart(2, "0");
    }

    showToast(
      "Estate saved locally. Database integration is the next stage."
    );
  });
}

function renderNewEstate(estate) {
  const list = $("#estateList");
  if (!list) return;

  const card = document.createElement("article");
  card.className = "estate-card";
  card.dataset.new = "true";

  const photo = document.createElement("div");
  photo.className = "estate-photo photo-three";

  const tag = document.createElement("span");
  tag.className = "photo-tag";
  tag.textContent = String(estate.type || "Estate").toUpperCase();

  photo.append(tag);

  const info = document.createElement("div");
  info.className = "estate-info";

  const details = document.createElement("div");

  const name = document.createElement("h3");
  name.textContent = estate.name;

  const address = document.createElement("p");
  address.textContent = "📍 " + estate.address;

  details.append(name, address);

  const occupancy = document.createElement("span");
  occupancy.className = "occupancy";
  occupancy.textContent = "New estate";

  info.append(details, occupancy);

  const meta = document.createElement("div");
  meta.className = "estate-meta";
  meta.textContent = "0 units • Not yet configured";

  card.append(photo, info, meta);

  list.prepend(card);
}

/* ---------- DASHBOARD NAVIGATION ---------- */

const pageTitles = {
  overview: "Overview",
  estates: "Estates",
  properties: "Properties & Units",
  tenants: "Tenants",
  payments: "Payments",
  maintenance: "Maintenance",
  reports: "Reports"
};

function navigate(page) {
  if (page === "more") {
    $("#sidebar")?.classList.toggle("open");
    return;
  }

  const title = pageTitles[page] || "Overview";

  const breadcrumb = $("#breadcrumbTitle");
  if (breadcrumb) breadcrumb.textContent = title;

  $$(".nav-link, .mobile-nav button").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  $("#sidebar")?.classList.remove("open");

  if (page === "overview") {
    const companyOverlay = $("#companyAdminOverlay");

    if (companyOverlay) {
      companyOverlay.classList.remove("open");
    }

    return;
  }

  if (["estates", "properties", "tenants"].includes(page)) {
    if (
      typeof window.estateProOpenCompanySection === "function"
    ) {
      window.estateProOpenCompanySection(page);
    } else {
      showToast(
        "Company workspace is still loading. Please try again."
      );
    }

    return;
  }

  if (page === "payments" || page === "reports") {
    return;
  }

  if (page === "maintenance") {
    if (typeof window.estateProOpenMaintenance === "function") {
      window.estateProOpenMaintenance();
    } else {
      showToast(
        "Maintenance Management is still loading. Please try again."
      );
    }

    return;
  }
}

/* ---------- NAVIGATION EVENT LISTENERS ---------- */

$$("[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

$$("[data-goto]").forEach((button) => {
  button.addEventListener("click", () => {
    navigate(button.dataset.goto);
  });
});

$("#menuBtn")?.addEventListener("click", () => {
  $("#sidebar")?.classList.toggle("open");
});

$("#notificationBtn")?.addEventListener("click", () => {
  showToast("You're all caught up. No new notifications.");
});

$("#activityMore")?.addEventListener("click", () => {
  showToast("Activity options will be available in the activity log.");
});

$("#helpBtn")?.addEventListener("click", () => {
  showToast("Support contact details will be added before launch.");
});

/* ---------- START ESTATEPRO ---------- */

initialiseAuthentication();
