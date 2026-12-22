// مجلة إنجازات اللجنة الفنية — تُبنى لكل شهر من ملف «الإنجازات الشهرية (مشترك)» تلقائياً
// الحذف والإضافة والنصوص اليدوية تُحفظ داخل الملف نفسه (data.magazine) فتبقى مع كل شهر.
import { api } from "../api.js";
import { state, G, fileUrl, recordEditor } from "../store.js";
import { esc, $, $$, fmtDate, dayName, MONTHS_AR, toast, confirmBox, shrinkImage } from "../ui.js";
import { savePill } from "../kit.js";
import { T } from "../magazine_tpl.js";

const KIND = "shared_achievements";
const mLabel = (m) => { const [y, n] = (m || "").split("-"); return n ? `${MONTHS_AR[Number(n) - 1]} ${y}` : ""; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())).slice(0, 13);
const sub = (s, o) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => o[k] ?? "");
const FONT = "'IBM Plex Sans Arabic', Tahoma, sans-serif";

function ensureCss() {
  if (document.getElementById("mag-css")) return;
  const l = document.createElement("link"); l.id = "mag-css"; l.rel = "stylesheet"; l.href = "css/magazine.css"; document.head.appendChild(l);
}

// الأقسام (المجالات): مفتاحها في ملف الإنجازات الشهرية وعنوانها في المجلة
const DOMAINS = [
  { key: "books", title: "مجال الكتب والمناهج الدراسية", icon: "M12 6c-2-2-5-2.5-8-2v14c3-.5 6 0 8 2 2-2 5-2.5 8-2V4c-3-.5-6 0-8 2zM12 6v14" },
  { key: "teacher", title: "مجال المعلم والإنماء المهني", icon: "M3 4h18v12H3zM8 21l4-5 4 5" },
  { key: "activities", title: "مجال الأنشطة والمسابقات العلمية", icon: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" },
  { key: "exams", title: "مجال التقويم والامتحانات", icon: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4" },
];

const rowDate = (r) => (r.date ? `${dayName(r.date)}<br>${fmtDate(r.date)}` : "");
const filled = (arr) => (arr || []).filter((x) => (x.text || "").trim());

// ---- بناء صفحة بإطار المجلة
function shell(title, iconPath, body, n) {
  const head = sub(T.head, { TITLE: esc(title) }).replace(/<svg[^>]*>.*?<\/svg>/s, `<svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#102a52" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex: none"><path d="${iconPath}"/></svg>`);
  const head2 = title.length > 40 ? head.replace("font-size: 32px", "font-size: 23px").replace("line-height: 1.4", "line-height: 1.35") : head;
  return `<div dir="rtl" style="position: relative; width: 794px; height: 1123px; box-sizing: border-box; overflow: hidden; font-family: Amiri, ${FONT}; color: #15233d">${T.svg}
    <div style="position: relative; height: 100%; box-sizing: border-box; padding: 54px 58px 0; display: flex; flex-direction: column; gap: 22px">${head2}
    <main style="flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 18px; padding-bottom: 86px">${body}</main></div>${sub(T.foot, { N: String(n).padStart(2, "0") })}</div>`;
}

const TH = "background: #102a52; color: #ffffff; padding: 10px; border: 1px solid #3a5f9a; font-weight: 700";
const TD = "padding: 10px 12px; border: 1px solid #d5dce8; vertical-align: top";
const table = (cols, rows, fs = 16) => `<table style="width: 100%; border-collapse: collapse; font-size: ${fs}px; line-height: 1.7; font-family: ${FONT}"><thead><tr>${cols.map((c) => `<th scope="col" style="${TH}">${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r, i) => `<tr style="background: ${i % 2 ? "#ffffff" : "#f3ecd6"}">${r.map((c, j) => `<td style="${TD}; text-align: ${j === 0 ? "center" : "right"}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const note = (txt) => `<p style="margin: 0; font-family: ${FONT}; font-size: 15px; color: #5a6a84">${txt}</p>`;
const pill = (txt) => `<div style="align-self: center; background: linear-gradient(#f6efd9,#e6d9a8); border: 1.5px solid #d6b75a; color: #102a52; border-radius: 30px; padding: 4px 30px; font-size: 20px; font-weight: 800; text-align: center">${txt}</div>`;
const bulletRows = (list) => list.map((b) => [`${esc(b.text)}${b.names ? `<div style="color: #c0392b; font-weight: 600">${esc(b.names)}</div>` : ""}`]);
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o.length ? o : [[]]; };

function frame(inner, w) {
  return `<div style="width: ${w}px; height: 190px; flex: none; box-sizing: border-box; border: 2.5px solid #d6b75a; border-radius: 12px; overflow: hidden; background: #e8edf5; position: relative">${inner}</div>`;
}
function cardHtml(c, n, dom) {
  const ph = (c.photos || []).filter(Boolean);
  const w = ph.length <= 1 ? 304 : ph.length === 2 ? 148 : 96;
  const frames = ph.length ? ph.map((id, i) => frame(`<img data-fid="${id}" alt="" style="width: 100%; height: 100%; object-fit: cover; object-position: center 20%; display: block">${c.manual ? `<button class="mag-x no-print" data-act="del-photo" data-dom="${dom}" data-cid="${c.id}" data-i="${i}">✕</button>` : ""}`, w)).join("") : frame(`<div style="height: 100%; display: flex; align-items: center; justify-content: center; color: #5a6a84; font-size: 16px">صورة</div>`, 304);
  const add = c.manual && ph.length < 3 ? `<button class="mag-add-photo no-print" data-act="add-photo" data-dom="${dom}" data-cid="${c.id}">+ صورة</button>` : "";
  const txt = c.manual ? `<div class="mag-edit" contenteditable="true" data-edit="card" data-dom="${dom}" data-cid="${c.id}">${esc(c.text || "")}</div>` : `<div>${esc(c.text || "")}</div>`;
  const del = c.manual ? `<button class="mag-del-card no-print" data-act="del-card" data-dom="${dom}" data-cid="${c.id}">حذف المساهمة</button>` : "";
  return `<div style="border: 2px solid #d6b75a; border-radius: 14px; background: #ffffff; display: flex; align-items: center; padding: 14px; position: relative"><div style="width: 304px; flex: none; display: flex; gap: 8px">${frames}</div><div style="flex: 1; padding: 0 18px; font-family: ${FONT}; font-size: 18px; line-height: 1.8; font-weight: 500"><b>${n}- </b>${txt}${add}${del}</div></div>`;
}

// ---- الصفحات المستخرجة من بيانات الشهر
function buildPages(rec) {
  const d = rec.data || {}, mg = d.magazine || {};
  const month = mLabel(d.month);
  const P = []; // {id, title, render(n)}
  P.push({ id: "cover", title: "الغلاف", cover: true, html: () => sub(T.cover, { PILL: d.periodLabel ? esc(d.periodLabel) : `إنجازات شهر ${esc(month)}`, YEAR: `العام الدراسي ${esc(rec.academic_year || "")}` }) });
  P.push({ id: "toc", title: "فهرس المحتويات", toc: true });
  P.push({ id: "report", title: "نبذة عن التقرير", html: () => T.report, plain: true });
  P.push({ id: "about", title: "نبذة عن اللجنة وأهدافها", html: () => T.about, plain: true });

  // اجتماعات اللجنة: من جدول اجتماعات مكتب التوجيه واجتماعات الفرق
  const office = (d.office_meetings || []).filter((r) => (r.meeting || "").trim());
  const teams = (d.team_meetings || []).filter((r) => (r.team || "").trim());
  P.push({ id: "meetings", title: "اجتماعات اللجنة الفنية المشتركة", icon: "M17 20h4v-2a4 4 0 00-3-3.9M9 11a4 4 0 100-8 4 4 0 000 8zM3 20v-2a4 4 0 014-4h4a4 4 0 014 4v2", html: (n) => shell("اجتماعات اللجنة الفنية المشتركة", this_icon("meetings"), (office.length ? table(["الاجتماع", "اليوم والتاريخ", "المكان", "الفئة المستهدفة", "إدارة الاجتماع"], office.map((r) => [esc(r.meeting), rowDate(r), esc(r.place || ""), esc(r.target || ""), esc(r.manager || "")]), 15) : "") + (teams.length ? pill("اجتماعات الفرق") + table(["الفريق", "اليوم والتاريخ", "المكان", "إدارة الاجتماع", "الموجه"], teams.map((r) => [esc(r.team), rowDate(r), esc(r.place || ""), esc(r.manager || ""), esc(r.guide || "")]), 15) : "") || note("لا توجد اجتماعات مسجلة في هذه المجلة في ملف الإنجازات الشهرية."), n) });

  for (const dm of DOMAINS) {
    const list = filled(d[dm.key]);
    const groups = chunk(bulletRows(list), dm.key === "teacher" ? 6 : 9);
    groups.forEach((g, gi) => P.push({ id: `${dm.key}-t${gi}`, group: dm.key, title: dm.title, icon: dm.icon, html: (n) => shell(dm.title, dm.icon, (g.length ? table(["ما تم إنجازه"], g, 16) : note("لا توجد بنود مسجلة في هذه المجلة.")) + (dm.key === "teacher" && gi === groups.length - 1 && (d.pd || []).some((r) => (r.event || "").trim()) ? pill("التنمية المهنية") + table(["الفعالية", "اليوم والتاريخ", "الفئة المستهدفة", "التقديم"], d.pd.filter((r) => (r.event || "").trim()).map((r) => [esc(r.event), rowDate(r), esc(r.target || ""), esc(r.presenter || "")]), 15) : ""), n) }));
    // بطاقات المساهمات: تلقائية من جداول الشهر (مجال المعلم) + بطاقات يدوية
    const auto = [];
    if (dm.key === "teacher") {
      for (const [k, label] of [["delivered", "فعالية قدّمها الموجه"], ["attended", "دورة / فعالية حضرها الموجه"]])
        (d[k] || []).filter((r) => (r.event || "").trim()).forEach((r) => auto.push({ id: `${k}-${r.id}`, text: `${label}: ${r.event}${r.date ? " — " + dayName(r.date) + " " + fmtDate(r.date) : ""}${r.place ? " — " + r.place : ""}`, photos: (r.photos || []).slice(0, 3) }));
    }
    const manual = ((mg.cards || {})[dm.key] || []).map((c) => ({ ...c, manual: true }));
    const cards = [...auto, ...manual];
    chunk(cards, 3).forEach((g, gi) => P.push({ id: `${dm.key}-c${gi}`, group: dm.key, cardsPage: true, dom: dm.key, title: "مساهمات موجهي منطقة الأحمدي — " + dm.title, html: (n, startNo) => shell("مساهمات موجهي منطقة الأحمدي التعليمية في " + dm.title, dm.icon, `<div style="flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 26px">${g.length ? g.map((c, i) => cardHtml(c, gi * 3 + i + 1, dm.key)).join("") : note("لا توجد مساهمات بعد — أضيفي مساهمة بزر «+ مساهمة» في الأعلى.")}</div>`, n), isLast: gi === Math.ceil(cards.length / 3) - 1 || cards.length === 0 }));
  }
  return P;
}
function this_icon(k) { return "M17 20h4v-2a4 4 0 00-3-3.9M9 11a4 4 0 100-8 4 4 0 000 8zM3 20v-2a4 4 0 014-4h4a4 4 0 014 4v2"; }

function tocHtml(visible, n) {
  const items = visible.filter((p) => !["cover", "toc"].includes(p.id));
  const seen = new Set(); const rows = [];
  items.forEach((p) => { const k = p.group || p.id; if (seen.has(k)) return; seen.add(k); rows.push([p.title.replace(/^مساهمات.*— /, ""), items.indexOf(p) + 3]); });
  const body = `<ol style="margin: 6px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 14px">${rows.map(([t, pg], i) => `<li style="display: flex; align-items: center; gap: 12px; height: 62px; box-sizing: border-box; background: linear-gradient(90deg, #f3ecd6, #fcfaf3); border: 1.5px solid #e0d4a0; border-radius: 12px; padding: 0 8px; font-size: 21px; font-weight: 700"><span style="flex: 1; padding-right: 14px">${esc(t)}</span><span style="width: 74px; height: 40px; flex: none; box-sizing: border-box; padding-left: 14px; background: linear-gradient(90deg, #1b3a6b, #102a52); clip-path: polygon(0 50%, 22% 0, 100% 0, 100% 100%, 22% 100%); color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 800">${String(pg).padStart(2, "0")}</span></li>`).join("")}</ol>`;
  return shell("فهرس المحتويات", "M12 6c-2-2-5-2.5-8-2v14c3-.5 6 0 8 2 2-2 5-2.5 8-2V4c-3-.5-6 0-8 2zM12 6v14", body, n);
}
const wrapPlain = (html, n) => html.replace(/>\d\d<\/span><\/div>\s*<\/div>\s*$/, `>${String(n).padStart(2, "0")}</span></div></div>`);

// ---- القائمة
const MERGE_KEYS = ["books", "teacher", "activities", "exams", "pd", "office_meetings", "team_meetings", "delivered", "attended"];
async function monthlyRecs() {
  const seen = new Set();
  const all = (await api.list({ kind: KIND })).filter((r) => /^\d{4}-\d{2}$/.test(r.data?.month || "") && !r.section_id && !seen.has(r.data.month) && seen.add(r.data.month)).sort((a, b) => a.data.month.localeCompare(b.data.month));
  const last = all[all.length - 1];
  return last ? all.filter((r) => r.academic_year === last.academic_year) : [];
}
function mergeRecs(recs, host) {
  const data = { ...(host.data || {}) };
  MERGE_KEYS.forEach((k) => { data[k] = recs.flatMap((r) => r.data?.[k] || []); });
  const a = recs[0].data.month, b = recs[recs.length - 1].data.month;
  data.periodLabel = a === b ? `إنجازات شهر ${mLabel(a)}` : `إنجازات الفترة من ${mLabel(a)} إلى ${mLabel(b)}`;
  data.magazine = host.data?.magazine;
  return { ...host, data };
}
async function list_old(main) {
  ensureCss();
  main.innerHTML = `<div class="container"><div class="page-head"><div><h1>مجلة إنجازات اللجنة الفنية</h1><div class="sub">تُبنى تلقائياً لكل شهر من ملف «الإنجازات الشهرية»</div></div></div><div id="out"><p class="hint">جارٍ التحميل…</p></div></div>`;
  const seen = new Set(); const rows = (await api.list({ kind: KIND })).filter((r) => /^\d{4}-\d{2}$/.test(r.data?.month || "") && !r.section_id && !seen.has(r.data.month) && seen.add(r.data.month)).sort((a, b) => (b.data?.month || "").localeCompare(a.data?.month || ""));
  $("#out", main).innerHTML = rows.length ? `<div class="hub-grid">${rows.map((r) => `<div class="hub-card"><a class="hub-main" href="#/magazine/${r.id}"><span class="hub-t"><b>مجلة ${esc(mLabel(r.data?.month))}</b><small>${esc(r.academic_year || "")}</small></span></a></div>`).join("")}</div>`
    : `<div class="empty"><h2>لا توجد ملفات إنجازات شهرية بعد</h2><p>ابدئي من «الإنجازات الشهرية» وستظهر مجلة الشهر هنا تلقائياً.</p><a class="btn primary" href="#/monthly-ach">الإنجازات الشهرية</a></div>`;
}

export default async function (main, { id }) {
  ensureCss();
  const combined = !id; let recs = [];
  if (combined) {
    main.innerHTML = `<div class="container"><p class="hint">جارٍ تجميع إنجازات كل الأشهر…</p></div>`;
    recs = await monthlyRecs();
    if (!recs.length) { main.innerHTML = `<div class="container"><div class="empty"><h2>لا توجد ملفات إنجازات شهرية بعد</h2><p>ابدئي من «الإنجازات الشهرية» وستُجمع إنجازات كل الأشهر هنا تلقائياً.</p><a class="btn primary" href="#/monthly-ach">الإنجازات الشهرية</a></div></div>`; return; }
    id = recs[recs.length - 1].id;
  }
  const rec = await api.get(id);
  if (!rec || rec.kind !== KIND) { main.innerHTML = `<div class="container"><div class="empty">الملف غير موجود</div></div>`; return; }
  const ed = recordEditor(rec, { merge: true, onMerged: () => draw() });
  const mgOf = () => (ed.rec.data.magazine ||= {});
  const change = (fn) => ed.change((x) => { fn((x.data.magazine ||= {})); }, { immediate: true });

  main.innerHTML = `<div class="container mag"><div class="recbar no-print"><a class="btn icon-btn" href="${combined ? "#/monthly-ach" : "#/magazine"}" aria-label="رجوع">→</a><span class="grow"></span>
      <a class="btn" id="goach" href="#/monthly-ach${combined ? "" : "/" + rec.id}">تعديل البيانات في الإنجازات الشهرية</a>
      <select id="addc" class="btn" aria-label="إضافة مساهمة"><option value="">+ مساهمة…</option>${DOMAINS.map((d) => `<option value="${d.key}">${esc(d.title)}</option>`).join("")}</select>
      <select id="restore" class="btn" aria-label="استرجاع صفحة"><option value="">استرجاع صفحة محذوفة…</option></select>
      <button class="btn primary" id="print">طباعة / PDF</button></div>
    <div class="page-head"><div><h1>${combined ? "مجلة إنجازات اللجنة الفنية" : "مجلة إنجازات " + esc(mLabel(rec.data?.month))}</h1><div class="sub">${combined ? "تجمع إنجازات كل الأشهر. " : ""}احذفي أي صفحة بزر «حذف الصفحة»، وأضيفي المساهمات بالصور من الأعلى. كل ما يُضاف للإنجازات الشهرية يظهر هنا تلقائياً.</div></div></div>
    <div id="mag-pages"></div></div>`;
  $(".recbar", main).appendChild(savePill());

  let pending = null;
  const fileInput = document.createElement("input"); fileInput.type = "file"; fileInput.accept = "image/*"; fileInput.hidden = true; main.appendChild(fileInput);

  async function draw() {
    const y = window.scrollY;
    const mg = mgOf(); const hidden = new Set(mg.hidden || []);
    const all = buildPages(combined ? mergeRecs(recs.map((r) => (r.id === ed.rec.id ? ed.rec : r)), ed.rec) : ed.rec);
    const visible = all.filter((p) => !hidden.has(p.id) && !hidden.has(p.group ? p.group + "*" : p.id));
    const restore = $("#restore", main);
    const gone = all.filter((p) => hidden.has(p.id) || (p.group && hidden.has(p.group + "*")));
    restore.innerHTML = `<option value="">استرجاع صفحة محذوفة…</option>` + [...new Map(gone.map((p) => [p.group && hidden.has(p.group + "*") ? p.group + "*" : p.id, p.title])).entries()].map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join("");
    const out = $("#mag-pages", main);
    out.innerHTML = visible.map((p, i) => {
      const n = i + 1;
      const html = p.id === "toc" ? tocHtml(visible, n) : p.cover ? p.html() : p.plain ? wrapPlain(p.html(), n) : p.html(n);
      return `<div class="mag-holder" data-pid="${p.id}"><div class="mag-bar no-print"><span>${esc(p.title)} — صفحة ${n}</span><span class="grow"></span>${p.cardsPage && p.isLast ? `<button class="btn small" data-act="add-card" data-dom="${p.dom}">+ مساهمة</button>` : ""}${p.cover ? "" : `<button class="btn small danger" data-act="del-page" data-pid="${p.id}" data-grp="${p.group || ""}">حذف الصفحة</button>`}</div><div class="mag-scale"><div class="mag-page">${html}</div></div></div>`;
    }).join("");
    // تعبئة الصور
    $$("img[data-fid]", out).forEach(async (img) => { const u = await fileUrl(img.dataset.fid); if (u) img.src = u; });
    fit();
    window.scrollTo(0, y);
  }
  function fit() {
    $$(".mag-holder", main).forEach((h) => {
      const w = h.clientWidth || 794, s = Math.min(1, w / 794);
      const sc = $(".mag-scale", h), pg = $(".mag-page", h);
      pg.style.transform = `scale(${s})`; sc.style.height = 1123 * s + "px"; sc.style.width = 794 * s + "px";
    });
  }
  window.addEventListener("resize", fit);

  main.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act, dom = b.dataset.dom, cid = b.dataset.cid;
    if (act === "del-page") {
      const grp = b.dataset.grp;
      const msg = grp ? "ستُحذف كل صفحات هذا المجال من المجلة (البيانات في الإنجازات الشهرية لا تتأثر). يمكن استرجاعها لاحقاً." : "تُحذف هذه الصفحة من المجلة ويمكن استرجاعها لاحقاً.";
      if (!(await confirmBox("حذف الصفحة", msg, "حذف", true))) return;
      change((m) => { (m.hidden ||= []).push(grp ? grp + "*" : b.dataset.pid); }); draw();
    } else if (act === "add-card") { addCard(dom); }
    else if (act === "del-card") {
      if (!(await confirmBox("حذف المساهمة", "تُحذف هذه المساهمة وصورها من المجلة.", "حذف", true))) return;
      change((m) => { m.cards ||= {}; m.cards[dom] = (m.cards[dom] || []).filter((c) => c.id !== cid); }); draw();
    } else if (act === "del-photo") {
      change((m) => { const c = ((m.cards || {})[dom] || []).find((x) => x.id === cid); if (c) c.photos.splice(Number(b.dataset.i), 1); }); draw();
    } else if (act === "add-photo") { pending = { dom, cid }; fileInput.value = ""; fileInput.click(); }
  });
  function addCard(dom) { change((m) => { m.cards ||= {}; (m.cards[dom] ||= []).push({ id: uid(), text: "نبذة عن المساهمة…", photos: [] }); }); draw(); }
  fileInput.onchange = async () => {
    const f = fileInput.files[0]; if (!f || !pending) return;
    const { dom, cid } = pending;
    try { toast("جارٍ رفع الصورة…"); const up = await api.upload(await shrinkImage(f), { category: "photo", record_id: ed.rec.id, title: f.name });
      change((m) => { const c = ((m.cards || {})[dom] || []).find((x) => x.id === cid); if (c) (c.photos ||= []).push(up.id); }); draw(); }
    catch (err) { toast("تعذر رفع الصورة: " + err.message, "error"); }
  };
  main.addEventListener("focusout", (e) => {
    const t = e.target.closest("[data-edit='card']"); if (!t) return;
    const dom = t.dataset.dom, cid = t.dataset.cid, text = t.innerText.trim();
    change((m) => { const c = ((m.cards || {})[dom] || []).find((x) => x.id === cid); if (c) c.text = text; });
  });
  $("#addc", main).onchange = (e) => { const v = e.target.value; e.target.value = ""; if (v) addCard(v); };
  $("#restore", main).onchange = (e) => { const v = e.target.value; if (!v) return; change((m) => { m.hidden = (m.hidden || []).filter((x) => x !== v); }); draw(); };
  $("#print", main).onclick = () => { fit(); document.body.classList.add("mag-printing"); setTimeout(() => { window.print(); document.body.classList.remove("mag-printing"); }, 100); };
  ed.afterMerge = draw;
  await draw();
  window.__currentEditor = ed;
}
