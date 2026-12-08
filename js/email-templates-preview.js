
/* =====================================================
   ESTATEPRO — EMAIL TEMPLATE PREVIEW
   PREVIEW ONLY — NO EMAILS SENT
   ===================================================== */

(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) return;

  const style = document.createElement("style");
  style.textContent = `
    #epTemplateBtn {
      background:#eaf1ff;color:#17365f;border:1px solid #cbd9ef;
      padding:10px 13px;border-radius:9px;font-weight:700;
      cursor:pointer;margin-left:8px
    }
    #epTemplatePanel {
      display:none;position:fixed;inset:0;z-index:100000;
      background:#071121aa;padding:15px;align-items:center;
      justify-content:center;font-family:Arial,sans-serif
    }
    #epTemplatePanel.open {display:flex}
    #epTemplateCard {
      background:white;width:min(850px,100%);max-height:90vh;
      overflow:auto;border-radius:15px;padding:20px;color:#172942
    }
    #epTemplateCard h2 {margin-top:0}
    #epTemplateClose {
      float:right;border:0;padding:8px 12px;border-radius:7px
    }
    #epTemplateSelect {
      width:100%;padding:12px;margin:10px 0;border:1px solid #ccd4df;
      border-radius:8px;background:white
    }
    #epTemplateFrame {
      width:100%;height:430px;border:1px solid #dce2e9;
      border-radius:9px;background:#f4f6f8
    }
    #epTemplateStatus {font-size:13px;color:#64748b}
    @media(max-width:520px) {
      #epTemplateCard {padding:14px}
      #epTemplateFrame {height:390px}
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "epTemplatePanel";
  panel.innerHTML = `
    <section id="epTemplateCard">
      <button id="epTemplateClose" type="button">Close</button>
      <h2>Email template previews</h2>
      <p>View the five EstatePro email templates. These are samples only.</p>
      <p id="epTemplateStatus">Loading templates...</p>
      <select id="epTemplateSelect" disabled>
        <option>Loading...</option>
      </select>
      <iframe id="epTemplateFrame"
        title="Email template preview"
        sandbox="">
      </iframe>
      <p><strong>Preview only:</strong> No email will be sent and no records will be changed.</p>
    </section>
  `;
  document.body.appendChild(panel);

  let templates = [];

  const close = () => panel.classList.remove("open");

  panel.querySelector("#epTemplateClose")
    .addEventListener("click", close);

  panel.addEventListener("click", event => {
    if (event.target === panel) close();
  });

  function showTemplate(index) {
    const template = templates[index];
    if (!template) return;

    panel.querySelector("#epTemplateFrame").srcdoc = template.html;
    panel.querySelector("#epTemplateStatus").textContent =
      template.subject + " — Sample preview";
  }

  async function loadTemplates() {
    const status = panel.querySelector("#epTemplateStatus");
    const select = panel.querySelector("#epTemplateSelect");

    status.textContent = "Loading secure template previews...";

    try {
      const { data, error } = await db.functions.invoke(
        "estatepro-email-templates",
        {
          method: "POST",
          body: {}
        }
      );

      if (error) throw error;
      if (!data?.success || !Array.isArray(data.templates)) {
        throw new Error(data?.error || "Templates could not be loaded.");
      }

      templates = data.templates;
      select.innerHTML = "";

      templates.forEach((template, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = template.subject;
        select.appendChild(option);
      });

      select.disabled = false;
      showTemplate(0);
      status.textContent =
        templates.length + " sample templates loaded successfully.";

    } catch (error) {
      status.textContent =
        "Could not load templates: " +
        (error.message || "Unknown error.");
    }
  }

  selectTemplateListener();

  function selectTemplateListener() {
    panel.querySelector("#epTemplateSelect")
      .addEventListener("change", event => {
        showTemplate(Number(event.target.value));
      });
  }

  function addButton() {
    const actions = document.querySelector("#epToolsItems");
    if (!actions || document.getElementById("epTemplateBtn")) return;

    const button = document.createElement("button");
    button.id = "epTemplateBtn";
    button.type = "button";
    button.textContent = "Email templates";

    button.addEventListener("click", () => {
      panel.classList.add("open");
      loadTemplates();
    });

    actions.appendChild(button);
  }

  function refresh(session) {
    if (session?.user) addButton();
    else document.getElementById("epTemplateBtn")?.remove();
  }

  db.auth.getSession().then(({ data }) => {
    refresh(data?.session);
  });

  db.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => refresh(session), 0);
  });

})();
