'use strict';
/* YD Internal Job Work Orders (IJWO) + Job Completion Reports (JCR)
   Data lives in this browser (localStorage). Later: swap load/save for an API + SAP sync. */

const LS = 'ydjw_v1';
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const ROLES = { ppc: 'PPC / Project Manager', engg: 'Design / Engineering', vp: 'VP / Plant Head', prod: 'Production Head', qa: 'QA Engineer', stores: 'Stores / PM' };
const OSTEPS = [
  ['prepared', 'ppc',  'Prepared By (PPC/PM)',          'Scope, drawings and dates are correct.'],
  ['reviewed', 'engg', 'Reviewed By (Design/Engg)',     'Drawings issued are latest revision.'],
  ['approved', 'vp',   'Approved By (VP / Plant Head)', 'Released to shop.'],
  ['accepted', 'prod', 'Accepted By (Production Head)', 'Shop accepts scope and target date.'],
];
const JSTEPS = [
  ['submitted', 'prod',   'Submitted By (Production Head)',          'Confirms all operations completed per drawing.'],
  ['verified',  'qa',     'Verified By (QA Engineer)',               'Confirms dimensional & visual inspection passed.'],
  ['received',  'stores', 'Received By (Stores / Project Manager)',  'Confirms physical receipt & SAP Goods Receipt (MIGO / CO15) posted.'],
];
const CO = {
  name: 'YOGIJI DIGI LIMITED',
  sub: '( Formerly Known As YOGIJI DIGI PVT LTD )',
  addr: 'UNIT 2 - NANGLA, 43//9/2/1/1,43//MIN,2/1,41//15/2,16,25,<br>42//5,43//1 MIN..,DUDHOLA NANGLA BHIKU ROAD, NANGLA BHIKU<br>121102 PALWAL',
  gstin: '06AAACD7387A1ZV',
};
const LOGO = 'assets/YDLOGO.png';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const pad = (n, l = 2) => String(n).padStart(l, '0');
const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => isoOf(new Date());
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(n) ? 0 : n; };
const fmtN = (n, d = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
function fd(iso) { if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : pad(d.getDate()) + '-' + MON[d.getMonth()] + '-' + String(d.getFullYear()).slice(2); }
function fts(ts) { if (!ts) return ''; const d = new Date(ts); return fd(isoOf(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function days(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5); }

/* ---------------- data ---------------- */
let db = load();
let curId = null, tab = 'order', zoom = 0.8, filter = 'all', q = '';

function load() {
  try { const d = JSON.parse(localStorage.getItem(LS)); if (d && Array.isArray(d.orders)) return d; } catch (e) { /* fall through */ }
  return seed();
}
function save() { localStorage.setItem(LS, JSON.stringify(db)); }
const userName = r => db.users[r] || ROLES[r];
function log(o, action, detail = '') { o.log.push({ ts: new Date().toISOString(), role: db.acting, by: userName(db.acting), action, detail }); }

function blankItem(p = {}) {
  return Object.assign({ code: '', desc: '', drg: '', rev: '0', reqDate: '', qty: '1', uom: 'NOS', wt: '', hrs: '', wc: '', ops: '', issue: '', insp: 'Dimensional & Visual' }, p);
}
function blankOrder(p = {}) {
  return Object.assign({
    id: uid(), no: '', sapNo: '', createdOn: today(),
    shop: 'Unit 2 – Nangla (Machine Shop / Fab Shop)', prodHead: '', attn: '', contact: '', email: '',
    project: '', equipment: '', wbs: '', priority: 'Normal', releaseWeek: '', plannedStart: '', target: '',
    drgPkg: '', amendNo: '00', amendDate: '', remark: '',
    operations: '', notes: 'Material to be drawn from Stores against SAP reservation only.\nAny drawing doubt, shortage or delay to be logged against this Job Work Order number.',
    items: [], sign: {}, log: [], jcr: null,
  }, p);
}
function nextNo(project, exceptId) {
  const pre = 'IJWO-' + (project || 'XXXX') + '-';
  let max = 0;
  db.orders.forEach(o => { if (o.id !== exceptId && o.no.startsWith(pre)) max = Math.max(max, parseInt(o.no.slice(pre.length), 10) || 0); });
  return pre + pad(max + 1, 4);
}
function seed() {
  const d = { acting: 'ppc', users: { ppc: 'PPC Planner', engg: 'Design Engineer', vp: 'Plant Head', prod: 'Production Head', qa: 'QA Engineer', stores: 'Stores Incharge' }, orders: [] };
  const base = { project: '2517', equipment: 'CAROUSEL COILER ROTOR ASSY', wbs: '00008797', drgPkg: '2517-CCR-01-00-00 (Rev 0)',
    operations: 'Cutting -> CNC/VMC Machining -> Stress Relieving -> Sub-Assembly Welding -> Primer Coat' };
  // A finished example (shows the full loop)
  const a = blankOrder(Object.assign({}, base, { no: 'IJWO-2517-0041', createdOn: '2026-12-01', priority: 'Normal', releaseWeek: 'WW49', plannedStart: '2026-12-02', target: '2026-12-10', remark: 'DEMO DATA' }));
  a.items = [
    blankItem({ code: '2517-CCR-01-02-00-043', desc: 'PLATE', drg: '2517-CCR-01-02-00-043', reqDate: '2026-12-08', qty: '2', wt: '110', hrs: '6' }),
    blankItem({ code: '2517-CCR-01-02-00-039', desc: 'MTG. PLATE', drg: '2517-CCR-01-02-00-039', reqDate: '2026-12-08', qty: '2', wt: '190', hrs: '8' }),
    blankItem({ code: '2517-CCR-01-02-00-029', desc: 'FRAME', drg: '2517-CCR-01-02-00-029', reqDate: '2026-12-10', qty: '2', wt: '88', hrs: '10' }),
  ];
  const t = (day, hm) => new Date('2026-12-' + day + 'T' + hm + ':00').toISOString();
  const sg = (r, ts) => ({ name: d.users[r], role: r, ts });
  a.sign = { prepared: sg('ppc', t('01', '10:12')), reviewed: sg('engg', t('01', '15:40')), approved: sg('vp', t('02', '09:05')), accepted: sg('prod', t('02', '09:48')) };
  a.jcr = { no: 'JCR-2517-0041', completionDate: '2026-12-09', grDoc: '5000123456', confDoc: '', notes: 'DEMO DATA',
    items: [{ done: '2', rej: '0', hrs: '6', remarks: 'Dimensional OK (QA-IR-871)' }, { done: '2', rej: '0', hrs: '9', remarks: 'Dimensional OK (QA-IR-872)' }, { done: '2', rej: '0', hrs: '11', remarks: 'Weld visual OK (QA-IR-873)' }],
    sign: { submitted: sg('prod', t('09', '17:20')), verified: sg('qa', t('10', '11:02')), received: sg('stores', t('10', '15:30')) } };
  a.log = [
    ['ppc', t('01', '09:30'), 'Created'], ['ppc', t('01', '10:12'), 'Signed: Prepared By (PPC/PM)'], ['engg', t('01', '15:40'), 'Signed: Reviewed By (Design/Engg)'],
    ['vp', t('02', '09:05'), 'Signed: Approved By (VP / Plant Head)'], ['prod', t('02', '09:48'), 'Signed: Accepted By (Production Head)'],
    ['prod', t('09', '16:55'), 'JCR created'], ['prod', t('09', '17:20'), 'Signed: Submitted By (Production Head)'], ['qa', t('10', '11:02'), 'Signed: Verified By (QA Engineer)'], ['stores', t('10', '15:30'), 'Signed: Received By (Stores / Project Manager)'],
  ].map(([r, ts, action]) => ({ ts, role: r, by: d.users[r], action, detail: '' }));
  // The order from the brief, as a draft to walk through
  const b = blankOrder(Object.assign({}, base, { no: 'IJWO-2517-0042', createdOn: '2026-12-12', priority: 'Urgent', releaseWeek: 'WW50', plannedStart: '2026-12-14', target: '2026-12-28' }));
  b.items = [
    blankItem({ code: '2517-CCR-01-00-00-007', desc: 'GEAR BOX PLATE-2', drg: '2517-CCR-01-00-00-007', reqDate: '2026-12-22', qty: '1', wt: '2268', hrs: '' }),
    blankItem({ code: '2517-CCR-01-00-00-006', desc: 'GEAR BOX PLATE-1', drg: '2517-CCR-01-00-00-006', reqDate: '2026-12-22', qty: '1', wt: '1687', hrs: '' }),
    blankItem({ code: '2517-CCR-01-02-00-042', desc: 'ANGLE PLATE', drg: '2517-CCR-01-02-00-042', reqDate: '2026-12-24', qty: '4', wt: '358', hrs: '' }),
    blankItem({ code: '2517-CCR-01-02-00-025', desc: 'SQ BLOCK', drg: '2517-CCR-01-02-00-025', reqDate: '2026-12-24', qty: '4', wt: '250', hrs: '' }),
  ];
  b.log = [{ ts: new Date().toISOString(), role: 'ppc', by: d.users.ppc, action: 'Created', detail: '' }];
  d.orders.push(b, a);
  return d;
}

function status(o) {
  const s = o.sign, j = o.jcr;
  if (j && j.sign.received) return ['Closed', 'closed'];
  if (j && j.sign.verified) return ['QA verified – awaiting Stores', 'qa'];
  if (j && j.sign.submitted) return ['JCR submitted – awaiting QA', 'jcr'];
  if (s.accepted) return [j ? 'In production – JCR draft' : 'In production', 'prod'];
  if (s.approved) return ['Issued – awaiting shop acceptance', 'issued'];
  if (s.reviewed) return ['Awaiting VP approval', 'rev'];
  if (s.prepared) return ['Awaiting engg review', 'prep'];
  return ['Draft', 'draft'];
}
const isClosed = o => !!(o.jcr && o.jcr.sign.received);
const isOverdue = o => !isClosed(o) && o.target && o.target < today();
const locked = o => !!o.sign.prepared;
const jLocked = o => !o.jcr || !!o.jcr.sign.submitted;

/* ---------------- document builders (PO layout) ---------------- */
function firstHead(title) {
  return `<div class="co-head"><img class="co-logo" src="${LOGO}" alt=""><div><div class="co-name">${CO.name}</div><div class="co-sub">${CO.sub}</div><div class="co-addr">${CO.addr}</div><div class="co-gst">GSTIN : ${CO.gstin}</div></div></div><div class="doc-title">${esc(title)}</div>`;
}
function contHead(title) { return `<div class="cont-head"><img class="cont-logo" src="${LOGO}" alt=""><div class="cont-title">${esc(title)}</div></div><div class="cont-rule"></div>`; }
const kv = rows => `<table class="kv">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v || ''}</td></tr>`).join('')}</table>`;
const deliverTo = `<div class="shipto"><b>Deliver-To Address (on completion):</b><div class="muted">Company</div><b>YOGIJI DIGI LIMITED</b><br>STORES - UNIT 2 - NANGLA<br>43//9/2/1/1,43//MIN,2/1,41//15/2,16,25,<br>42//5,43//1 MIN..<br>DUDHOLA NANGLA BHIKU ROAD, NANGLA BHIKU<br>121102 PALWAL<br><b>GSTIN:</b>&nbsp;&nbsp;&nbsp; ${CO.gstin}</div>`;

function orderMeta(o) {
  return `<table class="meta"><tr>
    <td><div class="cap">Executing Department</div><div class="addr">${esc(o.shop)}<br>Yogiji Digi Limited<br>Nangla Bhiku, 121102 Palwal, Haryana</div></td>
    <td>${kv([['Job Work Order:', esc(o.no)], ['Created on:', fd(o.createdOn)], ['SAP Prod. Order:', esc(o.sapNo)], ['Project / Equip.:', esc([o.project, o.equipment].filter(Boolean).join(' – '))], ['Priority / Rel. Wk:', esc([o.releaseWeek, o.priority].filter(Boolean).join(' / '))], ['Target Completion:', fd(o.target)]])}</td>
  </tr><tr>
    <td class="lowbox">${kv([['Production Head :', esc(o.prodHead)], ['Kind Attention:', esc(o.attn)], ['Drawing Pkg Ref:', esc(o.drgPkg)], ['Contact No:', esc(o.contact)], ['Email Id:', esc(o.email)]])}</td>
    <td>${kv([['Amendment Date:', fd(o.amendDate) || (o.amendNo !== '00' ? '' : '—')], ['Amendment_Number:', esc(o.amendNo)], ['WBS Element:', esc(o.wbs)], ['Planned Start:', fd(o.plannedStart)], ['Remark:', esc(o.remark)]])}</td>
  </tr></table>${deliverTo}`;
}
const COLS_O = '<colgroup><col style="width:6%"><col style="width:13%"><col style="width:23%"><col style="width:10%"><col style="width:9%"><col style="width:11%"><col style="width:9%"><col style="width:19%"></colgroup>';
const HEAD_O = '<tr><th>Item</th><th>ID</th><th>Description</th><th>Req. Date</th><th>Qty.</th><th>Est. Wt (kg)</th><th>Est. Hrs</th><th>Work Centre</th></tr>';
function orderItem(o, it, i) {
  const ops = it.ops || o.operations;
  return `<table class="it">${COLS_O}${i === 0 ? HEAD_O : ''}
  <tr><td>${(i + 1) * 10}</td><td class="id">${esc(it.code)}</td><td>${esc(it.desc)}</td><td>${fd(it.reqDate)}</td><td class="r">${esc(fmtN(num(it.qty), 3))}<br>${esc(it.uom)}</td><td class="r">${it.wt ? fmtN(num(it.wt), 2) : ''}</td><td class="r">${esc(it.hrs)}</td><td>${esc(it.wc)}</td></tr>
  <tr class="tx"><td colspan="2" class="txl">Inspection:</td><td colspan="6" class="c">${esc(it.insp)}</td></tr>
  <tr><td class="gap"></td><td colspan="7" class="sub">
    <div><span class="h pad">Material Issue Ref:</span> ${esc(it.issue)}</div>
    <div><span class="h">Raw Material / Heat No:</span></div>
    <div class="h">Drawing Number &amp; WBS Element:${esc(o.wbs)}</div>
    <div>AS PER DRG NO- ${esc(it.drg || it.code)}${it.rev !== '' ? ' REV-' + esc(it.rev) : ''}</div>
    <div>${esc(o.project)} FOR ${esc(o.equipment)}</div>
    <div><span class="h">Operations Required :</span> ${esc(ops)}</div>
  </td></tr></table>`;
}
function signRow(steps, sign) {
  return `<table class="sign"><tr>${steps.map(([k, , label]) => {
    const s = sign[k];
    return `<td><div class="sg">${s ? `<div class="stamp">DIGITALLY SIGNED<br>${esc(fts(s.ts))}</div>` : ''}</div><div class="sl">${esc(label.replace(/ \(.*\)$/, ''))}</div><div class="sn">${s ? esc(s.name) : '&nbsp;'}</div><div class="st2">${esc(label.match(/\((.*)\)/)?.[1] || '')}</div></td>`;
  }).join('')}</tr></table>`;
}
function orderEnd(o) {
  const qty = o.items.reduce((a, it) => a + num(it.qty), 0), wt = o.items.reduce((a, it) => a + num(it.wt), 0), hrs = o.items.reduce((a, it) => a + num(it.hrs), 0);
  return `<div class="endbox"><table class="sum"><tr>
    <td style="width:52%;padding-right:2mm"><table class="st"><tr><th>Work Summary (Description)</th><th>Value</th><th class="u"></th></tr>
      <tr><td>Total Line Items</td><td class="r">${o.items.length}</td><td></td></tr>
      <tr><td>Total Quantity</td><td class="r">${fmtN(qty, 3)}</td><td>NOS</td></tr>
      <tr><td>Total Est. Weight</td><td class="r">${fmtN(wt, 2)}</td><td>KG</td></tr>
      <tr><td>Total Est. Man-Hours</td><td class="r">${hrs ? fmtN(hrs, 1) : ''}</td><td>HRS</td></tr></table></td>
    <td><table class="st"><tr><th>Planning</th><th></th></tr>
      <tr><td>Release Week</td><td class="r">${esc(o.releaseWeek)}</td></tr>
      <tr><td>Priority</td><td class="r">${esc(o.priority)}</td></tr>
      <tr><td>Planned Start</td><td class="r">${fd(o.plannedStart)}</td></tr>
      <tr><td>Target Completion</td><td class="r">${fd(o.target)}</td></tr>
      <tr><td><b>Status</b></td><td class="r"><b>${esc(status(o)[0])}</b></td></tr></table></td>
  </tr></table>
  <div class="terms"><div><b>Total Weight In Words:</b> ${esc(words(Math.round(wt)))} Kilograms only</div>
  <div><b>Special Instructions / Operations Required:</b> ${esc(o.operations)}</div>
  <div><b>Notes:</b></div><div class="notes">${esc(o.notes)}</div></div>
  ${signRow(OSTEPS, o.sign)}</div>`;
}
function orderBlocks(o) {
  const b = [orderMeta(o)];
  if (!o.items.length) b.push(`<table class="it">${COLS_O}${HEAD_O}<tr><td colspan="8" class="c muted">No items added</td></tr></table>`);
  o.items.forEach((it, i) => b.push(orderItem(o, it, i)));
  b.push(orderEnd(o));
  return b;
}

function variance(o) {
  const j = o.jcr; if (!j || !j.completionDate || !o.target) return '';
  const d = days(o.target, j.completionDate);
  return d <= 0 ? `${d} Day${Math.abs(d) === 1 ? '' : 's'} (On Time)` : `+${d} Day${d === 1 ? '' : 's'} (Delayed)`;
}
function jcrMeta(o) {
  const j = o.jcr;
  return `<table class="meta"><tr>
    <td><div class="cap">Linked Job Work Order</div><div class="addr">${esc(o.no)}${o.sapNo ? ' / SAP ' + esc(o.sapNo) : ''}<br>${esc(o.project)} – ${esc(o.equipment)}<br>${esc(o.shop)}</div></td>
    <td>${kv([['JCR Number:', esc(j.no)], ['Report Date:', fd(j.completionDate)], ['Scheduled Date:', fd(o.target)], ['Actual Date:', fd(j.completionDate)], ['Schedule Variance:', esc(variance(o))], ['Status:', esc(status(o)[0])]])}</td>
  </tr><tr>
    <td class="lowbox">${kv([['Production Head :', esc(o.prodHead)], ['WBS Element:', esc(o.wbs)], ['Drawing Pkg Ref:', esc(o.drgPkg)], ['IJWO Amendment:', esc(o.amendNo)]])}</td>
    <td>${kv([['SAP Prod. Order:', esc(o.sapNo)], ['SAP Confirmation:', esc(j.confDoc)], ['SAP GR Doc:', esc(j.grDoc)], ['Remark:', esc(j.notes)]])}</td>
  </tr></table><div style="height:4mm"></div>`;
}
const COLS_J = '<colgroup><col style="width:6%"><col style="width:14%"><col style="width:24%"><col style="width:10%"><col style="width:13%"><col style="width:12%"><col style="width:9%"><col style="width:12%"></colgroup>';
const HEAD_J = '<tr><th>Item</th><th>Part / Drawing No.</th><th>Description</th><th>Ordered Qty</th><th>Completed &amp; Accepted</th><th>Rejected / Rework</th><th>Actual Hrs</th><th>Line Status</th></tr>';
function jcrItem(o, it, i) {
  const r = o.jcr.items[i] || {};
  const ord = num(it.qty), done = num(r.done);
  const st = r.done === '' || r.done == null ? 'Pending' : done >= ord ? 'Complete' : 'Partial';
  return `<table class="it">${COLS_J}${i === 0 ? HEAD_J : ''}
  <tr><td>${(i + 1) * 10}</td><td class="id">${esc(it.drg || it.code)}</td><td>${esc(it.desc)}</td><td class="r">${fmtN(ord, 3)} ${esc(it.uom)}</td><td class="r">${r.done !== '' && r.done != null ? fmtN(done, 3) : ''}</td><td class="r">${esc(r.rej)}</td><td class="r">${esc(r.hrs)}</td><td>${st}</td></tr>
  <tr><td class="gap"></td><td colspan="7" class="sub">
    <div><span class="h">Remarks / Heat No. / Inspection Ref:</span> ${esc(r.remarks)}</div>
    <div class="h">Drawing Number &amp; WBS Element:${esc(o.wbs)}</div>
    <div>AS PER DRG NO- ${esc(it.drg || it.code)} &nbsp; | &nbsp; Est. Hrs: ${esc(it.hrs) || '—'} &nbsp; | &nbsp; Req. Date: ${fd(it.reqDate)}</div>
  </td></tr></table>`;
}
function jcrEnd(o) {
  const j = o.jcr;
  const ord = o.items.reduce((a, it) => a + num(it.qty), 0);
  const done = j.items.reduce((a, r) => a + num(r.done), 0), rej = j.items.reduce((a, r) => a + num(r.rej), 0);
  const hrsE = o.items.reduce((a, it) => a + num(it.hrs), 0), hrsA = j.items.reduce((a, r) => a + num(r.hrs), 0);
  return `<div class="endbox"><table class="sum"><tr>
    <td style="width:52%;padding-right:2mm"><table class="st"><tr><th>Completion Summary</th><th>Value</th></tr>
      <tr><td>Total Ordered Qty</td><td class="r">${fmtN(ord, 3)}</td></tr>
      <tr><td>Completed &amp; Accepted Qty</td><td class="r">${fmtN(done, 3)}</td></tr>
      <tr><td>Rejected / Rework Qty</td><td class="r">${fmtN(rej, 3)}</td></tr>
      <tr><td><b>Completion %</b></td><td class="r"><b>${ord ? fmtN(done / ord * 100, 1) : 0} %</b></td></tr></table></td>
    <td><table class="st"><tr><th>Schedule &amp; Hours</th><th></th></tr>
      <tr><td>Scheduled Date</td><td class="r">${fd(o.target)}</td></tr>
      <tr><td>Actual Date</td><td class="r">${fd(j.completionDate)}</td></tr>
      <tr><td>Schedule Variance</td><td class="r">${esc(variance(o))}</td></tr>
      <tr><td>Man-Hours (Est. / Actual)</td><td class="r">${hrsE ? fmtN(hrsE, 1) : '—'} / ${hrsA ? fmtN(hrsA, 1) : '—'}</td></tr></table></td>
  </tr></table>
  <div class="secttl">Online Sign-Off &amp; SAP Posting Log:</div>
  <table class="log"><tr><th style="width:24%">Stage</th><th style="width:18%">Signed By</th><th>Confirmation</th><th style="width:17%">Timestamp</th></tr>
  ${JSTEPS.map(([k, , label, txt]) => { const s = j.sign[k]; return `<tr><td><b>${esc(label)}</b></td><td>${s ? esc(s.name) : ''}</td><td>${esc(txt)}${k === 'received' && j.grDoc ? ' GR Doc: ' + esc(j.grDoc) : ''}</td><td>${s ? esc(fts(s.ts)) : 'Pending'}</td></tr>`; }).join('')}
  </table>
  ${signRow(JSTEPS.concat([['__', '', 'Closed By (PPC/PM)']]), Object.assign({}, j.sign, j.sign.received ? { __: o.sign.prepared && { name: o.sign.prepared.name, ts: j.sign.received.ts } } : {}))}</div>`;
}
function jcrBlocks(o) {
  const b = [jcrMeta(o)];
  o.items.forEach((it, i) => b.push(jcrItem(o, it, i)));
  b.push(jcrEnd(o));
  return b;
}

/* Paginate blocks into fixed A4 sheets, exactly as printed */
function paginate(root, blocks, title, foot) {
  root.innerHTML = '';
  const pages = []; let body;
  const newPage = () => {
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = (pages.length ? contHead(title) : firstHead(title)) + `<div class="sheet-body"></div><div class="sheet-foot">${esc(foot)}<span class="pg"></span></div>`;
    root.appendChild(s); pages.push(s); body = s.querySelector('.sheet-body');
  };
  newPage();
  const tmp = document.createElement('div');
  for (const html of blocks) {
    tmp.innerHTML = html.trim();
    const nodes = [...tmp.childNodes];
    nodes.forEach(n => body.appendChild(n));
    if (body.scrollHeight > body.clientHeight + 1 && body.childNodes.length > nodes.length) {
      nodes.forEach(n => body.removeChild(n)); newPage(); nodes.forEach(n => body.appendChild(n));
    }
  }
  pages.forEach((p, i) => { p.querySelector('.pg').innerHTML = `<b>Page:</b> ${i + 1}/${pages.length}`; });
}
function docFor(o, which) {
  if (which === 'jcr' && o.jcr) return { blocks: jcrBlocks(o), title: 'Job Completion Report: ' + o.jcr.no, foot: 'This Report Closes Job Work Order ' + o.no + ' Only After All Sign-Offs.' };
  return { blocks: orderBlocks(o), title: 'Internal Job Work Order: ' + o.no, foot: 'Please Mention Our Job Work Order Number In Your Job Completion Report.' };
}

/* number to words (Indian system) */
function words(n) {
  if (!n) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  const parts = []; const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (cr) parts.push(three(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (n) parts.push(three(n));
  return parts.join(' ');
}

/* ---------------- views ---------------- */
const view = $('#view');
function cur() { return db.orders.find(o => o.id === curId); }

function renderDash() {
  curId = null;
  const os = db.orders;
  const k = {
    all: os.length,
    draft: os.filter(o => !o.sign.approved).length,
    issued: os.filter(o => o.sign.approved && !o.sign.accepted).length,
    prod: os.filter(o => o.sign.accepted && !(o.jcr && o.jcr.sign.submitted)).length,
    jcr: os.filter(o => o.jcr && o.jcr.sign.submitted && !o.jcr.sign.received).length,
    late: os.filter(isOverdue).length,
    closed: os.filter(isClosed).length,
  };
  const match = o => {
    if (filter === 'draft' && o.sign.approved) return false;
    if (filter === 'issued' && !(o.sign.approved && !o.sign.accepted)) return false;
    if (filter === 'prod' && !(o.sign.accepted && !(o.jcr && o.jcr.sign.submitted))) return false;
    if (filter === 'jcr' && !(o.jcr && o.jcr.sign.submitted && !o.jcr.sign.received)) return false;
    if (filter === 'late' && !isOverdue(o)) return false;
    if (filter === 'closed' && !isClosed(o)) return false;
    if (q) { const s = (o.no + ' ' + o.project + ' ' + o.equipment + ' ' + o.sapNo + ' ' + o.items.map(i => i.code + ' ' + i.desc).join(' ')).toLowerCase(); if (!s.includes(q.toLowerCase())) return false; }
    return true;
  };
  const list = os.filter(match).sort((a, b) => b.createdOn.localeCompare(a.createdOn) || b.no.localeCompare(a.no));
  const kpi = (key, n, l, cls = '') => `<div class="kpi ${cls} ${filter === key ? 'on' : ''}" data-act="filter" data-v="${key}"><div class="n">${n}</div><div class="l">${l}</div></div>`;
  view.innerHTML = `
  <section class="hero"><h1>Every machine starts with an order, and ends with a report.</h1>
    <p>Project managers issue an Internal Job Work Order to the shop, exactly like a Purchase Order to a vendor. The shop accepts it, makes the parts, and closes it with a Job Completion Report that QA and Stores sign off. Every step is signed, timestamped and logged.</p>
    <div class="flow"><span>PPC prepares</span><i>→</i><span>Engg reviews</span><i>→</i><span>VP approves</span><i>→</i><span>Production accepts</span><i>→</i><span>Shop submits JCR</span><i>→</i><span>QA verifies</span><i>→</i><span>Stores receives (SAP GR)</span></div></section>
  <div class="dash">
    <div class="kpis">${kpi('draft', k.draft, 'Awaiting approval')}${kpi('issued', k.issued, 'Awaiting shop acceptance')}${kpi('prod', k.prod, 'In production')}${kpi('jcr', k.jcr, 'JCR awaiting sign-off')}${kpi('late', k.late, 'Overdue', 'warn')}${kpi('closed', k.closed, 'Closed')}</div>
    <div class="card"><div class="card-h"><h2>Job Work Orders ${filter !== 'all' ? `<button class="ghost" data-act="filter" data-v="all" style="margin-left:8px;font-size:12px">Show all</button>` : ''}</h2>
      <input id="q" placeholder="Search order, project, drawing no…" value="${esc(q)}"><button class="primary" data-act="new">+ New Job Work Order</button></div>
      ${list.length ? `<table class="list"><tr><th>Order No.</th><th>Project / Equipment</th><th>Shop</th><th>Items</th><th>Created</th><th>Target</th><th>Status</th><th>Waiting on</th></tr>
      ${list.map(o => { const [st, cls] = status(o); return `<tr class="row" data-act="open" data-id="${o.id}"><td class="mono">${esc(o.no)}</td><td>${esc(o.project)} – ${esc(o.equipment)}</td><td>${esc(o.shop.split('(')[0])}</td><td>${o.items.length}</td><td>${fd(o.createdOn)}</td><td class="${isOverdue(o) ? 'late' : ''}">${fd(o.target)}${isOverdue(o) ? ' ⚠' : ''}</td><td><span class="chip ${cls}">${esc(st)}</span></td><td>${esc(waitingOn(o))}</td></tr>`; }).join('')}</table>`
      : `<div class="empty">No job work orders here.</div>`}
    </div>
  </div>`;
  const qi = $('#q'); qi.addEventListener('input', () => { q = qi.value; const pos = qi.selectionStart; renderDash(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
}
function nextStep(o) {
  for (const s of OSTEPS) if (!o.sign[s[0]]) return { list: 'order', step: s };
  if (!o.jcr) return { list: 'jcr-create', step: [null, 'prod', 'Create Job Completion Report'] };
  for (const s of JSTEPS) if (!o.jcr.sign[s[0]]) return { list: 'jcr', step: s };
  return null;
}
function waitingOn(o) { const n = nextStep(o); return n ? userName(n.step[1]) + ' (' + ROLES[n.step[1]] + ')' : '—'; }

const F = (o, k, label, opt = {}) => {
  const dis = opt.ro || locked(o) ? 'disabled' : '';
  const cls = 'f' + (opt.full ? ' full' : '');
  if (opt.ta) return `<div class="${cls}"><label>${label}</label><textarea data-k="${k}" ${dis}>${esc(o[k])}</textarea></div>`;
  if (opt.sel) return `<div class="${cls}"><label>${label}</label><select data-k="${k}" ${dis}>${opt.sel.map(v => `<option ${o[k] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
  return `<div class="${cls}"><label>${label}</label><input data-k="${k}" type="${opt.type || 'text'}" value="${esc(o[k])}" ${dis}></div>`;
};
function itemsForm(o) {
  const dis = locked(o) ? 'disabled' : '';
  const I = (i, k, label, type = 'text') => `<div><label>${label}</label><input data-i="${i}" data-ik="${k}" type="${type}" value="${esc(o.items[i][k])}" ${dis}></div>`;
  return o.items.map((it, i) => `<div class="itm"><div class="itm-h">Item ${(i + 1) * 10}<span class="sp"></span>${locked(o) ? '' : `<button class="x" title="Move up" data-act="up" data-i="${i}">↑</button><button class="x" title="Remove" data-act="delitem" data-i="${i}">✕</button>`}</div>
    <div class="itm-g">${I(i, 'code', 'Part code / ID')}${I(i, 'desc', 'Description')}${I(i, 'reqDate', 'Req. date', 'date')}${I(i, 'qty', 'Qty')}${I(i, 'uom', 'UOM')}</div>
    <div class="itm-g2">${I(i, 'drg', 'Drawing no.')}${I(i, 'rev', 'Rev')}${I(i, 'wt', 'Est. wt (kg)')}${I(i, 'hrs', 'Est. hrs')}${I(i, 'wc', 'Work centre')}</div>
    <div class="itm-g3">${I(i, 'ops', 'Operations (blank = order default)')}${I(i, 'issue', 'Material issue ref')}</div>
    <div class="itm-g3">${I(i, 'insp', 'Inspection required')}</div></div>`).join('')
    + (locked(o) ? '' : `<button data-act="additem">+ Add item</button> <button data-act="paste">Paste from SAP list…</button>`);
}
function stepsHTML(o, steps, signs, listName) {
  const n = nextStep(o);
  return `<div class="steps">${steps.map(([k, r, label, txt], idx) => {
    const s = signs[k]; const isNext = n && n.list === listName && n.step[0] === k;
    return `<div class="step ${s ? 'done' : ''} ${isNext ? 'next' : ''}"><div class="dot">${s ? '✓' : idx + 1}</div><div class="tx"><b>${esc(label)}</b><small>${s ? esc(s.name) + ' · ' + esc(fts(s.ts)) : esc(txt) + ' — ' + esc(userName(r))}</small></div>
      ${!s && isNext ? `<button class="ok" data-act="sign" data-list="${listName}" data-k="${k}" ${db.acting !== r ? `disabled title="Switch 'Acting as' to ${ROLES[r]}"` : ''}>Sign</button>` : ''}</div>`;
  }).join('')}</div>`;
}
function jcrForm(o) {
  const j = o.jcr; const dis = jLocked(o) ? 'disabled' : '';
  const J = (k, label, type = 'text') => `<div class="f"><label>${label}</label><input data-jf="${k}" type="${type}" value="${esc(j[k])}" ${dis}></div>`;
  return `<div class="sec"><h3>Completion</h3>${jLocked(o) ? `<div class="lockmsg">Submitted — locked. QA and Stores sign below.</div>` : ''}<div class="g2">${J('completionDate', 'Actual completion date', 'date')}${J('confDoc', 'SAP confirmation no. (CO11N)')}${J('grDoc', 'SAP GR doc (MIGO / CO15)')}${J('notes', 'Remark')}</div>
    <div class="hint" style="margin-top:6px">Schedule variance: <b>${esc(variance(o)) || '—'}</b></div></div>
  <div class="sec"><h3>Item results</h3>${o.items.map((it, i) => { const r = j.items[i]; const X = (k, l) => `<div><label>${l}</label><input data-j="${i}" data-jk="${k}" value="${esc(r[k])}" ${dis}></div>`;
    return `<div class="itm"><div class="itm-h">Item ${(i + 1) * 10} · ${esc(it.code)} · ${esc(it.desc)} · ordered ${esc(it.qty)} ${esc(it.uom)}</div><div class="itm-g" style="grid-template-columns:1fr 1fr 1fr">${X('done', 'Completed & accepted')}${X('rej', 'Rejected / rework')}${X('hrs', 'Actual hrs')}</div><div class="itm-g3" style="grid-template-columns:1fr">${X('remarks', 'Remarks / Heat no. / Inspection ref')}</div></div>`; }).join('')}</div>
  <div class="sec"><h3>Sign-off</h3>${stepsHTML(o, JSTEPS, j.sign, 'jcr')}</div>`;
}
function renderEditor() {
  const o = cur(); if (!o) return renderDash();
  if (tab === 'jcr' && !o.jcr) tab = 'order';
  const [st, cls] = status(o);
  const canJcr = o.sign.accepted && !o.jcr;
  view.innerHTML = `<div class="ed"><div class="ed-form">
    <div class="ed-bar"><div class="t"><button data-act="dash">←</button><h2 class="mono">${esc(o.no)}</h2><span class="chip ${cls}">${esc(st)}</span></div>
      <div class="t" style="margin-top:8px;gap:6px;flex-wrap:wrap"><button class="primary" data-act="print">Print / Export PDF</button>
        ${canJcr ? `<button data-act="mkjcr" ${db.acting !== 'prod' ? 'disabled title="Production Head creates the JCR"' : ''}>Create Job Completion Report</button>` : ''}
        ${locked(o) && !o.jcr ? `<button data-act="reopen">${o.sign.approved ? 'Amend order' : 'Withdraw to draft'}</button>` : ''}
        <button data-act="dup">Duplicate</button>${!o.sign.approved ? '<button data-act="del">Delete</button>' : ''}</div>
      <div class="tabs"><button class="${tab === 'order' ? 'on' : ''}" data-act="tab" data-v="order">Job Work Order</button><button class="${tab === 'jcr' ? 'on' : ''}" data-act="tab" data-v="jcr" ${o.jcr ? '' : 'disabled'}>Job Completion Report</button><button class="${tab === 'log' ? 'on' : ''}" data-act="tab" data-v="log">Audit log (${o.log.length})</button></div></div>
    ${tab === 'order' ? `
    <div class="sec">${locked(o) ? `<div class="lockmsg">Locked after signing. ${o.jcr ? '' : 'Use “' + (o.sign.approved ? 'Amend order' : 'Withdraw to draft') + '” to change it; that clears signatures and is logged.'}</div>` : ''}
      <h3>Order</h3><div class="g2">${F(o, 'no', 'Job Work Order no.', { ro: true })}${F(o, 'sapNo', 'SAP production order no.')}${F(o, 'project', 'Project')}${F(o, 'equipment', 'Project / equipment name')}${F(o, 'wbs', 'WBS element')}${F(o, 'drgPkg', 'Drawing package ref')}${F(o, 'createdOn', 'Created on', { type: 'date' })}${F(o, 'priority', 'Priority', { sel: ['Normal', 'Urgent', 'Critical'] })}${F(o, 'releaseWeek', 'Release week')}${F(o, 'plannedStart', 'Planned start', { type: 'date' })}${F(o, 'target', 'Target completion', { type: 'date' })}${F(o, 'remark', 'Remark')}</div></div>
    <div class="sec"><h3>Executing department</h3><div class="g2">${F(o, 'shop', 'Assigned shop / unit', { full: true })}${F(o, 'prodHead', 'Production head')}${F(o, 'attn', 'Kind attention')}${F(o, 'contact', 'Contact no.')}${F(o, 'email', 'Email')}</div></div>
    <div class="sec"><h3>Scope of in-house manufacturing <span class="sp"></span>${o.items.length} items</h3>${itemsForm(o)}</div>
    <div class="sec"><h3>Instructions</h3><div class="g2">${F(o, 'operations', 'Special instructions / operations required', { ta: true, full: true })}${F(o, 'notes', 'Notes', { ta: true, full: true })}</div></div>
    <div class="sec"><h3>Approvals (digital sign)</h3>${stepsHTML(o, OSTEPS, o.sign, 'order')}<div class="hint" style="margin-top:8px">Each step can only be signed by its role. Change “Acting as” at the top to demo the flow.</div></div>`
    : tab === 'jcr' ? jcrForm(o)
    : `<div class="sec"><h3>Audit log</h3><div class="logl">${o.log.slice().reverse().map(l => `<div><b>${esc(l.action)}</b>${l.detail ? ' — ' + esc(l.detail) : ''}<br><span>${esc(fts(l.ts))} · ${esc(l.by)} (${esc(ROLES[l.role] || l.role)})</span></div>`).join('')}</div></div>`}
  </div>
  <div class="ed-prev"><div class="zoombar"><button data-act="zoom" data-v="-">−</button><button data-act="zoom" data-v="0">${Math.round(zoom * 100)}%</button><button data-act="zoom" data-v="+">+</button></div><div class="prev-root" style="zoom:${zoom}"></div></div></div>`;
  renderPreview();
}
let pvT;
function renderPreview() {
  const o = cur(); const root = $('.prev-root'); if (!o || !root) return;
  const d = docFor(o, tab === 'jcr' ? 'jcr' : 'order');
  paginate(root, d.blocks, d.title, d.foot);
}
const schedulePreview = () => { clearTimeout(pvT); pvT = setTimeout(renderPreview, 120); };

/* ---------------- actions ---------------- */
let editT, dirty = new Set();
function noteEdit(o, field) { dirty.add(field); clearTimeout(editT); editT = setTimeout(() => { if (dirty.size) { log(o, 'Edited', [...dirty].join(', ')); dirty.clear(); save(); } }, 2500); }

view.addEventListener('input', e => {
  const t = e.target, o = cur(); if (!o) return;
  if (t.dataset.k) {
    o[t.dataset.k] = t.value;
    if (t.dataset.k === 'project' && !locked(o)) { o.no = nextNo(o.project, o.id); const n = view.querySelector('[data-k="no"]'); if (n) n.value = o.no; $('.ed-bar h2').textContent = o.no; }
    noteEdit(o, t.dataset.k);
  } else if (t.dataset.ik) { o.items[+t.dataset.i][t.dataset.ik] = t.value; noteEdit(o, 'item ' + (+t.dataset.i + 1) * 10 + ' ' + t.dataset.ik); }
  else if (t.dataset.jf) { o.jcr[t.dataset.jf] = t.value; noteEdit(o, 'JCR ' + t.dataset.jf); }
  else if (t.dataset.jk) { o.jcr.items[+t.dataset.j][t.dataset.jk] = t.value; noteEdit(o, 'JCR item ' + (+t.dataset.j + 1) * 10 + ' ' + t.dataset.jk); }
  else return;
  save(); schedulePreview();
});

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const act = b.dataset.act, o = cur();
  const A = {
    dash: () => { tab = 'order'; renderDash(); },
    filter: () => { filter = b.dataset.v; renderDash(); },
    open: () => { curId = b.dataset.id; tab = 'order'; renderEditor(); },
    new: () => {
      const last = db.orders[0];
      const n = blankOrder({ project: last ? last.project : '', equipment: last ? last.equipment : '', wbs: last ? last.wbs : '', drgPkg: last ? last.drgPkg : '', operations: last ? last.operations : '' });
      n.no = nextNo(n.project); n.items = [blankItem()];
      db.orders.unshift(n); curId = n.id; tab = 'order'; log(n, 'Created'); save(); renderEditor(); toast('New job work order ' + n.no);
    },
    dup: () => {
      const n = blankOrder(JSON.parse(JSON.stringify({ project: o.project, equipment: o.equipment, wbs: o.wbs, drgPkg: o.drgPkg, shop: o.shop, prodHead: o.prodHead, attn: o.attn, contact: o.contact, email: o.email, operations: o.operations, notes: o.notes, priority: o.priority, items: o.items })));
      n.no = nextNo(n.project); db.orders.unshift(n); log(n, 'Created', 'Duplicated from ' + o.no); curId = n.id; save(); renderEditor(); toast('Duplicated as ' + n.no);
    },
    del: () => { if (!confirm('Delete ' + o.no + '? This cannot be undone.')) return; db.orders = db.orders.filter(x => x !== o); save(); renderDash(); toast('Deleted'); },
    tab: () => { tab = b.dataset.v; renderEditor(); },
    zoom: () => { const v = b.dataset.v; zoom = v === '+' ? Math.min(1.5, zoom + .1) : v === '-' ? Math.max(.4, zoom - .1) : .8; renderEditor(); },
    additem: () => { o.items.push(blankItem({ reqDate: o.target })); log(o, 'Item added', 'Item ' + o.items.length * 10); save(); renderEditor(); },
    delitem: () => { const it = o.items.splice(+b.dataset.i, 1)[0]; log(o, 'Item removed', it.code + ' ' + it.desc); save(); renderEditor(); },
    up: () => { const i = +b.dataset.i; if (!i) return; [o.items[i - 1], o.items[i]] = [o.items[i], o.items[i - 1]]; save(); renderEditor(); },
    paste: () => pasteDialog(o),
    sign: () => doSign(o, b.dataset.list, b.dataset.k),
    reopen: () => {
      const amend = !!o.sign.approved;
      if (!confirm(amend ? 'Amend ' + o.no + '? Amendment number goes up and all approvals must be signed again.' : 'Withdraw ' + o.no + ' to draft? Signatures are cleared.')) return;
      if (amend) { o.amendNo = pad(num(o.amendNo) + 1); o.amendDate = today(); }
      o.sign = {}; log(o, amend ? 'Amended' : 'Withdrawn to draft', amend ? 'Amendment ' + o.amendNo : ''); save(); renderEditor();
    },
    mkjcr: () => {
      o.jcr = { no: o.no.replace('IJWO', 'JCR'), completionDate: today(), grDoc: '', confDoc: '', notes: '', items: o.items.map(it => ({ done: it.qty, rej: '0', hrs: '', remarks: '' })), sign: {} };
      log(o, 'JCR created', o.jcr.no); save(); tab = 'jcr'; renderEditor();
    },
    print: () => doPrint(),
    users: () => usersDialog(),
    backup: () => {
      const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'yd-jobwork-backup-' + today() + '.json'; a.click(); URL.revokeObjectURL(a.href);
    },
  };
  if (A[act]) A[act]();
});

function doSign(o, listName, key) {
  const steps = listName === 'jcr' ? JSTEPS : OSTEPS, signs = listName === 'jcr' ? o.jcr.sign : o.sign;
  const step = steps.find(s => s[0] === key);
  if (db.acting !== step[1]) return toast('Only ' + ROLES[step[1]] + ' can sign this step');
  if (listName === 'order' && key === 'prepared' && !o.items.length) return toast('Add at least one item first');
  if (listName === 'order' && key === 'prepared' && !o.target) return toast('Set a target completion date first');
  if (listName === 'jcr' && key === 'received' && !o.jcr.grDoc) return toast('Enter the SAP GR document number first');
  if (!confirm(step[2] + '\n\n' + step[3] + '\n\nSign as ' + userName(step[1]) + '?')) return;
  signs[key] = { name: userName(step[1]), role: step[1], ts: new Date().toISOString() };
  log(o, 'Signed: ' + step[2]); save(); renderEditor(); toast('Signed');
}

function doPrint() {
  const o = cur(); if (!o) return;
  const d = docFor(o, tab === 'jcr' ? 'jcr' : 'order');
  paginate($('#print-area'), d.blocks, d.title, d.foot);
  log(o, 'Printed / exported', d.title); save();
  const imgs = [...$('#print-area').querySelectorAll('img')];
  Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 50));
}
window.addEventListener('beforeprint', () => {
  const o = cur(); if (!o || $('#print-area').children.length) return;
  const d = docFor(o, tab === 'jcr' ? 'jcr' : 'order'); paginate($('#print-area'), d.blocks, d.title, d.foot);
});
window.addEventListener('afterprint', () => { if (!document.body.classList.contains('docmode')) $('#print-area').innerHTML = ''; });

/* ---------------- dialogs ---------------- */
const dlg = $('#dlg');
function pasteDialog(o) {
  dlg.innerHTML = `<div class="dlg-h">Paste items from SAP list</div><div class="dlg-b">
    <div class="hint">Copy rows from Excel / the SAP team's sheet and paste below. Expected columns (tab-separated):<br><b>LOE item · Project · Assembly · Drawing no. · Description · Weight · Qty</b></div>
    <textarea id="pastebox" style="min-height:200px;font-family:Consolas,monospace;font-size:12px" placeholder="810	2517	CAROUSEL COILER ROTAR ASSY	2517-CCR-01-02-00-048	BLOCK	76	2"></textarea></div>
    <div class="dlg-f"><button data-x="c">Cancel</button><button class="primary" data-x="ok">Add items</button></div>`;
  dlg.showModal();
  dlg.onclick = e => {
    const x = e.target.dataset.x; if (!x) return;
    if (x === 'ok') {
      const rows = $('#pastebox').value.split(/\r?\n/).map(r => r.split('\t').map(s => s.trim())).filter(r => r.length >= 5 && r[3]);
      if (!rows.length) return toast('No rows recognised');
      if (o.items.length === 1 && !o.items[0].code) o.items = [];
      rows.forEach(r => o.items.push(blankItem({ code: r[3], drg: r[3], desc: r[4], wt: r[5] || '', qty: r[6] || '1', reqDate: o.target })));
      if (!o.project && rows[0][1]) { o.project = rows[0][1]; o.no = nextNo(o.project, o.id); }
      if (!o.equipment && rows[0][2]) o.equipment = rows[0][2];
      log(o, 'Items imported', rows.length + ' rows pasted from SAP list'); save(); toast(rows.length + ' items added');
    }
    dlg.close(); renderEditor();
  };
}
function usersDialog() {
  dlg.innerHTML = `<div class="dlg-h">Users / signatories</div><div class="dlg-b">
    <div class="hint">Names printed on signatures. (Demo: no login yet — later this comes from company sign-in.)</div>
    ${Object.keys(ROLES).map(r => `<div class="f"><label>${ROLES[r]}</label><input data-u="${r}" value="${esc(db.users[r])}"></div>`).join('')}</div>
    <div class="dlg-f"><button data-x="c">Cancel</button><button class="primary" data-x="ok">Save</button></div>`;
  dlg.showModal();
  dlg.onclick = e => {
    const x = e.target.dataset.x; if (!x) return;
    if (x === 'ok') { dlg.querySelectorAll('[data-u]').forEach(i => { db.users[i.dataset.u] = i.value.trim() || ROLES[i.dataset.u]; }); save(); fillActing(); toast('Saved'); }
    dlg.close(); cur() ? renderEditor() : renderDash();
  };
}
$('#restore').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { const d = JSON.parse(t); if (!d.orders) throw new Error('bad file'); if (!confirm('Replace all data in this browser with ' + f.name + '?')) return; db = d; save(); fillActing(); renderDash(); toast('Restored'); })
    .catch(() => toast('Not a valid backup file')).finally(() => { e.target.value = ''; });
});

function fillActing() {
  const s = $('#acting');
  s.innerHTML = Object.keys(ROLES).map(r => `<option value="${r}" ${db.acting === r ? 'selected' : ''}>${esc(userName(r))} — ${ROLES[r]}</option>`).join('');
}
$('#acting').addEventListener('change', e => { db.acting = e.target.value; save(); cur() ? renderEditor() : renderDash(); });
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

new Image().src = LOGO;
fillActing();
/* #doc/IJWO-2517-0041 or #doc/IJWO-2517-0041/jcr opens just the printable document */
const m = location.hash.match(/^#doc\/([^/]+)(?:\/(jcr))?/);
const docOrder = m && db.orders.find(o => o.no === decodeURIComponent(m[1]));
if (docOrder) {
  document.body.classList.add('docmode');
  const d = docFor(docOrder, m[2] || 'order'); paginate($('#print-area'), d.blocks, d.title, d.foot);
} else renderDash();
