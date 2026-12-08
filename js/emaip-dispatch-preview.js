
/* =====================================================
   ESTATEPRO — EMAIL DISPATCH DRY-RUN PREVIEW
   READ ONLY — NO EMAILS SENT
   NO DATABASE RECORDS CHANGED
   ===================================================== */

(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) {
    console.error("EstatePro: Supabase client not available.");
    return;
  }

  const style = document.createElement("style");
  style.textContent = `
    #epDispatchBtn {
      background:#e8f4ee;
      color:#17613d;
      border:1px solid #b9ddc9;
      padding:10px 13px;
      border-radius:9px;
      font-weight:700;
      cursor:pointer;
      margin-left:8px;
    }

    #epDispatchPanel {
      display:none;
      position:fixed;
      inset:0;
      z-index:100001;
      background:#071121cc;
      padding:14px;
      align-items:center;
      justify-content:center;
      font-family:Arial,sans-serif;
    }

    #epDispatchPanel.open {
      display:flex;
    }

    #epDispatchCard {
      background:#fff;
      color:#172942;
      width:min(850px,100%);
      max-height:90vh;
      overflow:auto;
      border-radius:15px;
      padding:20px;
    }

    #epDispatchCard h2 {
      margin-top:0;
    }

    #epDispatchClose {
      float:right;
      border:0;
      padding:9px 13px;
      border-radius:7px;
      cursor:pointer;
    }

    #epDispatchRun {
      background:#173f70;
      color:white;
      border:0;
      border-radius:8px;
      padding:12px 17px;
      font-weight:700;
      cursor:pointer;
      width:100%;
      margin:12px 0;
    }

    #epDispatchRun:disabled {
      opacity:.6;
      cursor:wait;
    }

    #epDispatchStatus {
      padding:12px;
      background:#f1f5f9;
      border-radius:8px;
      font-size:13px;
      margin:12px 0;
      white-space:pre-wrap;
    }

    .epDispatchNotice {
      background:#fff7e6;
      border:1px solid #f2d69a;
      padding:12px;
      border-radius:9px;
      margin:12px 0;
      font-size:13px;
      line-height:1.5;
    }

    .epDispatchSection {
      margin-top:18px;
      border:1px solid #e1e7ef;
      border-radius:10px;
      padding:13px;
    }

    .epDispatchRow {
      display:flex;
      justify-content:space-between;
      gap:12px;
      padding:9px 0;
      border-bottom:1px solid #edf0f4;
      font-size:13px;
    }

    .epDispatchRow:last-child {
      border-bottom:0;
    }

    .epDispatchValue {
      font-weight:700;
      text-align:right;
    }

    .epDispatchSuccess {
      color:#16804a;
    }

    @media(max-width:520px) {
      #epDispatchCard {
        padding:14px;
      }
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "epDispatchPanel";

  panel.innerHTML = `
    <section id="epDispatchCard">
      <button id="epDispatchClose" type="button">Close</button>

      <h2>Email notification engine</h2>

      <p>
        Review which rent reminders and payment confirmations
        would qualify for processing.
      </p>

      <div class="epDispatchNotice">
        <strong>DRY-RUN MODE</strong><br>
        This is a read-only test. No emails will be sent.
        No notification logs will be created and no database
        records will be changed.
      </div>

      <button id="epDispatchRun" type="button">
        Run notification check
      </button>

      <div id="epDispatchStatus">
        Ready. Tap the button to inspect eligible notifications.
      </div>

      <div id="epDispatchResults"></div>
    </section>
  `;

  document.body.appendChild(panel);

  const closeButton =
    panel.querySelector("#epDispatchClose");

  const runButton =
    panel.querySelector("#epDispatchRun");

  const status =
    panel.querySelector("#epDispatchStatus");

  const results =
    panel.querySelector("#epDispatchResults");

  closeButton.addEventListener("click", () => {
    panel.classList.remove("open");
  });

  panel.addEventListener("click", event => {
    if (event.target === panel) {
      panel.classList.remove("open");
    }
  });

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function resultRow(label, value) {
    return `
      <div class="epDispatchRow">
        <span>${escapeHTML(label)}</span>
        <span class="epDispatchValue">
          ${escapeHTML(value)}
        </span>
      </div>
    `;
  }

  function renderResults(data) {
    const rent = data.rent_notifications || {};

    const rentLabels = {
      rent_due_7_days: "Rent due in 7 days",
      rent_due_today: "Rent due today",
      rent_overdue_3_days: "Rent overdue by 3 days",
      rent_overdue_7_days: "Rent overdue by 7 days"
    };

    let html = `
      <div class="epDispatchSection">
        <h3>Rent reminder results</h3>
    `;

    Object.entries(rentLabels).forEach(([key, label]) => {
      const item = rent[key] || {};

      html += `
        <div style="margin-bottom:15px">
          <strong>${escapeHTML(label)}</strong>
          ${resultRow("Would qualify", item.would_queue ?? 0)}
          ${resultRow("Missing email", item.missing_email ?? 0)}
          ${resultRow("Already logged", item.already_logged ?? 0)}
        </div>
      `;
    });

    html += `
      </div>

      <div class="epDispatchSection">
        <h3>Payment confirmations</h3>
    `;

    const payment = data.payment_confirmation || {};

    html += resultRow(
      "Would qualify",
      payment.would_queue ?? 0
    );

    html += resultRow(
      "Missing email",
      payment.missing_email ?? 0
    );

    html += resultRow(
      "Already logged",
      payment.already_logged ?? 0
    );

    html += `
      <p style="font-size:12px;color:#64748b">
        ${escapeHTML(payment.window || "")}
      </p>
      </div>

      <div class="epDispatchSection">
        <h3>Safety confirmation</h3>
        ${resultRow("Mode", data.mode || "Unknown")}
        ${resultRow("Emails sent", data.no_emails_sent ? "No" : "Check")}
        ${resultRow("Logs written", data.no_notification_logs_written ? "No" : "Check")}
        ${resultRow("Database changed", data.no_database_records_changed ? "No" : "Check")}
      </div>

      <p style="font-size:12px;color:#64748b;margin-top:15px">
        ${escapeHTML(data.note || "")}
      </p>
    `;

    results.innerHTML = html;
  }

  async function runCheck() {
    runButton.disabled = true;
    runButton.textContent = "Checking...";

    status.textContent =
      "Connecting securely and inspecting eligible notifications...";

    results.innerHTML = "";

    try {
      const { data, error } = await db.functions.invoke(
        "estatepro-email-dispatch-preview",
        {
          method: "POST",
          body: {}
        }
      );

      if (error) {
        throw error;
      }

      if (!data || !data.success) {
        throw new Error(
          data?.error || "The notification check could not be completed."
        );
      }

      renderResults(data);

      status.textContent =
        "Notification check completed successfully. No emails were sent.";

    } catch (error) {
      console.error(
        "EstatePro notification preview error:",
        error
      );

      status.textContent =
        "Could not complete the notification check: " +
        (error.message || "Unknown error.");

    } finally {
      runButton.disabled = false;
      runButton.textContent = "Run notification check";
    }
  }

  runButton.addEventListener("click", runCheck);

  function addButton() {
    const actions = document.querySelector("#epToolsItems");

    if (!actions || document.getElementById("epDispatchBtn")) {
      return;
    }

    const button = document.createElement("button");

    button.id = "epDispatchBtn";
    button.type = "button";
    button.textContent = "Notification engine";

    button.addEventListener("click", () => {
      panel.classList.add("open");
    });

    actions.appendChild(button);
  }

  function refresh(session) {
    if (session?.user) {
      addButton();
    } else {
      document.getElementById("epDispatchBtn")?.remove();
      panel.classList.remove("open");
    }
  }

  db.auth.getSession().then(({ data }) => {
    refresh(data?.session);
  });

  db.auth.onAuthStateChange((_event, session) => {
    refresh(session);
  });

})();
