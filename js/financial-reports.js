
/* =====================================================
   ESTATEPRO — FINANCIAL REPORTS
   Real financial data from Supabase
   ===================================================== */
(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) return;

  const $ = (s, r = document) => r.querySelector(s);

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));

  const money = (v, currency = "NGN") => {
    try {
      return new Intl.NumberFormat("en-NG", {
        style:"currency",
        currency:currency || "NGN",
        maximumFractionDigits:0
      }).format(Number(v) || 0);
    } catch (_) {
      return (currency || "NGN") + " " +
        (Number(v) || 0).toLocaleString();
    }
  };

  const dateISO = d => {
    const x = new Date(d);
    return [
      x.getFullYear(),
      String(x.getMonth()+1).padStart(2,"0"),
      String(x.getDate()).padStart(2,"0")
    ].join("-");
  };

  const today = new Date();

  const defaultStart = dateISO(
    new Date(today.getFullYear(),0,1)
  );

  const defaultEnd = dateISO(
    new Date(today.getFullYear()+1,11,31)
  );

  // Saved report filters. These are not reset when the page renders.
  let reportStart = defaultStart;
  let reportEnd = defaultEnd;
  let reportEstate = "all";

  let originalHTML = null;
  let loading = false;
  let organizationId = "";
  let memberships = [];
  let estates = [];
  let charges = [];
  let payments = [];
  let allocations = [];
  let unitEstate = {};
  let estateNames = {};

  async function getAll(makeQuery) {
    const rows = [];

    for (let offset = 0; ; offset += 1000) {
      const {data,error} = await makeQuery()
        .range(offset,offset+999);

      if (error) throw error;

      rows.push(...(data || []));

      if (!data || data.length < 1000) break;
    }

    return rows;
  }

  async function loadData() {
    const auth = await db.auth.getUser();

    if (auth.error || !auth.data.user) {
      throw new Error("Please sign in again.");
    }

    const userId = auth.data.user.id;

    const [platform,membershipResult] = await Promise.all([
      db.from("platform_roles")
        .select("role")
        .eq("user_id",userId)
        .maybeSingle(),

      db.from("organization_memberships")
        .select("organization_id,role,is_active")
        .eq("user_id",userId)
        .eq("is_active",true)
    ]);

    if (membershipResult.error) {
      throw membershipResult.error;
    }

    memberships = membershipResult.data || [];

    if (!organizationId) {
      organizationId =
        memberships[0]?.organization_id || "";
    }

    const platformRole = platform.data?.role || "";

    const member = memberships.find(
      m => m.organization_id === organizationId
    );

    const role = platformRole === "super_admin"
      ? "super_admin"
      : (member?.role || "");

    if (![
      "super_admin",
      "company_admin",
      "estate_admin",
      "finance_officer"
    ].includes(role)) {
      throw new Error(
        "Your account does not have permission to view financial reports."
      );
    }

    if (!organizationId) {
      throw new Error(
        "No active organisation membership was found."
      );
    }

    const [estateRows,propertyRows,unitRows] =
      await Promise.all([
        getAll(() => db.from("estates")
          .select("id,name")
          .eq("organization_id",organizationId)
          .order("name")),

        getAll(() => db.from("properties")
          .select("id,estate_id")),

        getAll(() => db.from("property_units")
          .select("id,property_id,unit_code"))
      ]);

    estates = estateRows || [];

    estateNames = {};

    estates.forEach(e => {
      estateNames[e.id] = e.name;
    });

    const propertyEstate = {};

    propertyRows.forEach(p => {
      propertyEstate[p.id] = p.estate_id;
    });

    const allowedEstates = new Set(
      estates.map(e => e.id)
    );

    unitEstate = {};

    unitRows.forEach(u => {
      const estateId = propertyEstate[u.property_id];

      if (allowedEstates.has(estateId)) {
        unitEstate[u.id] = estateId;
      }
    });

    const [chargeRows,paymentRows,allocationRows] =
      await Promise.all([
        getAll(() => db.from("rent_charges")
          .select(
            "id,organization_id,tenancy_id,tenant_id,unit_id,description,charge_type,due_date,period_start,amount_due,amount_paid,currency_code,status"
          )
          .eq("organization_id",organizationId)
          .order("due_date")),

        getAll(() => db.from("payments")
          .select(
            "id,organization_id,tenant_id,unit_id,receipt_number,amount,currency_code,payment_date,payment_method,status"
          )
          .eq("organization_id",organizationId)
          .order("payment_date",{ascending:false})),

        getAll(() => db.from("payment_allocations")
          .select(
            "id,organization_id,payment_id,rent_charge_id,amount_allocated"
          )
          .eq("organization_id",organizationId))
      ]);

    charges = chargeRows || [];
    payments = paymentRows || [];
    allocations = allocationRows || [];
  }

  // Read saved filters rather than rebuilding them from the date inputs.
  function filters() {
    return {
      start:reportStart,
      end:reportEnd,
      estate:reportEstate
    };
  }

  function inRange(date,start,end) {
    return !!date && date >= start && date <= end;
  }

  function belongsToEstate(row,estate) {
    return estate === "all" ||
      unitEstate[row.unit_id] === estate;
  }

  function confirmedAllocations() {
    const confirmed = new Set(
      payments
        .filter(p => p.status === "confirmed")
        .map(p => p.id)
    );

    const totals = {};

    allocations.forEach(a => {
      if (!confirmed.has(a.payment_id)) return;

      totals[a.rent_charge_id] =
        (totals[a.rent_charge_id] || 0) +
        Number(a.amount_allocated || 0);
    });

    return totals;
  }

  function currencyTotal(rows) {
    const totals = {};

    rows.forEach(r => {
      const currency = r.currency_code || "NGN";

      totals[currency] =
        (totals[currency] || 0) +
        Number(r.amount || 0);
    });

    const entries = Object.entries(totals);

    if (!entries.length) return money(0);

    return entries.map(([currency,value]) =>
      money(value,currency)
    ).join(" · ");
  }

  function applyFilters() {
    const start = $("#frStart")?.value || defaultStart;
    const end = $("#frEnd")?.value || defaultEnd;
    const estate = $("#frEstate")?.value || "all";

    if (start > end) {
      alert("The From date cannot be later than the To date.");
      return;
    }

    reportStart = start;
    reportEnd = end;
    reportEstate = estate;

    render();
  }

  function render() {
    const page = $("#pageContent");
    if (!page) return;

    const f = filters();
    const allocated = confirmedAllocations();

    const selectedCharges = charges.filter(c =>
      c.status !== "void" &&
      inRange(c.due_date,f.start,f.end) &&
      belongsToEstate(c,f.estate)
    );

    const selectedPayments = payments.filter(p =>
      p.status === "confirmed" &&
      inRange(p.payment_date,f.start,f.end) &&
      belongsToEstate(p,f.estate)
    );

    const expectedRows = selectedCharges.map(c => ({
      amount:Number(c.amount_due || 0),
      currency_code:c.currency_code || "NGN"
    }));

    const collectedRows = selectedPayments.map(p => ({
      amount:Number(p.amount || 0),
      currency_code:p.currency_code || "NGN"
    }));

    const outstandingRows = selectedCharges.map(c => ({
      amount:Math.max(
        0,
        Number(c.amount_due || 0) -
        (allocated[c.id] ?? Number(c.amount_paid || 0))
      ),
      currency_code:c.currency_code || "NGN"
    })).filter(r => r.amount > 0);

    const currencies = [...new Set([
      ...expectedRows,
      ...collectedRows,
      ...outstandingRows
    ].map(r => r.currency_code))];

    const currency =
      currencies.length === 1 ? currencies[0] : "NGN";

    const totalFor = rows => rows
      .filter(r => r.currency_code === currency)
      .reduce((s,r) => s + Number(r.amount || 0),0);

    const expected = totalFor(expectedRows);
    const collected = totalFor(collectedRows);
    const outstanding = totalFor(outstandingRows);

    const rate = expected > 0
      ? collected / expected * 100
      : 0;

    /* Six-month chart */
    const months = [];

    for (let i=5;i>=0;i--) {
      const d = new Date(
        today.getFullYear(),
        today.getMonth()-i,
        1
      );

      months.push({
        key:dateISO(d).slice(0,7),
        label:d.toLocaleDateString(
          "en-NG",
          {month:"short"}
        ),
        expected:0,
        collected:0
      });
    }

    const firstMonth = months[0].key + "-01";

    charges.filter(c =>
      c.status !== "void" &&
      c.due_date >= firstMonth &&
      belongsToEstate(c,f.estate)
    ).forEach(c => {
      const m = months.find(
        x => x.key === String(c.due_date).slice(0,7)
      );

      if (m && (c.currency_code || "NGN") === currency) {
        m.expected += Number(c.amount_due || 0);
      }
    });

    payments.filter(p =>
      p.status === "confirmed" &&
      p.payment_date >= firstMonth &&
      belongsToEstate(p,f.estate)
    ).forEach(p => {
      const m = months.find(
        x => x.key === String(p.payment_date).slice(0,7)
      );

      if (m && (p.currency_code || "NGN") === currency) {
        m.collected += Number(p.amount || 0);
      }
    });

    const maxValue = Math.max(
      1,
      ...months.flatMap(m => [
        m.expected,
        m.collected
      ])
    );

    const chart = months.map(m => `
      <div class="fr-month">
        <div class="fr-bars">
          <span class="fr-bar expected"
            style="height:${Math.max(3,m.expected/maxValue*100)}%"
            title="Expected: ${esc(money(m.expected,currency))}">
          </span>
          <span class="fr-bar collected"
            style="height:${Math.max(3,m.collected/maxValue*100)}%"
            title="Collected: ${esc(money(m.collected,currency))}">
          </span>
        </div>
        <small>${esc(m.label)}</small>
      </div>
    `).join("");

    /* Estate performance */
    const estateRows = estates
      .filter(e => f.estate === "all" || e.id === f.estate)
      .map(e => {
        const eCharges = selectedCharges.filter(
          c => unitEstate[c.unit_id] === e.id
        );

        const ePayments = selectedPayments.filter(
          p => unitEstate[p.unit_id] === e.id
        );

        const eExpected = eCharges
          .filter(c => (c.currency_code || "NGN") === currency)
          .reduce(
            (s,c) => s + Number(c.amount_due || 0),
            0
          );

        const eCollected = ePayments
          .filter(p => (p.currency_code || "NGN") === currency)
          .reduce(
            (s,p) => s + Number(p.amount || 0),
            0
          );

        const eOutstanding = eCharges
          .filter(c => (c.currency_code || "NGN") === currency)
          .reduce((s,c) => s + Math.max(
            0,
            Number(c.amount_due || 0) -
            (allocated[c.id] ?? Number(c.amount_paid || 0))
          ),0);

        return `
          <tr>
            <td><strong>${esc(e.name)}</strong></td>
            <td>${esc(money(eExpected,currency))}</td>
            <td>${esc(money(eCollected,currency))}</td>
            <td>${esc(money(eOutstanding,currency))}</td>
            <td>${eCharges.length}</td>
          </tr>
        `;
      }).join("");

    const recent = selectedPayments.slice()
      .sort((a,b) =>
        String(b.payment_date).localeCompare(
          String(a.payment_date)
        )
      )
      .slice(0,12);

    const paymentRows = recent.map(p => `
      <tr>
        <td>${esc(p.payment_date)}</td>
        <td>${esc(p.receipt_number || "—")}</td>
        <td>${esc(estateNames[unitEstate[p.unit_id]] || "Unassigned")}</td>
        <td>${esc(money(p.amount,p.currency_code))}</td>
        <td><span class="fr-status">Confirmed</span></td>
      </tr>
    `).join("");

    page.innerHTML = `
      <div class="fr-wrap">

        <div class="fr-head">
          <div>
            <p class="fr-kicker">ESTATEPRO FINANCE</p>
            <h1>Financial Reports</h1>
            <p>Track rent billed, payments received and outstanding balances.</p>
          </div>

          <div class="fr-tools">
            <button class="fr-btn secondary" id="frPrint">
              Print / Save PDF
            </button>
            <button class="fr-btn" id="frCsv">
              Export CSV
            </button>
          </div>
        </div>

        <section class="fr-filters">

          <label>
            From
            <input
              type="date"
              id="frStart"
              value="${esc(f.start)}"
            >
          </label>

          <label>
            To
            <input
              type="date"
              id="frEnd"
              value="${esc(f.end)}"
            >
          </label>

          <label>
            Estate
            <select id="frEstate">
              <option value="all">All estates</option>
              ${estates.map(e => `
                <option
                  value="${esc(e.id)}"
                  ${f.estate===e.id?"selected":""}
                >
                  ${esc(e.name)}
                </option>
              `).join("")}
            </select>
          </label>

          ${memberships.length > 1 ? `
            <label>
              Organisation
              <select id="frOrg">
                ${memberships.map(m => `
                  <option
                    value="${esc(m.organization_id)}"
                    ${m.organization_id===organizationId?"selected":""}
                  >
                    ${esc(m.role.replaceAll("_"," "))}
                  </option>
                `).join("")}
              </select>
            </label>
          ` : ""}

          <div class="fr-filter-action">
            <button class="fr-btn" id="frApply">
              Apply Filters
            </button>
          </div>

        </section>

        ${currencies.length > 1 ? `
          <p class="fr-note">
            Multiple currencies are present. Summary cards show
            ${esc(currency)}. Individual currencies are preserved
            in the tables and CSV export.
          </p>
        ` : ""}

        <section class="fr-kpis">

          <article>
            <span>Rent expected</span>
            <strong>${esc(currencyTotal(expectedRows))}</strong>
            <small>Charges due in selected period</small>
          </article>

          <article>
            <span>Rent collected</span>
            <strong>${esc(currencyTotal(collectedRows))}</strong>
            <small>Confirmed payments in selected period</small>
          </article>

          <article>
            <span>Outstanding balance</span>
            <strong>${esc(currencyTotal(outstandingRows))}</strong>
            <small>Unpaid balances on selected charges</small>
          </article>

          <article>
            <span>Collection rate</span>
            <strong>${expected > 0 ? rate.toFixed(1)+"%" : "—"}</strong>
            <small>Collected ÷ expected (${esc(currency)})</small>
          </article>

        </section>

        <section class="fr-panel">
          <div class="fr-panel-head">
            <div>
              <h2>Six-month performance</h2>
              <p>Expected rent against confirmed collections</p>
            </div>

            <div class="fr-legend">
              <span><i class="expected"></i>Expected</span>
              <span><i class="collected"></i>Collected</span>
            </div>
          </div>

          <div class="fr-chart">${chart}</div>
        </section>

        <section class="fr-panel">
          <div class="fr-panel-head">
            <div>
              <h2>Estate performance</h2>
              <p>Financial activity within the selected period</p>
            </div>
          </div>

          <div class="fr-table-wrap">
            <table class="fr-table">
              <thead>
                <tr>
                  <th>Estate</th>
                  <th>Expected</th>
                  <th>Collected</th>
                  <th>Outstanding</th>
                  <th>Charges</th>
                </tr>
              </thead>

              <tbody>
                ${estateRows ||
                  '<tr><td colspan="5" class="fr-empty">No estate records found.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>

        <section class="fr-panel">
          <div class="fr-panel-head">
            <div>
              <h2>Recent confirmed payments</h2>
              <p>Latest receipts in the selected period</p>
            </div>
          </div>

          <div class="fr-table-wrap">
            <table class="fr-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt</th>
                  <th>Estate</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                ${paymentRows ||
                  '<tr><td colspan="5" class="fr-empty">No confirmed payments in this period.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>

        <p class="fr-footnote">
          Figures are calculated from saved rent charges, confirmed
          payments and payment allocations. Outstanding balances are
          current unpaid balances on charges due within the selected
          date range.
        </p>

      </div>
    `;

    // Changing dates does not rebuild the page.
    // The user can finish selecting both dates first.
    $("#frApply").addEventListener("click",applyFilters);

    $("#frOrg")?.addEventListener("change",async e => {
      organizationId = e.target.value;
      reportEstate = "all";
      await openReports(true);
    });

    $("#frPrint").addEventListener("click",() => {
      window.print();
    });

    $("#frCsv").addEventListener("click",exportCSV);
  }

  function exportCSV() {
    const f = filters();
    const allocated = confirmedAllocations();

    const rows = [[
      "Type",
      "Date",
      "Estate",
      "Receipt / Description",
      "Amount",
      "Currency",
      "Status",
      "Outstanding"
    ]];

    charges.filter(c =>
      c.status !== "void" &&
      inRange(c.due_date,f.start,f.end) &&
      belongsToEstate(c,f.estate)
    ).forEach(c => {
      const balance = Math.max(
        0,
        Number(c.amount_due || 0) -
        (allocated[c.id] ?? Number(c.amount_paid || 0))
      );

      rows.push([
        "Rent charge",
        c.due_date,
        estateNames[unitEstate[c.unit_id]] || "Unassigned",
        c.description || c.charge_type,
        c.amount_due,
        c.currency_code || "NGN",
        c.status,
        balance
      ]);
    });

    payments.filter(p =>
      p.status === "confirmed" &&
      inRange(p.payment_date,f.start,f.end) &&
      belongsToEstate(p,f.estate)
    ).forEach(p => {
      rows.push([
        "Payment",
        p.payment_date,
        estateNames[unitEstate[p.unit_id]] || "Unassigned",
        p.receipt_number || "",
        p.amount,
        p.currency_code || "NGN",
        "confirmed",
        0
      ]);
    });

    const csv = rows.map(row =>
      row.map(value =>
        '"' + String(value ?? "").replace(/"/g,'""') + '"'
      ).join(",")
    ).join("\r\n");

    const blob = new Blob(["\uFEFF"+csv],{
      type:"text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      "estatepro-financial-report-" +
      dateISO(new Date()) + ".csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  /* Report styling */
  const style = document.createElement("style");

  style.textContent = `
    .fr-wrap{
      max-width:1450px;
      margin:auto;
      padding:28px 4.2% 35px;
      color:#182338
    }

    .fr-head,.fr-panel-head{
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:14px
    }

    .fr-head{margin-bottom:20px}

    .fr-kicker{
      font-size:9px;
      letter-spacing:1.8px;
      color:#a98951;
      font-weight:800;
      margin:0 0 7px
    }

    .fr-head h1{
      font:800 25px Manrope;
      margin:0;
      color:#142541
    }

    .fr-head p:not(.fr-kicker),.fr-panel-head p{
      font-size:12px;
      color:#8290a3;
      margin:7px 0 0
    }

    .fr-tools{
      display:flex;
      gap:8px;
      flex-wrap:wrap
    }

    .fr-btn{
      border:0;
      border-radius:7px;
      padding:10px 13px;
      background:#142541;
      color:#f0d58e;
      font-weight:800;
      font-size:11px;
      cursor:pointer
    }

    .fr-btn.secondary{
      background:#fff;
      color:#46566d;
      border:1px solid #dce2eb
    }

    .fr-filters{
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:12px;
      background:#fff;
      border:1px solid #e9edf2;
      border-radius:10px;
      padding:14px;
      margin-bottom:15px
    }

    .fr-filters label{
      display:grid;
      gap:6px;
      color:#64748b;
      font-size:10px;
      font-weight:700
    }

    .fr-filters input,.fr-filters select{
      width:100%;
      min-width:0;
      padding:10px;
      border:1px solid #dce2eb;
      border-radius:7px;
      background:#fff;
      color:#172942;
      font:inherit;
      font-size:12px
    }

    .fr-filter-action{
      display:flex;
      align-items:flex-end
    }

    .fr-filter-action button{
      width:100%;
      min-height:38px
    }

    .fr-kpis{
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:12px;
      margin-bottom:15px
    }

    .fr-kpis article,.fr-panel{
      background:#fff;
      border:1px solid #e9edf2;
      border-radius:10px;
      padding:16px;
      box-shadow:0 4px 18px #1e314c08;
      min-width:0
    }

    .fr-kpis span{
      font-size:10px;
      color:#8290a3
    }

    .fr-kpis strong{
      display:block;
      font:800 19px Manrope;
      color:#142541;
      margin:9px 0 5px;
      overflow-wrap:anywhere
    }

    .fr-kpis small{
      font-size:9px;
      color:#9aa5b4
    }

    .fr-panel{margin-bottom:15px}

    .fr-panel-head h2{
      font:800 15px Manrope;
      margin:0;
      color:#142541
    }

    .fr-legend{
      display:flex;
      gap:12px;
      font-size:10px;
      color:#8290a3
    }

    .fr-legend span{
      display:flex;
      align-items:center;
      gap:5px
    }

    .fr-legend i{
      width:8px;
      height:8px;
      border-radius:2px;
      background:#d9c49a
    }

    .fr-legend i.collected{background:#4d9477}

    .fr-chart{
      height:190px;
      display:flex;
      align-items:stretch;
      justify-content:space-around;
      gap:12px;
      padding:18px 5px 0;
      border-bottom:1px solid #edf0f4
    }

    .fr-month{
      flex:1;
      min-width:0;
      display:flex;
      flex-direction:column;
      align-items:center;
      justify-content:flex-end;
      gap:8px
    }

    .fr-bars{
      height:145px;
      width:100%;
      display:flex;
      align-items:flex-end;
      justify-content:center;
      gap:5px
    }

    .fr-bar{
      display:block;
      width:min(24px,35%);
      min-height:3px;
      border-radius:4px 4px 0 0;
      background:#d9c49a
    }

    .fr-bar.collected{background:#4d9477}

    .fr-month small{
      font-size:10px;
      color:#8290a3
    }

    .fr-table-wrap{overflow:auto}

    .fr-table{
      width:100%;
      border-collapse:collapse;
      min-width:570px
    }

    .fr-table th,.fr-table td{
      text-align:left;
      padding:11px 9px;
      border-bottom:1px solid #edf0f4;
      font-size:11px;
      white-space:nowrap
    }

    .fr-table th{
      font-size:9px;
      color:#8290a3;
      text-transform:uppercase;
      letter-spacing:.5px
    }

    .fr-table td strong{color:#25364e}

    .fr-status{
      padding:4px 7px;
      border-radius:20px;
      background:#eaf6ef;
      color:#287b50;
      font-size:9px
    }

    .fr-empty{
      text-align:center;
      color:#8290a3;
      padding:22px!important
    }

    .fr-footnote,.fr-note{
      font-size:10px;
      color:#8290a3;
      line-height:1.5
    }

    .fr-note{margin:0 0 12px}

    @media(max-width:850px){
      .fr-kpis{
        grid-template-columns:repeat(2,minmax(0,1fr))
      }

      .fr-filters{
        grid-template-columns:repeat(2,minmax(0,1fr))
      }
    }

    @media(max-width:600px){
      .fr-wrap{padding:20px 14px}
      .fr-head{display:block}
      .fr-tools{margin-top:14px}

      .fr-filters{
        grid-template-columns:1fr 1fr;
        gap:9px
      }

      .fr-kpis{gap:9px}
      .fr-kpis article{padding:12px}
      .fr-kpis strong{font-size:16px}
      .fr-panel{padding:13px}

      .fr-panel-head{
        align-items:flex-start;
        flex-wrap:wrap
      }

      .fr-chart{gap:5px}
      .fr-legend{font-size:9px}
      .fr-filter-action{grid-column:1/-1}
    }

    @media print{
      .sidebar,.topbar,.mobile-nav,
      .fr-filters,.fr-tools{
        display:none!important
      }

      .main-area{
        margin:0!important;
        width:100%!important
      }

      .fr-wrap{padding:0!important}

      .fr-panel,.fr-kpis article{
        break-inside:avoid;
        box-shadow:none
      }
    }
  `;

  document.head.appendChild(style);

  async function openReports(forceReload = false) {
    const page = $("#pageContent");
    if (!page) return;

    if (originalHTML === null) {
      originalHTML = page.innerHTML;
    }

    if (loading) return;

    loading = true;

    page.innerHTML = `
      <div class="fr-wrap">
        <p>Loading financial reports…</p>
      </div>
    `;

    const breadcrumb = $("#breadcrumbTitle");

    if (breadcrumb) {
      breadcrumb.textContent = "Reports";
    }

    document.querySelectorAll(".nav-link,.mobile-nav button")
      .forEach(button => {
        button.classList.toggle(
          "active",
          button.dataset.page === "reports"
        );
      });

    try {
      if (forceReload || !charges.length) {
        await loadData();
      }

      render();

    } catch (error) {
      page.innerHTML = `
        <div class="fr-wrap">
          <h1>Financial Reports</h1>
          <div class="fr-panel">
            <p style="color:#a33">
              ${esc(error.message || "Could not load reports.")}
            </p>
          </div>
        </div>
      `;

    } finally {
      loading = false;
    }
  }

  document.addEventListener("click",event => {
    const nav = event.target.closest(
      "[data-page],[data-goto]"
    );

    if (!nav) return;

    const pageName =
      nav.dataset.page || nav.dataset.goto;

    const page = $("#pageContent");

    // Close the mobile sidebar after selecting a destination.
    if (pageName !== "more") {
      $("#sidebar")?.classList.remove("open");
    }

    if (pageName === "reports") {
      event.preventDefault();
      event.stopImmediatePropagation();
      openReports();
      return;
    }

    if (originalHTML !== null && page) {
      page.innerHTML = originalHTML;
      originalHTML = null;
    }
  },true);

  db.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") {
      originalHTML = null;
      organizationId = "";
      charges = [];
      payments = [];
      allocations = [];

      reportStart = defaultStart;
      reportEnd = defaultEnd;
      reportEstate = "all";
    }
  });

})();
