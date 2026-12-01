const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const modal = $("#modalBackdrop");
const form = $("#estateForm");
const toast = $("#toast");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function openModal() {
  modal.hidden = false;
  $("#estateName").focus();
}
function closeModal() {
  modal.hidden = true;
  form.reset();
}

$("#addEstateBtn").addEventListener("click", openModal);
$("#modalClose").addEventListener("click", closeModal);
$("#cancelModal").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});

function loadEstates() {
  try { return JSON.parse(localStorage.getItem("estatepro_estates") || "[]"); }
  catch { return []; }
}

function renderEstates() {
  const estates = loadEstates();
  $("#statEstates").textContent = String(8 + estates.length).padStart(2, "0");
  const list = $("#estateList");
  estates.slice().reverse().forEach((estate) => {
    const card = document.createElement("article");
    card.className = "estate-card";
    const photo = document.createElement("div");
    photo.className = "estate-photo photo-one";
    const tag = document.createElement("span");
    tag.className = "photo-tag";
    tag.textContent = estate.type.toUpperCase();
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
  });
}
renderEstates();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const estate = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name: $("#estateName").value.trim(),
    address: $("#estateAddress").value.trim(),
    type: $("#estateType").value,
    createdAt: new Date().toISOString()
  };
  if (!estate.name || !estate.address) return;
  const estates = loadEstates();
  estates.push(estate);
  localStorage.setItem("estatepro_estates", JSON.stringify(estates));
  closeModal();
  $("#estateList").querySelectorAll(".estate-card[data-new='true']").forEach((node) => node.remove());
  renderNewEstate(estate);
  $("#statEstates").textContent = String(8 + estates.length).padStart(2, "0");
  showToast("Estate saved on this device. Database connection comes in a later stage.");
});

function renderNewEstate(estate) {
  const card = document.createElement("article");
  card.className = "estate-card";
  card.dataset.new = "true";
  const photo = document.createElement("div");
  photo.className = "estate-photo photo-three";
  const tag = document.createElement("span");
  tag.className = "photo-tag";
  tag.textContent = estate.type.toUpperCase();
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
  $("#estateList").prepend(card);
}

const pageTitles = {
  overview: "Overview", estates: "Estates", properties: "Properties & Units",
  tenants: "Tenants", payments: "Payments", maintenance: "Maintenance", reports: "Reports"
};
function navigate(page) {
  if (page === "more") {
    $("#sidebar").classList.toggle("open");
    return;
  }
  const title = pageTitles[page] || "Overview";
  $("#breadcrumbTitle").textContent = title;
  $$(".nav-link, .mobile-nav button").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === page);
  });
  $("#sidebar").classList.remove("open");
  if (page !== "overview") {
    showToast(`${title} workspace is scheduled for the next build stage.`);
  }
}
$$("[data-page]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.page)));
$$("[data-goto]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.goto)));
$("#menuBtn").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
$("#notificationBtn").addEventListener("click", () => showToast("You're all caught up. No new notifications."));
$("#activityMore").addEventListener("click", () => showToast("Activity options will be available in the activity log."));
$("#helpBtn").addEventListener("click", () => showToast("Support contact details will be added before launch."));
