
/* =====================================================
   ESTATEPRO — SAFE EMAIL NOTIFICATION PREVIEW
   Uses the current signed-in Supabase session.
   This preview does not send emails or write log records.
   ===================================================== */
(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) return;

  const style = document.createElement("style");
  style.textContent = `
    #epEmailPreviewBtn {
      border:1px solid #d9c89f;background:#fffaf0;color:#76591f;
      border-radius:9px;padding:10px 13px;font:700 12px 'DM Sans',sans-serif;
      cursor:pointer;margin-left:10px
    }
    #epEmailPreviewPanel {
      position:fixed;inset:0;z-index:99999;background:rgba(7,17,33,.62);
      display:none;align-items:center;justify-content:center;padding:16px;
      font-family:'DM Sans',sans-serif
    }
    #epEmailPreviewPanel.open {display:flex}
    #epEmailPreviewCard {
      width:min(720px,100%);max-height:85vh;overflow:auto;background:#fff;
      border-radius:16px;padding:22px;box-shadow:0 20px 70px #0004;color:#172942
    }
    #epEmailPreviewCard h2 {margin:0 0 7px;font:800 21px Manrope,sans-serif}
    #epEmailPreviewCard p {color:#68778c;font-size:13px;line-height:1.5}
    #epEmailPreviewClose {float:right;border:0;background:#f0f2f5;border-radius:8px;padding:7px 11px;font-size:18px}
    #epEmailPreviewRun {border:0;border-radius:8px;background:#142541;color:white;padding:12px 16px;font-weight:700}
    #epEmailPreviewRun:disabled {opacity:.55}
    #epEmailPreviewOutput {white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f7fa;border-radius:10px;padding:14px;font:12px/1.6 monospace;max-height:45vh;overflow:auto;color:#24364f}
    @media(max-width:520px) {
      #epEmailPreviewBtn {padding:8px;font-size:11px;margin-left:4px}
      #epEmailPreviewCard {padding:17px}
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "epEmailPreviewPanel";
  panel.innerHTML = `
    <section id="epEmailPreviewCard" role="dialog" aria-modal="true" aria-labelledby="epEmailPreviewTitle">
      <button id="epEmailPreviewClose" type="button" aria-label="Close">×</button>
      <h2 id="epEmailPreviewTitle">Email notification preview</h2>
      <p>This checks which reminders would qualify using your signed-in administrator account. It does not send emails or change records.</p>
      <button id="epEmailPreviewRun" type="button">Run safe preview</button>
      <p id="epEmailPreviewStatus">Ready. No emails will be sent.</p>
      <pre id="epEmailPreviewOutput">Your preview results will appear here.</pre>
    </section>
  `;
  document.body.appendChild(panel);

  const close = () => panel.classList.remove("open");
  panel.addEventListener("click", e => { if (e.target === panel) close(); });
  panel.querySelector("#epEmailPreviewClose").addEventListener("click", close);

  function addButton() {
    const actions = document.querySelector("#epToolsItems");
    if (!actions || document.getElementById("epEmailPreviewBtn")) return;

    const btn = document.createElement("button");
    btn.id = "epEmailPreviewBtn";
    btn.type = "button";
    btn.textContent = "Email preview";
    btn.addEventListener("click", () => {
      panel.classList.add("open");
      panel.querySelector("#epEmailPreviewOutput").textContent = "Ready to check.";
    });
    actions.appendChild(btn);
  }

  function refreshButton(session) {
    if (session?.user) addButton();
    else document.getElementById("epEmailPreviewBtn")?.remove();
  }

  db.auth.getSession().then(({data}) => refreshButton(data?.session));
  db.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => refreshButton(session), 0);
  });

  panel.querySelector("#epEmailPreviewRun").addEventListener("click", async () => {
    const runButton = panel.querySelector("#epEmailPreviewRun");
    const status = panel.querySelector("#epEmailPreviewStatus");
    const output = panel.querySelector("#epEmailPreviewOutput");
    runButton.disabled = true;
    runButton.textContent = "Checking...";
    status.textContent = "Checking eligible active tenancies and unpaid rent charges...";
    output.textContent = "";

    try {
      const { data, error } = await db.functions.invoke("estatepro-email-preview", {
        method: "POST",
        body: {}
      });
      if (error) {
        let detail = error.message || "The preview request failed.";
        if (error.context && typeof error.context.json === "function") {
          try {
            const body = await error.context.json();
            detail = body.error || detail;
          } catch (_) {}
        }
        throw new Error(detail);
      }
      if (!data?.success) throw new Error(data?.error || "Preview did not complete.");

      const lines = [
        "SAFE PREVIEW COMPLETE — NO EMAILS SENT",
        "Date used (Lagos): " + data.date_used,
        "Authorised as: " + data.authorised_as,
        "Active tenancies checked: " + data.active_tenancies_checked,
        "Eligible rent charges checked: " + data.eligible_rent_charges_checked,
        "Recent confirmed payments checked: " + data.recent_confirmed_payments_checked,
        "",
        "NOTIFICATIONS THAT WOULD QUALIFY:"
      ];

      if (!data.events?.length) lines.push("None at this time.");
      else data.events.forEach((event, index) => {
        lines.push(
          (index + 1) + ". " + event.type,
          "   Tenant: " + (event.tenant || "Not available"),
          "   Due/payment date: " + (event.due_date || event.payment_date || "—"),
          "   Amount: " + (event.currency_code || "") + " " +
            (event.outstanding_amount ?? event.amount ?? "—"),
          "   Status: preview only; not sent",
          ""
        );
      });

      lines.push("", data.note || "No emails were sent.");
      output.textContent = lines.join("\n");
      status.textContent = "Preview finished successfully.";
    } catch (error) {
      status.textContent = "Preview could not run.";
      output.textContent = error.message || "Unknown error.";
    } finally {
      runButton.disabled = false;
      runButton.textContent = "Run safe preview";
    }
  });
})();
