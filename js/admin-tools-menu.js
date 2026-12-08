
/* =====================================================
   ESTATEPRO — ADMIN TOOLS MENU
   Compact dropdown for Company Admin utilities
   ===================================================== */

(() => {
  "use strict";

  const menu = document.getElementById("epToolsMenu");
  const toggle = document.getElementById("epToolsToggle");
  const items = document.getElementById("epToolsItems");

  if (!menu || !toggle || !items || toggle.dataset.bound) {
    return;
  }

  toggle.dataset.bound = "true";

  function closeMenu() {
    items.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", event => {
    event.stopPropagation();

    const opening = items.hidden;

    items.hidden = !opening;
    toggle.setAttribute("aria-expanded", String(opening));
  });

  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  function refreshMenu() {
    const hasItems = items.children.length > 0;

    menu.classList.toggle("has-items", hasItems);

    if (!hasItems) {
      closeMenu();
    }
  }

  const observer = new MutationObserver(refreshMenu);

  observer.observe(items, {
    childList: true
  });

  refreshMenu();
})();
