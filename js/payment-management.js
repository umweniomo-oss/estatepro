
/* =====================================================
   ESTATEPRO — PAYMENTS & RENT MANAGEMENT
   RENT CHARGES + PAYMENT RECORDING + RECEIPTS
   ===================================================== */

(() => {
  "use strict";

  const db = window.supabaseClient;
  if (!db) return;

  const $ = (s, r = document) => r.querySelector(s);

  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    }[c]));

  const cash = (value, currency = "NGN") =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 2
    }).format(Number(value || 0));

  const today = () => new Date().toISOString().slice(0, 10);

  let savedPage = null;
  let user = null;
  let role = "";
  let orgId = "";
  let memberships = [];
  let tenancies = [];
  let tenants = [];
  let units = [];
  let charges = [];
  let payments = [];
  let busy = false;

  /* ---------- STYLES ---------- */

  const css = `
    .pm-wrap {
      max-width:1450px;
      margin:auto;
      padding:28px 4.2% 35px;
      color:#182338;
    }

    .pm-head {
      display:flex;
      justify-content:space-between;
      gap:15px;
      align-items:flex-start;
      margin-bottom:22px;
    }

    .pm-head h1 {
      font:800 25px Manrope;
      margin:0;
      color:#142541;
    }

    .pm-head p {
      font-size:12px;
      color:#8290a3;
      margin:7px 0 0;
    }

    .pm-grid {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:13px;
      margin-bottom:18px;
    }

    .pm-stat,.pm-panel {
      background:#fff;
      border:1px solid #e9edf2;
      border-radius:11px;
      padding:17px;
      box-shadow:0 4px 18px #1e314c08;
    }

    .pm-stat span {
      font-size:11px;
      color:#8290a3;
    }

    .pm-stat strong {
      display:block;
      font:800 21px Manrope;
      color:#142541;
      margin-top:9px;
    }

    .pm-columns {
      display:grid;
      grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);
      gap:15px;
    }

    .pm-panel {
      margin-bottom:15px;
      min-width:0;
    }

    .pm-panel h2 {
      font:800 15px Manrope;
      color:#142541;
      margin:0 0 14px;
    }

    .pm-form {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:12px;
    }

    .pm-field {
      display:grid;
      gap:6px;
    }

    .pm-field.full {
      grid-column:1/-1;
    }

    .pm-field label {
      font-size:11px;
      font-weight:700;
      color:#526176;
    }

    .pm-input,.pm-select {
      box-sizing:border-box;
      width:100%;
      padding:11px 12px;
      border:1px solid #dce2eb;
      border-radius:8px;
      background:#fff;
      color:#172942;
      font:inherit;
      font-size:13px;
    }

    .pm-btn {
      border:0;
      border-radius:7px;
      padding:11px 15px;
      background:#142541;
      color:#f0d58e;
      font-weight:800;
      font-size:12px;
      cursor:pointer;
    }

    .pm-btn.secondary {
      background:#f5f7fa;
      color:#46566d;
      border:1px solid #dce2eb;
    }

    .pm-btn:disabled {
      opacity:.5;
      cursor:wait;
    }

    .pm-tablewrap {
      overflow:auto;
    }

    .pm-table {
      width:100%;
      border-collapse:collapse;
      min-width:560px;
    }

    .pm-table th,.pm-table td {
      text-align:left;
      padding:10px 8px;
      border-bottom:1px solid #edf0f4;
      font-size:11px;
      white-space:nowrap;
    }

    .pm-table th {
      color:#8290a3;
      font-size:10px;
      text-transform:uppercase;
    }

    .pm-pill {
      padding:4px 7px;
      border-radius:20px;
      background:#f0f4f8;
      font-size:10px;
    }

    .pm-pill.paid {
      background:#eaf6ef;
      color:#287b50;
    }

    .pm-pill.partial {
      background:#fff5e4;
      color:#a4772c;
    }

    .pm-empty {
      text-align:center;
      padding:22px;
      color:#8290a3;
      font-size:12px;
    }

    .pm-note {
      font-size:11px;
      color:#8290a3;
      line-height:1.5;
    }

    .pm-feedback {
      display:none;
      padding:11px;
      border-radius:7px;
      margin:12px 0;
      font-size:12px;
    }

    .pm-feedback.show {
      display:block;
    }

    .pm-feedback.error {
      background:#fff0f0;
      color:#a33;
    }

    .pm-feedback.success {
      background:#edf7f0;
      color:#287444;
    }

    .pm-receipt {
      background:#fff;
      padding:26px;
      max-width:650px;
      margin:15px auto;
      border:1px solid #e5eaf1;
    }

    .pm-receipt h2 {
      text-align:center;
      font:800 22px Manrope;
      color:#142541;
    }

    .pm-receipt .brandline {
      text-align:center;
      color:#a98951;
      font-weight:800;
      letter-spacing:2px;
    }

    .pm-receipt table {
      width:100%;
      border-collapse:collapse;
      margin-top:20px;
    }

    .pm-receipt td {
      padding:10px;
      border-bottom:1px solid #edf0f4;
      font-size:13px;
    }

    .pm-receipt td:last-child {
      text-align:right;
      font-weight:700;
    }

    @media(max-width:850px) {
      .pm-grid {
        grid-template-columns:repeat(2,minmax(0,1fr));
      }

      .pm-columns {
        grid-template-columns:1fr;
      }
    }

    @media(max-width:600px) {
      .pm-wrap {
        padding:20px 14px;
      }

      .pm-head {
        display:block;
      }

      .pm-org {
        margin-top:14px;
      }

      .pm-form {
        grid-template-columns:1fr;
      }

      .pm-field.full {
        grid-column:auto;
      }
    }

    @media print {
      body * {
        visibility:hidden !important;
      }

      .pm-receipt,.pm-receipt * {
        visibility:visible !important;
      }

      .pm-receipt {
        position:absolute;
        left:0;
        top:0;
        width:100%;
        max-width:none;
        border:0;
        margin:0;
      }
    }
  `;

  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- HELPERS ---------- */

  const tenantName = id =>
    tenants.find(t => t.id === id)?.full_name || "Tenant";

  const unitName = id =>
    units.find(u => u.id === id)?.unit_code || "Unit";

  const tenancyOptions = () =>
    tenancies.map(t =>
      `<option value="${esc(t.id)}">
        ${esc(tenantName(t.tenant_id))} — ${esc(unitName(t.unit_id))}
      </option>`
    ).join("");

  const chargeOptions = tenancyId =>
    charges
      .filter(c =>
        c.tenancy_id === tenancyId &&
        !["paid","void"].includes(c.status)
      )
      .map(c => {
        const balance = Number(c.amount_due) - Number(c.amount_paid);

        return `<option value="${esc(c.id)}"
          data-balance="${balance}">
          ${esc(c.description || c.charge_type)}
          · ${esc(c.due_date)}
          · ${cash(balance,c.currency_code)}
        </option>`;
      }).join("");

  function notice(message,type="success") {
    const box = $("#pmFeedback");

    if (!box) return;

    box.textContent = message;
    box.className = "pm-feedback show " + type;
  }

  /* ---------- LOAD DATABASE RECORDS ---------- */

  async function load() {
    const auth = await db.auth.getUser();

    if (auth.error || !auth.data.user) {
      throw auth.error || new Error("Please sign in again.");
    }

    user = auth.data.user;

    const [platformResult,membershipResult] = await Promise.all([
      db.from("platform_roles")
        .select("role")
        .eq("user_id",user.id)
        .maybeSingle(),

      db.from("organization_memberships")
        .select("organization_id,role")
        .eq("user_id",user.id)
        .eq("is_active",true)
    ]);

    if (membershipResult.error) throw membershipResult.error;

    memberships = membershipResult.data || [];

    if (!orgId && memberships.length) {
      orgId = memberships[0].organization_id;
    }

    role = platformResult.data?.role === "super_admin"
      ? "super_admin"
      : (
          memberships.find(m => m.organization_id === orgId)?.role ||
          memberships[0]?.role ||
          ""
        );

    let tenancyQuery = db.from("tenancies")
      .select(`
        id,organization_id,tenant_id,unit_id,
        monthly_rent,currency_code,start_date,end_date,status
      `)
      .in("status",["active","pending"]);

    if (orgId && !["tenant","landlord"].includes(role)) {
      tenancyQuery = tenancyQuery.eq("organization_id",orgId);
    }

    const tenancyResult = await tenancyQuery
      .order("created_at",{ascending:false});

    if (tenancyResult.error) throw tenancyResult.error;

    tenancies = tenancyResult.data || [];

    /*
      Load the related people and units from both tenancy records
      and finance records. This also supports landlords whose
      access is limited by property ownership.
    */

    const tenantIds = [...new Set([
      ...tenancies.map(t => t.tenant_id),
    ].filter(Boolean))];

    const unitIds = [...new Set([
      ...tenancies.map(t => t.unit_id),
    ].filter(Boolean))];

    let chargeQuery = db.from("rent_charges")
      .select("*")
      .order("due_date",{ascending:false});

    let paymentQuery = db.from("payments")
      .select("*")
      .order("payment_date",{ascending:false});

    if (orgId && !["tenant","landlord"].includes(role)) {
      chargeQuery = chargeQuery.eq("organization_id",orgId);
      paymentQuery = paymentQuery.eq("organization_id",orgId);
    }

    const [chargeResult,paymentResult] = await Promise.all([
      chargeQuery,
      paymentQuery
    ]);

    if (chargeResult.error) throw chargeResult.error;
    if (paymentResult.error) throw paymentResult.error;

    charges = chargeResult.data || [];
    payments = paymentResult.data || [];

    charges.forEach(c => {
      if (c.tenant_id) tenantIds.push(c.tenant_id);
      if (c.unit_id) unitIds.push(c.unit_id);
    });

    payments.forEach(p => {
      if (p.tenant_id) tenantIds.push(p.tenant_id);
      if (p.unit_id) unitIds.push(p.unit_id);
    });

    const uniqueTenantIds = [...new Set(tenantIds)];
    const uniqueUnitIds = [...new Set(unitIds)];

    tenants = [];
    units = [];

    if (uniqueTenantIds.length) {
      const result = await db.from("tenants")
        .select("id,full_name,email,phone")
        .in("id",uniqueTenantIds);

      if (result.error) throw result.error;
      tenants = result.data || [];
    }

    if (uniqueUnitIds.length) {
      const result = await db.from("property_units")
        .select("id,unit_code,monthly_rent,currency_code")
        .in("id",uniqueUnitIds);

      if (result.error) throw result.error;
      units = result.data || [];
    }
  }

  /* ---------- RENDER WORKSPACE ---------- */

  function render() {
    const page = $("#pageContent");
    if (!page) return;

    if (savedPage === null) savedPage = page.innerHTML;

    const canManageCharges = [
      "company_admin","estate_admin","super_admin"
    ].includes(role);

    const canRecordPayments = [
      "company_admin","estate_admin",
      "finance_officer","super_admin"
    ].includes(role);

    const outstanding = charges.reduce(
      (sum,c) => sum + Math.max(
        0,
        Number(c.amount_due) - Number(c.amount_paid)
      ),
      0
    );

    const collected = payments
      .filter(p => p.status === "confirmed")
      .reduce((sum,p) => sum + Number(p.amount),0);

    const totalCharges = charges
      .filter(c => c.status !== "void")
      .reduce((sum,c) => sum + Number(c.amount_due),0);

    const orgSelector = memberships.length > 1
      ? `<div class="pm-field pm-org">
          <label>Organisation</label>
          <select class="pm-select" id="pmOrg">
            ${memberships.map(m => `
              <option value="${esc(m.organization_id)}"
                ${m.organization_id === orgId ? "selected" : ""}>
                ${esc(m.role.replaceAll("_"," "))}
              </option>
            `).join("")}
          </select>
        </div>`
      : "";

    const chargeRows = charges.map(c => `
      <tr>
        <td>${esc(tenantName(c.tenant_id))}</td>
        <td>${esc(unitName(c.unit_id))}</td>
        <td>${esc(c.description || c.charge_type)}</td>
        <td>${esc(c.due_date)}</td>
        <td>${cash(c.amount_due,c.currency_code)}</td>
        <td>${cash(c.amount_paid,c.currency_code)}</td>
        <td>
          <span class="pm-pill ${
            c.status === "paid" ? "paid" :
            c.status === "partially_paid" ? "partial" : ""
          }">
            ${esc(c.status.replaceAll("_"," "))}
          </span>
        </td>
      </tr>
    `).join("");

    const paymentRows = payments.map(p => `
      <tr>
        <td>${esc(p.receipt_number)}</td>
        <td>${esc(tenantName(p.tenant_id))}</td>
        <td>${esc(unitName(p.unit_id))}</td>
        <td>${esc(p.payment_date)}</td>
        <td>${cash(p.amount,p.currency_code)}</td>
        <td>${esc(p.payment_method.replaceAll("_"," "))}</td>
        <td>
          <button class="pm-btn secondary"
            data-receipt="${esc(p.id)}">
            Receipt
          </button>
        </td>
      </tr>
    `).join("");

    page.innerHTML = `
      <div class="pm-wrap">

        <div class="pm-head">
          <div>
            <p class="eyebrow">ESTATEPRO FINANCIAL WORKSPACE</p>
            <h1>Payments & Rent Management</h1>
            <p>Manage rent charges, tenant balances, payments and receipts.</p>
          </div>
          ${orgSelector}
        </div>

        <div class="pm-grid">
          <div class="pm-stat">
            <span>Total rent charges</span>
            <strong>${cash(totalCharges)}</strong>
          </div>

          <div class="pm-stat">
            <span>Payments received</span>
            <strong>${cash(collected)}</strong>
          </div>

          <div class="pm-stat">
            <span>Outstanding balance</span>
            <strong>${cash(outstanding)}</strong>
          </div>

          <div class="pm-stat">
            <span>Transactions</span>
            <strong>${payments.length}</strong>
          </div>
        </div>

        <div id="pmFeedback" class="pm-feedback"></div>

        <div class="pm-columns">
          <div>

            ${canManageCharges ? `
              <section class="pm-panel">
                <h2>Create rent charge</h2>

                <form id="pmCharge" class="pm-form">

                  <div class="pm-field full">
                    <label>Tenant / unit tenancy</label>
                    <select class="pm-select" name="tenancy_id" required>
                      <option value="">Choose tenancy</option>
                      ${tenancyOptions()}
                    </select>
                  </div>

                  <div class="pm-field">
                    <label>Charge type</label>
                    <select class="pm-select" name="charge_type">
                      <option value="rent">Rent</option>
                      <option value="service_charge">Service charge</option>
                      <option value="utility">Utility</option>
                      <option value="late_fee">Late fee</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div class="pm-field">
                    <label>Description</label>
                    <input class="pm-input" name="description"
                      placeholder="e.g. 2027 annual rent">
                  </div>

                  <div class="pm-field">
                    <label>Period starts</label>
                    <input class="pm-input" type="date"
                      name="period_start" required>
                  </div>

                  <div class="pm-field">
                    <label>Period ends</label>
                    <input class="pm-input" type="date"
                      name="period_end" required>
                  </div>

                  <div class="pm-field">
                    <label>Due date</label>
                    <input class="pm-input" type="date"
                      name="due_date" required>
                  </div>

                  <div class="pm-field">
                    <label>Amount due (₦)</label>
                    <input class="pm-input" type="number"
                      name="amount_due" min=".01" step=".01" required>
                  </div>

                  <div class="pm-field full">
                    <button class="pm-btn" type="submit">
                      Create rent charge
                    </button>
                  </div>

                </form>

                <p class="pm-note">
                  Rent charges are generated automatically each day for active
                  tenancies using the billing frequency saved in the tenancy.
                  Final incomplete periods are prorated. Service charges,
                  utilities and other non-rent charges can still be created manually.
                </p>
              </section>
            ` : ""}

            ${canRecordPayments ? `
              <section class="pm-panel">
                <h2>Record a payment</h2>

                <form id="pmPayment" class="pm-form">

                  <div class="pm-field full">
                    <label>Tenant / unit tenancy</label>
                    <select class="pm-select" id="pmTenancy" required>
                      <option value="">Choose tenancy</option>
                      ${tenancyOptions()}
                    </select>
                  </div>

                  <div class="pm-field full">
                    <label>Outstanding charge</label>
                    <select class="pm-select" id="pmChargeSelect" required>
                      <option value="">Choose charge</option>
                    </select>
                  </div>

                  <div class="pm-field">
                    <label>Amount received (₦)</label>
                    <input class="pm-input" name="amount"
                      type="number" min=".01" step=".01" required>
                  </div>

                  <div class="pm-field">
                    <label>Payment date</label>
                    <input class="pm-input" name="payment_date"
                      type="date" value="${today()}" required>
                  </div>

                  <div class="pm-field">
                    <label>Method</label>
                    <select class="pm-select" name="payment_method">
                      <option value="bank_transfer">Bank transfer</option>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="cheque">Cheque</option>
                      <option value="online">Online</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div class="pm-field">
                    <label>Reference</label>
                    <input class="pm-input" name="payment_reference"
                      placeholder="Transfer reference">
                  </div>

                  <div class="pm-field full">
                    <label>Notes</label>
                    <input class="pm-input" name="notes"
                      placeholder="Optional">
                  </div>

                  <div class="pm-field full">
                    <button class="pm-btn" type="submit">
                      Record payment & issue receipt
                    </button>
                  </div>

                </form>

                <p class="pm-note">
                  Receipt numbers are generated automatically.
                  Verify payment details before submitting.
                </p>
              </section>
            ` : ""}

            <section class="pm-panel">
              <h2>Rent charges</h2>

              <div class="pm-tablewrap">
                ${chargeRows ? `
                  <table class="pm-table">
                    <thead>
                      <tr>
                        <th>Tenant</th><th>Unit</th><th>Charge</th>
                        <th>Due</th><th>Amount</th><th>Paid</th><th>Status</th>
                      </tr>
                    </thead>
                    <tbody>${chargeRows}</tbody>
                  </table>
                ` : `
                  <div class="pm-empty">
                    No rent charges are available yet.
                  </div>
                `}
              </div>
            </section>

          </div>

          <div>
            <section class="pm-panel">
              <h2>Payment history & receipts</h2>

              <div class="pm-tablewrap">
                ${paymentRows ? `
                  <table class="pm-table">
                    <thead>
                      <tr>
                        <th>Receipt</th><th>Tenant</th><th>Unit</th>
                        <th>Date</th><th>Amount</th><th>Method</th><th></th>
                      </tr>
                    </thead>
                    <tbody>${paymentRows}</tbody>
                  </table>
                ` : `
                  <div class="pm-empty">
                    No payments recorded yet.
                  </div>
                `}
              </div>
            </section>
          </div>

        </div>
      </div>
    `;

    if ($("#pmOrg")) {
      $("#pmOrg").addEventListener("change",async e => {
        orgId = e.target.value;
        await refresh();
      });
    }

    if ($("#pmCharge")) {
      $("#pmCharge").addEventListener("submit",createCharge);
    }

    if ($("#pmTenancy")) {
      $("#pmTenancy").addEventListener("change",e => {
        $("#pmChargeSelect").innerHTML =
          '<option value="">Choose charge</option>' +
          chargeOptions(e.target.value);
      });
    }

    if ($("#pmChargeSelect")) {
      $("#pmChargeSelect").addEventListener("change",e => {
        const option = e.target.selectedOptions[0];

        if (option?.dataset.balance) {
          $("#pmPayment [name=amount]").value =
            option.dataset.balance;
        }
      });
    }

    if ($("#pmPayment")) {
      $("#pmPayment").addEventListener("submit",recordPayment);
    }

    page.querySelectorAll("[data-receipt]").forEach(button => {
      button.addEventListener("click",() => {
        receipt(payments.find(p => p.id === button.dataset.receipt));
      });
    });
  }

  /* ---------- CREATE RENT CHARGE ---------- */

  async function createCharge(event) {
    event.preventDefault();

    if (busy) return;

    const form = new FormData(event.currentTarget);

    const tenancy = tenancies.find(
      t => t.id === form.get("tenancy_id")
    );

    if (!tenancy) {
      return notice("Choose a valid tenancy.","error");
    }

    const start = form.get("period_start");
    const end = form.get("period_end");
    const amount = Number(form.get("amount_due"));

    if (end < start || amount <= 0) {
      return notice("Check the billing dates and amount.","error");
    }

    busy = true;

    const button = event.currentTarget.querySelector("button");
    button.disabled = true;

    try {
      const result = await db.from("rent_charges").insert({
        organization_id:tenancy.organization_id,
        tenancy_id:tenancy.id,
        tenant_id:tenancy.tenant_id,
        unit_id:tenancy.unit_id,
        charge_type:form.get("charge_type"),
        description:form.get("description") || form.get("charge_type"),
        period_start:start,
        period_end:end,
        due_date:form.get("due_date"),
        amount_due:amount,
        currency_code:tenancy.currency_code || "NGN",
        created_by:user.id
      });

      if (result.error) throw result.error;

      await refresh("Rent charge created successfully.");

    } catch (error) {
      notice("Could not create charge: " + error.message,"error");

    } finally {
      busy = false;
      if (button) button.disabled = false;
    }
  }

  /* ---------- RECORD PAYMENT ---------- */

  async function recordPayment(event) {
    event.preventDefault();

    if (busy) return;

    const form = new FormData(event.currentTarget);

    const tenancy = tenancies.find(
      t => t.id === $("#pmTenancy").value
    );

    const charge = charges.find(
      c => c.id === $("#pmChargeSelect").value
    );

    const amount = Number(form.get("amount"));

    if (!tenancy || !charge || charge.tenancy_id !== tenancy.id) {
      return notice("Choose a valid outstanding charge.","error");
    }

    const balance = Math.max(
      0,
      Number(charge.amount_due) - Number(charge.amount_paid)
    );

    if (amount <= 0 || amount > balance) {
      return notice(
        "Amount must be positive and cannot exceed the outstanding balance of " +
        cash(balance,charge.currency_code) + ".",
        "error"
      );
    }

    if (!confirm(
      "Confirm receipt of " + cash(amount,charge.currency_code) +
      " from " + tenantName(tenancy.tenant_id) +
      "? This creates a permanent payment record."
    )) return;

    busy = true;

    const button = event.currentTarget.querySelector("button");
    button.disabled = true;

    let savedPayment = null;

    try {
      const result = await db.from("payments").insert({
        organization_id:tenancy.organization_id,
        tenancy_id:tenancy.id,
        tenant_id:tenancy.tenant_id,
        unit_id:tenancy.unit_id,
        receipt_number:"GENERATING",
        amount,
        currency_code:tenancy.currency_code || "NGN",
        payment_date:form.get("payment_date"),
        payment_method:form.get("payment_method"),
        payment_reference:form.get("payment_reference") || null,
        notes:form.get("notes") || null,
        recorded_by:user.id
      }).select().single();

      if (result.error) throw result.error;

      savedPayment = result.data;

      const allocation = await db.from("payment_allocations").insert({
        organization_id:tenancy.organization_id,
        payment_id:savedPayment.id,
        rent_charge_id:charge.id,
        amount_allocated:amount
      });

      if (allocation.error) {
        throw new Error(
          "Payment " + savedPayment.receipt_number +
          " was saved, but could not be applied to the rent charge. " +
          "Do not record it again. Contact an administrator. " +
          allocation.error.message
        );
      }

      receipt(savedPayment);

      await refresh("Payment recorded and receipt generated.");

    } catch (error) {
      notice(error.message,"error");

      if (savedPayment) {
        receipt(savedPayment);
      }

    } finally {
      busy = false;
      if (button) button.disabled = false;
    }
  }

  /* ---------- RECEIPT ---------- */

  function receipt(payment) {
    if (!payment) return;

    const body = `
      <div class="pm-receipt">
        <div class="brandline">ESTATEPRO</div>
        <h2>PAYMENT RECEIPT</h2>

        <table>
          <tr>
            <td>Receipt number</td>
            <td>${esc(payment.receipt_number)}</td>
          </tr>

          <tr>
            <td>Received from</td>
            <td>${esc(tenantName(payment.tenant_id))}</td>
          </tr>

          <tr>
            <td>Unit</td>
            <td>${esc(unitName(payment.unit_id))}</td>
          </tr>

          <tr>
            <td>Payment date</td>
            <td>${esc(payment.payment_date)}</td>
          </tr>

          <tr>
            <td>Method</td>
            <td>${esc(payment.payment_method.replaceAll("_"," "))}</td>
          </tr>

          <tr>
            <td>Reference</td>
            <td>${esc(payment.payment_reference || "—")}</td>
          </tr>

          <tr>
            <td>Amount received</td>
            <td>${cash(payment.amount,payment.currency_code)}</td>
          </tr>
        </table>

        <p style="text-align:center;color:#718096;font-size:12px;margin-top:25px">
          Thank you. Please keep this receipt for your records.
        </p>
      </div>
    `;

    let modal = $("#pmReceiptModal");

    if (!modal) {
      modal = document.createElement("div");
      modal.id = "pmReceiptModal";

      modal.style.cssText =
        "position:fixed;inset:0;z-index:999;background:#071326aa;overflow:auto;padding:18px";

      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div style="max-width:700px;margin:20px auto;background:white;border-radius:12px;padding:16px">

        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button class="pm-btn" id="pmPrint">
            Print / Save PDF
          </button>

          <button class="pm-btn secondary" id="pmClose">
            Close
          </button>
        </div>

        ${body}
      </div>
    `;

    $("#pmPrint").onclick = () => window.print();
    $("#pmClose").onclick = () => modal.remove();
  }

  /* ---------- REFRESH ---------- */

  async function refresh(message) {
    try {
      await load();
      render();

      if (message) notice(message);

    } catch (error) {
      notice(error.message,"error");
    }
  }

  /* ---------- OPEN PAYMENTS PAGE ---------- */

  async function openPayments() {
    const page = $("#pageContent");
    if (!page) return;

    if (savedPage === null) {
      savedPage = page.innerHTML;
    }

    $("#breadcrumbTitle").textContent = "Payments";

    document.querySelectorAll(
      ".nav-link,.mobile-nav button"
    ).forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.page === "payments"
      );
    });

    page.innerHTML = `
      <div class="pm-wrap">
        <div class="pm-empty">Loading payments workspace…</div>
      </div>
    `;

    try {
      await load();
      render();

    } catch (error) {
      page.innerHTML = `
        <div class="pm-wrap">
          <h1>Payments & Rent Management</h1>
          <div class="pm-feedback show error">
            ${esc(error.message)}
          </div>
        </div>
      `;
    }
  }

  /* ---------- NAVIGATION INTEGRATION ---------- */

  document.addEventListener("click",event => {
    const nav = event.target.closest("[data-page],[data-goto]");
    if (!nav) return;

    const pageName = nav.dataset.page || nav.dataset.goto;

    if (pageName === "payments") {
      event.preventDefault();
      event.stopImmediatePropagation();
      openPayments();

    } else if (savedPage !== null) {
      $("#pageContent").innerHTML = savedPage;
      savedPage = null;
    }

  },true);

  db.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") {
      savedPage = null;
    }
  });

})();
