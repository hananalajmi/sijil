// النماذج الرسمية للتوقيع — «تكليف بمهمة خارج مقر العمل» (نموذج رقم 4، صفحة 14 من القرار 41/2006)
// يُطبع مُعبّأً من بيانات النموذج، أو فارغاً (blank) للتعبئة باليد.
import { esc, fmtDateSlash, dayName } from "../ui.js";
import { FORMS, FIRST_SUPERVISOR } from "../templates.js";
import { logo, sigSlotHtml, headLogos } from "./builders.js";

const dots = (w = 38) => `<span class="dots" style="min-width:${w}mm"></span>`;
const v = (x, w) => (x ? `<b class="fm-v">${esc(x)}</b>` : dots(w));

const ymdSlash = (iso) => { const [y, m, dd] = String(iso || "").split("-"); return y ? `${y}/${Number(m)}/${Number(dd)}` : ""; };
export async function formTakleef(ctx) {
  const T = FORMS.takleef, d = ctx.rec.data || {}, blank = !!d.blank;
  const region = ctx.guide?.region || "الأحمدي";
  const people = blank ? [] : (d.people || []).filter((p) => (p.name || "").trim() || (p.civil_id || "").trim());
  const H = await headLogos(ctx, "takleef");
  const head = `<div class="fm-head">
      <div class="fm-org">${H.r ? H.r.replace('class="logo ', 'class="logo fm-emblem ') : ""}<div>${T.header.map(esc).join("<br>")}<br>الإدارة العامة لمنطقة ${esc(region)} التعليمية</div></div>
      ${H.c ? `<div class="fm-c">${H.c}</div>` : ""}
      <div class="fm-no">${H.l ? `<div class="fm-l">${H.l}</div>` : ""}<span>${esc(T.formNo)}</span><span>${esc(T.pageNo)}</span></div></div>
    <h1 class="fm-title">${esc(T.label)}</h1>
    ${d.date_style === "day" ? `<div class="fm-line"><b>اليوم :</b> ${blank ? dots(45) : v(dayName(d.date || ctx.rec.record_date), 45)}</div>
    <div class="fm-line"><b>الموافق :</b> ${blank ? dots(45) : v(ymdSlash(d.date || ctx.rec.record_date), 45)}</div>`
    : `<div class="fm-line"><b>التاريخ :</b> ${blank ? dots(45) : v(fmtDateSlash(d.date || ctx.rec.record_date), 45)}</div>
    <div class="fm-line"><b>الموافق :</b> ${blank ? dots(45) : v(d.hijri, 45)}</div>`}
    <div class="fm-line"><b>السيد المحترم / ${blank ? esc(T.addressee) : esc(d.addressee || T.addressee)}</b> ${esc(T.addresseeNote)}</div>
    <div class="fm-line"><b>بعد التحية ،،،</b></div>
    <div class="fm-line fm-para">تقرر تكليف السيد / السادة التالية أسماؤهم بأداء مهمة خارج مقر العمل وذلك للقيام بـ
      ${!blank && d.task ? `<b class="fm-v">${esc(d.task).replace(/\n/g, "<br>")}</b>` : `<span class="fm-blank-lines">${dots(120)}${dots(170)}${dots(170)}</span>`}</div>
    <div class="fm-line">خلال المدة ${blank ? dots(40) : v(fmtDateSlash(d.from), 40)} &nbsp; حتى ${blank ? dots(40) : v(fmtDateSlash(d.to || d.from), 40)}</div>
    <div class="fm-line"><b>وهم:</b></div>`;
  const rows = people.map((p, i) => `<tr><td class="c-n">${i + 1}</td><td class="fm-name">${esc(p.name)}</td><td class="fm-cid" dir="ltr">${esc(p.civil_id)}</td></tr>`);
  for (let i = rows.length; i < T.minLines; i++) rows.push(`<tr><td class="c-n">${i + 1}</td><td class="fm-name">&nbsp;</td><td class="fm-cid"></td></tr>`);
  const tail = `<div class="fm-line fm-after">رجاء العلم حيث يتعذر عليهم الحضور الى مقر العمل للتوقيع عند :</div>
    <div class="fm-kinds">${T.kindOptions.map((k) => `<div class="fm-kind"><span class="fm-box"></span> ${esc(k)} .</div>`).join("")}</div>
    <div class="fm-sign"><div>${String(d.manager || "").trim() ? `<b>${esc(d.manager).replace(/\n/g, "<br>")}</b>` : `<b>${esc(T.manager)} في منطقة ${esc(region)} التعليمية</b>${FIRST_SUPERVISOR.name ? `<div><b>أ. ${esc(FIRST_SUPERVISOR.name)}</b></div>` : ""}`}<div class="fm-sign-space"></div></div></div>`;
  return { orientation: "portrait", fixedOrientation: true, cls: "t-fm", header: "", identity: "", footer: "",
    blocks: [{ html: head }, { table: { cls: "fm-people", colgroup: `<colgroup><col style="width:12mm"><col><col style="width:52mm"></colgroup>`, thead: `<tr><th class="c-n">م</th><th>الاسم</th><th>الرقم المدني</th></tr>`, rows } }, { html: tail }] };
}

// ---------------- بطاقة قياس المعايير الفنية للمواد الأساسية ----------------
export const criteriaKey = (gi, ii) => `c${gi}_${ii}`;
export const criteriaMax = () => FORMS.criteria.groups.reduce((a, g) => a + g.items.reduce((b, [, m]) => b + m, 0), 0);
export function criteriaTotal(scores = {}) {
  let t = 0, any = false;
  FORMS.criteria.groups.forEach((g, gi) => g.items.forEach(([, m], ii) => { const v = scores[criteriaKey(gi, ii)]; if (v !== "" && v != null && !isNaN(v)) { any = true; t += Math.min(Number(v), m); } }));
  return any ? t : null;
}
const num = (x) => (x == null || x === "" ? "" : String(x));
export async function criteriaCard(ctx) {
  const T = FORMS.criteria, d = ctx.rec.data || {}, blank = !!d.blank;
  const region = ctx.guide?.region || "الأحمدي";
  const sc = blank ? {} : d.scores || {};
  const total = blank ? null : criteriaTotal(sc);
  const H = await headLogos(ctx, "criteria");
  const head = `<div class="cr-head">
      <div class="cr-org">${H.r ? H.r.replace('class="logo ', 'class="logo cr-emblem ') : ""}<div><b>وزارة التربية</b><br><b>منطقة ${esc(region)} التعليمية</b></div></div>
      <div class="hl-mid">${H.c ? `<div class="hl-cm">${H.c}</div>` : ""}<h1 class="cr-title">${esc(T.label)}</h1></div>
      <div class="cr-date">${H.l ? `<div class="cr-l">${H.l}</div>` : ""}<b>التاريخ :</b> ${blank ? dots(30) : v(fmtDateSlash(d.date || ctx.rec.record_date), 30)}</div></div>
    <div class="cr-id"><div><b>اسم المدرسة :</b> ${blank ? dots(70) : v(ctx.school?.title, 70)}</div><div><b>العام الدراسي :</b> ${v((ctx.rec.academic_year || "").replace("-", "/"), 25)}</div></div>
    <div class="cr-id"><div><b>المادة :</b> ${blank ? v(T.subject, 40) : v(d.subject || T.subject, 40)}</div></div>`;
  const rows = [];
  T.groups.forEach((g, gi) => g.items.forEach(([t, m], ii) => {
    rows.push(`<tr>${ii === 0 ? `<td class="cr-g" rowspan="${g.items.length}">${esc(g.t)}</td>` : ""}<td class="cr-i">${esc(t)}</td><td class="cr-m">${m}</td><td class="cr-s">${esc(num(sc[criteriaKey(gi, ii)]))}</td></tr>`);
  }));
  rows.push(`<tr class="cr-tot"><td colspan="2">الدرجة النهائية</td><td class="cr-m">${criteriaMax()}</td><td class="cr-s">${total == null ? "" : esc(String(total))}</td></tr>`);
  const recs = (list, note) => { const all = [...(list || []), ...String(note || "").split(/\n+/)].map((x) => String(x).trim()).filter(Boolean);
    return all.length ? `<ol class="cr-recs">${all.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : `<div class="cr-recs-empty">${dots(150)}${dots(150)}</div>`; };
  const guideSig = blank ? "" : await sigSlotHtml(ctx);
  const tail = `<div class="cr-box"><div class="cr-box-h">توصيات الموجه الفني :</div>${blank ? recs() : recs(d.recs_guide, d.recs_guide_note)}</div>
    <div class="cr-sign"><div><b>اسم الموجه الفني :</b> ${blank ? dots(60) : v(ctx.guide?.full_name, 60)}</div><div><b>التوقيع :</b> ${guideSig || dots(45)}</div></div>
    <div class="cr-box"><div class="cr-box-h">توصيات الموجه الأول :</div>${blank ? recs() : recs(d.recs_first, d.recs_first_note)}</div>
    <div class="cr-sign"><div><b>اسم الموجه الفني الأول :</b> ${v(ctx.guide?.first_supervisor, 60)}</div><div><b>التوقيع :</b> ${dots(45)}</div></div>`;
  return { orientation: "portrait", cls: "t-cr", header: "", identity: "", footer: "",
    blocks: [{ html: head }, { table: { cls: "grid cr-table", colgroup: `<colgroup><col style="width:32mm"><col><col style="width:23mm"><col style="width:18mm"></colgroup>`,
      thead: `<tr><th>المعيار</th><th>بنود المعيار</th><th>الدرجة التفصيلية</th><th>الدرجة</th></tr>`, rows, keepTogether: true } }, { html: tail }] };
}

// ---------------- الشهادات الجاهزة ----------------
// شهادة A4 أفقية لكل اسم، بتصميم الخلفية والخطوط المختارة. بدون أسماء تُطبع شهادة واحدة بسطر فارغ.
// نظام خطوط ثابت لكل الشهادات (ملفات الخطوط مضمّنة في الموقع نفسه — رخصة OFL — فلا تعتمد على خدمة خارجية):
//   العنوان: Noto Naskh Arabic عريض (رسمي)، أو Aref Ruqaa للعناوين الزخرفية القصيرة فقط
//   اسم المكرّم: IBM Plex Sans Arabic Bold — النص والتفاصيل: Noto Sans Arabic (عادي/متوسط)
export const CERT_TYPE = {
  naskh: { fam: "Sijil Naskh", w: 700, pt: 40, lh: 1.45, label: "نسخ رسمي — Noto Naskh Arabic" },
  ruqaa: { fam: "Sijil Ruqaa", w: 700, pt: 44, lh: 1.5, label: "رقعة زخرفي — Aref Ruqaa (للعناوين القصيرة)" },
  name: { fam: "Sijil Plex", w: 700 }, body: { fam: "Sijil Sans", w: 500 }, small: { fam: "Sijil Sans", w: 400 },
};
export const RUQAA_MAX = 22; // أطول عنوان يُسمح فيه بخط الرقعة (بدون المسافات والتطويل)
export const titleStyleOf = (d, title) => ((d.titleStyle || (d.fTitle === "ruqaa" ? "ruqaa" : "naskh")) === "ruqaa" && String(title || "").replace(/[\sـ]/g, "").length <= RUQAA_MAX ? "ruqaa" : "naskh");
export const CERT_FONT_FILES = [
  ["Sijil Naskh", "fonts/NotoNaskhArabic-VF.woff", "400 700"], ["Sijil Sans", "fonts/NotoSansArabic-VF.woff", "400 700"],
  ["Sijil Plex", "fonts/IBMPlexSansArabic-Bold.woff", "700"], ["Sijil Plex", "fonts/IBMPlexSansArabic-Regular.woff", "400"], ["Sijil Ruqaa", "fonts/ArefRuqaa-Bold.woff", "700"],
];
let certFontsP = null;
// تحميل الخطوط فعلياً والتحقق منها قبل الرسم؛ تُرجع قائمة الخطوط التي تعذّر تحميلها
export function loadCertFonts() {
  if (!certFontsP) certFontsP = Promise.all(CERT_FONT_FILES.map(async ([fam, url, weight]) => {
    try {
      const f = new FontFace(fam, `url("${new URL(url, document.baseURI).href}") format("woff")`, { weight, style: "normal" });
      await f.load(); document.fonts.add(f);
      return document.fonts.check(`${weight.split(" ").pop()} 20px "${fam}"`, "شهادة") ? null : fam;
    } catch (_) { return fam; }
  })).then((r) => { const bad = r.filter(Boolean); if (bad.length) certFontsP = null; return bad; });
  return certFontsP;
}
const RIBBONS_SVG = `<svg class="ce-bg" viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden="true"><defs>
  <linearGradient id="ceg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5a1c"/><stop offset=".25" stop-color="#f6e3a1"/><stop offset=".5" stop-color="#b8892f"/><stop offset=".75" stop-color="#fff1c2"/><stop offset="1" stop-color="#8f6a24"/></linearGradient>
  <linearGradient id="ceg2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f6a24"/><stop offset=".3" stop-color="#fbeab0"/><stop offset=".6" stop-color="#a87b2a"/><stop offset="1" stop-color="#f3dc96"/></linearGradient>
  <clipPath id="cecl"><path d="M0 0H36C20 55 25 130 54 210H0Z"/></clipPath><clipPath id="cecr"><path d="M297 0H260C276 60 270 150 246 210H297Z"/></clipPath><filter id="cem" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .6  0 0 0 0 .66  0 0 0 1.4 -.55"/></filter></defs>
  <path d="M0 0H36C20 55 25 130 54 210H0Z" fill="#262e36"/><g clip-path="url(#cecl)"><rect width="70" height="210" filter="url(#cem)" opacity=".38"/></g>
  <path d="M297 0H260C276 60 270 150 246 210H297Z" fill="#262e36"/><g clip-path="url(#cecr)"><rect x="230" width="67" height="210" filter="url(#cem)" opacity=".38"/></g>
  <path d="M36 -2C18 55 24 132 56 212" stroke="url(#ceg1)" stroke-width="7" fill="none"/><path d="M27 -2C10 60 16 135 44 212" stroke="url(#ceg2)" stroke-width="2.2" fill="none"/>
  <path d="M-4 128C26 140 46 162 62 212" stroke="url(#ceg1)" stroke-width="8" fill="none"/><path d="M-4 156C18 166 32 186 40 212" stroke="url(#ceg2)" stroke-width="3" fill="none"/>
  <path d="M260 -2C278 60 271 150 244 212" stroke="url(#ceg2)" stroke-width="7" fill="none"/><path d="M270 -2C288 66 282 150 258 212" stroke="url(#ceg1)" stroke-width="2.2" fill="none"/>
  <path d="M301 28C278 38 264 22 256 -2" stroke="url(#ceg1)" stroke-width="7" fill="none"/></svg>`;
const WAVES_SVG = `<svg class="ce-bg" viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden="true"><defs>
  <linearGradient id="cew" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14254a"/><stop offset="1" stop-color="#2c4a7c"/></linearGradient></defs>
  <path d="M0 0H140C112 4 70 6 34 22C18 29 7 37 0 46Z" fill="#cfd5d8"/><path d="M0 0H118C92 4 54 8 26 20C14 25 6 31 0 37Z" fill="url(#cew)"/>
  <path d="M0 40C9 31 22 24 38 18C68 7 104 3 140 1" stroke="#f2c55c" stroke-width="1.3" fill="none"/>
  <path d="M297 150C262 168 214 182 160 186C120 189 84 194 52 210H297Z" fill="#cfd5d8"/><path d="M297 160C270 176 230 190 186 196C140 201 98 203 64 210H297Z" fill="#a9b3b9"/>
  <path d="M297 178C262 192 214 199 170 201C130 203 96 205 70 210H297Z" fill="url(#cew)"/><path d="M0 210C40 196 96 192 150 191C210 190 254 182 297 168" stroke="#f2c55c" stroke-width="1.6" fill="none"/>
  <path d="M0 210C30 200 64 197 98 198" stroke="#f2c55c" stroke-width="1" fill="none"/></svg>`;
export async function certificate(ctx) {
  const { certLines, certIntro, certNames, certTitle, DESIGN_DEFAULTS } = await import("../views/cert.js");
  const d = ctx.rec.data || {}, blank = !!d.blank, design = FORMS.cert.designs[d.design] ? d.design : "waves", D = DESIGN_DEFAULTS[design] || DESIGN_DEFAULTS.waves;
  const IOS0 = false; // الآيفون والآيباد يطبعان الآن عبر ملف PDF بمقاس حقيقي، فتبقى الشهادة أفقية (لا تُدار)
  if (design === "golden") { // القالب الرسمي الذهبي: SVG متجهي بنصوص حقيقية (يُحفظ PDF بخطوط مضمّنة)
    const G = await import("./certGolden.js"); const dd = { ...G.goldDefaults(), ...d }; const res = await G.goldResources(dd, blank ? {} : { sig: ctx.guide?.signature, stamp: ctx.guide?.stamp });
    const bad = await loadCertFonts(); if (bad.length) { try { (await import("../ui.js")).toast("تعذّر تحميل خطوط الشهادة — تأكدي من الاتصال ثم أعيدي المعاينة قبل الطباعة", "err"); } catch (_) {} }
    const names = blank ? [""] : certNames(d).length ? certNames(d) : [""], blocks = [];
    names.forEach((n, i) => { if (i) blocks.push({ pageBreak: true }); blocks.push({ html: G.goldSVG(dd, n, res, { portrait: IOS0, blank, me: ctx.guide?.full_name || "" }) }); });
    return { orientation: IOS0 ? "portrait" : "landscape", cls: "t-ce t-ce-img t-ce-svg", header: "", identity: "", footer: "", blocks };
  }
  const titleText = blank ? (FORMS.cert.types[d.ctype] || FORMS.cert.types.thanks).title : certTitle(d);
  const TS = CERT_TYPE[titleStyleOf(d, titleText)];
  const fT = TS.fam, fB = CERT_TYPE.body.fam, fN = CERT_TYPE.name.fam;
  const badFonts = await loadCertFonts();
  if (badFonts.length) { try { (await import("../ui.js")).toast("تعذّر تحميل خطوط الشهادة — تأكدي من الاتصال ثم أعيدي المعاينة قبل الطباعة", "err"); } catch (_) {} }
  const names = blank ? [] : certNames(d);
  const hijri = (iso) => { try { return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso + "T12:00:00")); } catch (_) { return ""; } };
  const date = d.date || ctx.rec.record_date;
  // الشعارات المختارة: الأول يميناً والثاني يساراً والبقية في الوسط
  const L = d.logos || { ministry: true, directorate: true }, keys = Object.keys(FORMS.cert.logos).filter((k) => L[k]);
  const logoHtml = async (k) => k === "seal" ? `<div class="ce-seal"><div class="ce-seal-in">${await logo("emblem", "ce-seal-img")}<b>وزارة التربية</b><small>Ministry of Education</small></div></div>` : await logo(FORMS.cert.logos[k][0], "ce-logo");
  const right = keys[0] ? await logoHtml(keys[0]) : "", left = keys[1] ? await logoHtml(keys[1]) : "";
  const mid = (await Promise.all(keys.slice(2).map(logoHtml))).join("");
  const sigImgs = blank ? "" : await sigSlotHtml(ctx);
  const signers = blank ? [] : (d.signers || []).filter((s) => s.on && (s.title || s.name));
  const sigs = signers.length ? `<div class="ce-sigs n${signers.length}">${signers.map((s) => `<div class="ce-sig"><div class="ce-sig-t">${esc(s.title || "")}</div>
      <div class="ce-sig-n">${s.name ? "أ/ " + esc(s.name) : ""}</div><div class="ce-sig-m">${s.me ? sigImgs : ""}</div></div>`).join("")}</div>` : `<div class="ce-sigs"></div>`;
  const lines = blank ? [] : certLines(d);
  const style = `--fT:'${fT}';--fB:'${fB}';--fN:'${fN}';--nc:${esc(d.nameColor || D.nameColor)};--sT:${(d.sizeTitle || 100) / 100};--sB:${(d.sizeBody || 100) / 100}`;
  const bg = design === "waves" ? WAVES_SVG : "";
  const page = (name) => `<div class="ce ce-${esc(design)}" style="${style}">${bg}<div class="ce-frame">${design === "navy" || design === "green" || design === "classic" ? '<i class="ce-c tl"></i><i class="ce-c tr"></i><i class="ce-c bl"></i><i class="ce-c br"></i>' : ""}
      <div class="ce-logo-r">${right}</div><div class="ce-logo-l">${left}</div>
      ${mid ? `<div class="ce-logo-m">${mid}</div>` : ""}
      <h1 class="ce-title">${esc(blank ? (FORMS.cert.types[d.ctype] || FORMS.cert.types.thanks).title : certTitle(d))}</h1>
      ${design === "ribbons" ? "" : '<div class="ce-orn"><span></span><b>✦</b><span></span></div>'}
      <p class="ce-intro">${esc(blank ? "يتقدم التوجيه الفني للعلوم بخالص الشكر والتقدير إلى" : certIntro(d))}</p>
      <div class="ce-name">${name ? `${d.recipient ? esc(d.recipient) + (d.prefix ? " / " + esc(d.prefix) : "") + " " : d.prefix ? esc(d.prefix) + " " : ""}${esc(name)}` : '<span class="dots" style="min-width:150mm"></span>'}</div>
      ${design === "waves" ? '<div class="ce-orn2"><span></span><b>❖</b><span></span></div>' : ""}
      <div class="ce-body">${lines.length ? lines.map((x) => `<p>${esc(x)}</p>`).join("") : '<p><span class="dots" style="min-width:190mm"></span></p><p><span class="dots" style="min-width:150mm"></span></p>'}</div>
      ${!blank && d.showDate ? `<div class="ce-date">تحريراً في: ${esc(fmtDateSlash(date))}${hijri(date) ? ` &nbsp;الموافق: ${esc(hijri(date))}` : ""}</div>` : ""}
      ${sigs}</div></div>`;
  const list = names.length ? names : [""];
  const IOS = false; // انظر IOS0 أعلاه
  // الشهادة تُرسم صورةً واحدة بدقة الطباعة: ما يظهر في المعاينة هو ما يُطبع بالضبط، بلا تداخل على أي جهاز.
  // في الآيباد والآيفون (طباعة طولية فقط) تُرسم الصورة مُدارة داخل صفحة طولية.
  try {
    const R = await certRenderer({ d, blank, design, TS, title: titleText,
      intro: blank ? "يتقدم التوجيه الفني للعلوم بخالص الشكر والتقدير إلى" : certIntro(d), lines, signers, keys, date: !blank && d.showDate ? `تحريراً في: ${fmtDateSlash(date)}${hijri(date) ? "  الموافق: " + hijri(date) : ""}` : "",
      sigImg: blank ? null : (ctx.print?.showSignature && ctx.guide?.signature ? ctx.guide.signature : null), stampImg: blank ? null : (ctx.print?.showStamp && ctx.guide?.stamp ? ctx.guide.stamp : null), nameColor: d.nameColor || D.nameColor });
    const blocks = [];
    for (let i = 0; i < list.length; i++) {
      const n = list[i], label = n ? `${d.recipient ? d.recipient + (d.prefix ? " / " + d.prefix : "") + " " : d.prefix ? d.prefix + " " : ""}${n}` : "";
      const src = await R(label, IOS);
      if (i) blocks.push({ pageBreak: true });
      blocks.push({ html: `<img class="ce-img ${IOS ? "por" : "lan"}" src="${src}" alt="${esc(label || "شهادة")}">` });
    }
    return { orientation: IOS ? "portrait" : "landscape", cls: "t-ce t-ce-img", header: "", identity: "", footer: "", blocks };
  } catch (e) { console.warn("certificate canvas fallback", e); }
  const blocks = []; list.forEach((n, i) => { if (i) blocks.push({ pageBreak: true }); blocks.push({ html: page(n) }); });
  return { orientation: "landscape", cls: "t-ce", header: "", identity: "", footer: "", blocks };
}

// رسم الشهادة على لوحة (canvas) بدقة 300 نقطة/بوصة (دقة الطباعة الاحترافية) بالخطوط المضمّنة واتجاه RTL
const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const im = new Image(); if (!/^(data:|blob:)/.test(src) && /^https?:/.test(src)) im.crossOrigin = "anonymous"; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
export const CERT_DPI = 300;
async function certRenderer(o) {
  const MM = CERT_DPI / 25.4, W = Math.round(297 * MM), H = Math.round(210 * MM);
  const { fileUrl, logoSrc } = await import("../store.js");
  const svg = WAVES_SVG.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" `);
  const bg = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
  const L = {}; for (const k of o.keys) L[k] = await loadImg(await logoSrc(k === "seal" ? "emblem" : FORMS.cert.logos[k][0]));
  const { trimImage } = await import("./builders.js"), tr = async (f) => { const u = await fileUrl(f); return u ? await loadImg(await trimImage(u)) : null; };
  const sig = o.sigImg ? await tr(o.sigImg) : null, stamp = o.stampImg ? await tr(o.stampImg) : null;
  const d = o.d, sT = (d.sizeTitle || 100) / 100, sB = (d.sizeBody || 100) / 100, PT = 0.3528 * MM;
  const TS = o.TS, NM = CERT_TYPE.name, BD = CERT_TYPE.body, SM = CERT_TYPE.small;
  const font = (w, pt, fam) => `${w} ${pt * PT}px "${fam}", "Sijil Sans", sans-serif`;
  const greedy = (c, words, maxW) => { const out = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; };
  // تقسيم متوازن: نفس عدد الأسطر لكن بأطوال متقاربة (بدل سطر طويل وكلمتين وحيدتين تحته)
  const wrap = (c, text, maxW) => { const words = String(text).split(/\s+/).filter(Boolean), base = greedy(c, words, maxW); if (base.length < 2) return base;
    let lo = maxW / base.length, hi = maxW; for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (greedy(c, words, mid).length > base.length) lo = mid; else hi = mid; } return greedy(c, words, hi); };
  // كل شعار يُرجع مساحته، والكتابة تتجنّب هذه المساحات
  const drawLogo = (c, im, k, x, y, h, alignRight, draw = true) => {
    if (k === "seal") { const r = 21 * MM, cx = alignRight ? x - r : x + r, cy = y + r; if (!draw) return { x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r };
      const g = c.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r); g.addColorStop(0, "#fbeab0"); g.addColorStop(.6, "#d9b062"); g.addColorStop(1, "#a87b2a");
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = "#b8892f"; c.fill(); c.beginPath(); c.arc(cx, cy, r * .9, 0, Math.PI * 2); c.fillStyle = g; c.fill(); c.restore();
      if (im) { const ih = r * .95, iw = ih * im.width / im.height; c.drawImage(im, cx - iw / 2, cy - ih * .62, iw, ih); }
      c.fillStyle = "#3d2c0b"; c.textAlign = "center"; c.font = font(700, 7.5, BD.fam); c.fillText("وزارة التربية", cx, cy + r * .55); return; }
    if (!im) return null; const w = Math.min(60 * MM, h * im.width / im.height), hh = w * im.height / im.width, x0 = alignRight ? x - w : x;
    if (!draw) return { x0, x1: x0 + w, y0: y, y1: y + hh }; c.drawImage(im, x0, y, w, hh); };
  const LOGO_POS = () => { const [k1, k2, ...km] = o.keys, out = [];
    if (k1) out.push([k1, W - 20 * MM, 10 * MM, 30 * MM, true]); if (k2) out.push([k2, 24 * MM, 30 * MM, 21 * MM, false]);
    km.forEach((k, i) => out.push([k, W / 2 - 15 * MM + (i - (km.length - 1) / 2) * 34 * MM, 4 * MM, 16 * MM, false])); return out; };
  const boxes = LOGO_POS().map(([k, x, y, h, r]) => drawLogo(null, L[k], k, x, y, h, r, false)).filter(Boolean);
  // المحتوى يتوسّط المساحة بين أعلى الشهادة والتوقيعات (يُقاس أولاً ثم يُرسم)
  // وإذا زاد الكلام عن المساحة (قبل الأمواج والتوقيعات) يُصغَّر كل النص بنسبة واحدة حتى يتسع
  const LIMIT = H - 50 * MM;
  const paint = (c, label) => { let k = 1, end = layout(c, label, 0, true, k);
    while (end > LIMIT && k > .62) { k *= .95; end = layout(c, label, 0, true, k); }
    layout(c, label, Math.max(0, Math.min((LIMIT - end) * .5, 22 * MM)), false, k); };
  const layout = (c, label, off, dry, k = 1) => {
    c.direction = "rtl"; c.imageSmoothingQuality = "high";
    try { c.fontKerning = "normal"; c.textRendering = "optimizeLegibility"; } catch (_) {}
    if (!dry) { c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); if (bg) c.drawImage(bg, 0, 0, W, H);
      for (const [k, x, yy, h, r] of LOGO_POS()) drawLogo(c, L[k], k, x, yy, h, r); }
    c.textAlign = "center"; c.textBaseline = "middle";
    let y = 17 * MM; const cx = W / 2;
    // نصف العرض المتاح حول المنتصف بين y0 و y1 بعيداً عن الشعارات بهامش 6 مم
    const hits = (y0, y1) => boxes.filter((b) => y1 > b.y0 - 2 * MM && y0 < b.y1 + 2 * MM);
    const freeHalf = (y0, y1) => Math.min(Infinity, ...hits(y0, y1).map((b) => (b.x1 < cx ? cx - b.x1 : b.x0 > cx ? b.x0 - cx : 0) - 6 * MM));
    const block = (text, w, pt, fam, lh, color, maxW, before = 0) => { pt *= k; y += before * k * MM; c.font = font(w, pt, fam); c.fillStyle = color;
      const h = pt * PT * lh, pad = Math.max(0, (h - pt * PT * 1.25) / 2); let mw = maxW * MM, lines = wrap(c, text, mw);
      for (let it = 0; it < 6; it++) {
        const fh = freeHalf(y + pad, y + lines.length * h - pad); if (2 * fh >= mw - 1) break;
        if (2 * fh < 120 * MM) { y = Math.max(...hits(y + pad, y + lines.length * h - pad).map((b) => b.y1)) + 2.5 * MM - pad; mw = maxW * MM; }
        else mw = 2 * fh;
        lines = wrap(c, text, mw);
      }
      for (const ln of lines) { if (!dry) c.fillText(ln, cx, y + h / 2); y += h; } };
    block(o.title, TS.w, TS.pt * sT, TS.fam, TS.lh, "#14254a", 230);
    // العنوان يبقى بمكانه فوق، وباقي الكلام يبدأ تحت الشعارات
    y = Math.max(y, ...boxes.map((b) => b.y1)) + off;
    block(o.intro, BD.w, 19 * sB, BD.fam, 1.9, "#1b1b1b", 180, 3);
    if (label) block(label, NM.w, 27 * sB, NM.fam, 1.5, o.nameColor, 229, 2);
    else if (dry) y += 16 * MM; else { y += 6 * MM; c.save(); c.setLineDash([2 * MM / 8, 6 * MM / 8]); c.strokeStyle = "#555"; c.lineWidth = .25 * MM; c.beginPath(); c.moveTo(cx - 75 * MM, y + 6 * MM); c.lineTo(cx + 75 * MM, y + 6 * MM); c.stroke(); c.restore(); y += 10 * MM; }
    // زخرفة ذهبية تحت الاسم
    y += 1 * MM; const oy = y + 2 * MM; if (!dry) {
    const gl = c.createLinearGradient(cx - 96 * MM, 0, cx - 4 * MM, 0); gl.addColorStop(0, "rgba(201,162,79,0)"); gl.addColorStop(1, "#c9a24f");
    const gr = c.createLinearGradient(cx + 96 * MM, 0, cx + 4 * MM, 0); gr.addColorStop(0, "rgba(201,162,79,0)"); gr.addColorStop(1, "#c9a24f");
    c.fillStyle = gl; c.fillRect(cx - 96 * MM, oy - .35 * MM, 92 * MM, .7 * MM); c.fillStyle = gr; c.fillRect(cx + 4 * MM, oy - .35 * MM, 92 * MM, .7 * MM);
    c.save(); c.translate(cx, oy); c.rotate(Math.PI / 4); c.fillStyle = "#c9a24f"; c.fillRect(-1.6 * MM, -1.6 * MM, 3.2 * MM, 3.2 * MM); c.restore(); }
    y = oy + 4 * MM;
    if (o.lines.length) for (const ln of o.lines) block(ln, BD.w, 18 * sB, BD.fam, 2.05, "#1b1b1b", 229, .3);
    else for (const w of [190, 150]) { y += 12 * MM; if (dry) continue; c.save(); c.setLineDash([2 * MM / 8, 6 * MM / 8]); c.strokeStyle = "#555"; c.lineWidth = .25 * MM; c.beginPath(); c.moveTo(cx - w / 2 * MM, y); c.lineTo(cx + w / 2 * MM, y); c.stroke(); c.restore(); }
    if (o.date) block(o.date, SM.w, 13 * sB, SM.fam, 1.6, "#333", 229, 2);
    if (dry) return y;
    // التوقيعات أسفل اليسار: الصفة بخط النص والاسم بخط الاسم
    o.signers.forEach((s, i) => { const x0 = 22 * MM + i * 85 * MM, w = 75 * MM, sx = x0 + w / 2; const sy = H - 21 * MM - (s.me && (sig || stamp) ? 16 * MM : 0);
      c.textAlign = "center"; c.fillStyle = "#8a6a2e"; const lh = 15 * sB * PT * 1.55;
      const rows = [[s.title || "", font(700, 14.5 * sB, BD.fam)], [s.name ? "أ/ " + s.name : "", font(NM.w, 15 * sB, NM.fam)]].filter((r) => r[0]);
      rows.forEach(([t, f], j) => { c.font = f; c.fillText(t, sx, sy - (rows.length - j) * lh + lh / 2); });
      if (s.me) { // نفس أحجام التوقيع والختم في باقي النماذج، مع الحفاظ على النسبة
        const fit = (im, mh, mw) => { const k = Math.min(mh * MM / im.height, mw * MM / im.width); return [im.width * k, im.height * k]; };
        const parts = [[sig, 10, 26], [stamp, 14, 22]].filter(([im]) => im).map(([im, mh, mw]) => [im, ...fit(im, mh, mw)]);
        let ix = sx - (parts.reduce((a, [, w]) => a + w, 0) + (parts.length - 1) * 3 * MM) / 2;
        for (const [im, w2, h2] of parts) { c.drawImage(im, ix, sy + 1 * MM + (14 * MM - h2) / 2, w2, h2); ix += w2 + 3 * MM; } }
      c.fillStyle = "#8a6a2e"; c.fillRect(x0, H - 21 * MM + 1 * MM, w, .35 * MM); });
  };
  // كل شهادة تُحفظ كملف صورة PNG في الذاكرة (أخف من base64 على الآيباد والآيفون)
  return (label, portrait) => new Promise((res) => {
    const cv = document.createElement("canvas"); cv.width = portrait ? H : W; cv.height = portrait ? W : H; cv.setAttribute("dir", "rtl"); cv.lang = "ar"; const c = cv.getContext("2d");
    if (portrait) { c.translate(H, 0); c.rotate(Math.PI / 2); }
    paint(c, label);
    const done = (url) => { cv.width = cv.height = 0; res(url); };
    if (cv.toBlob) cv.toBlob((b) => done(b ? URL.createObjectURL(b) : cv.toDataURL("image/png")), "image/png"); else done(cv.toDataURL("image/png"));
  });
}

// ---------------- لجان تقدير درجات الامتحان ----------------
// الاسم بلون الفئة: الجدد أحمر، الخبرة أخضر، رؤساء الأقسام أزرق، والباقي أسود. المستبعدات لا يظهرن.
export async function gradingForm(ctx) {
  const T = FORMS.grading, d = ctx.rec.data || {}, blank = !!d.blank;
  const isG = !d.purpose || d.purpose === T.purposes[0];
  const H = await headLogos(ctx, "grading");
  const yr = String(ctx.rec.academic_year || "").split("-");
  const rows0 = blank ? [] : (d.rows || []).filter((p) => !p.excl && ((p.name || "").trim() || (p.civil_id || "").trim()));
  const head = `<div class="gr-head"><div class="gr-logo">${H.r}</div><div class="gr-logo">${H.c}</div><div class="gr-logo">${H.l}</div></div>
    <div class="gr-title">${isG ? `<div>لجان تقدير درجات امتحان ( الفترة ${blank ? dots(18) : esc(d.period || "")} )</div>
      <div>للصف ${blank ? dots(35) : esc(d.grade || T.grade)} / في مجال <span class="gr-subj">${blank ? dots(25) : esc(d.subject || T.subject)}</span></div>`
      : `<div>${esc(d.purpose || "")}</div>${d.topic ? `<div>بعنوان : <span class="gr-subj">${esc(d.topic).replace(/\n/g, "<br>")}</span></div>` : ""}${d.date || d.place ? `<div class="gr-dp">${d.date ? `يوم ${esc(dayName(d.date))} الموافق ${esc(fmtDateSlash(d.date))}` : ""}${d.date && d.place ? " — " : ""}${d.place ? `المكان : ${esc(d.place)}` : ""}</div>` : ""}`}
      <div>للعام الدراسي ${esc(yr[0] || "")}${yr[1] ? " / " + esc(yr[1]) : ""} م</div></div>
    <div class="gr-region"><b>المنطقة التعليمية:</b> ${blank ? "" : esc(d.region ?? ctx.guide?.region ?? "")}</div>`;
  const COL = { std: "#000000", new: "#e00000", expert: "#00a03c", head: "#0050d0", guide: "#7b1fa2", ...(d.colors || {}) };
  // البنات ثم البنين ثم بدون اسم مدرسة، وعنوان لكل قسم
  const { sexGuess } = await import("../views/gradingDist.js");
  const sx = (p) => (sexGuess(p).sex === "m" ? "m" : "f");
  const gOf = (p) => (p.role === "مراقب" || p.cat === "guide" ? "obs" : !String(p.school || "").trim() ? "none" : sx(p));
  const ord = { obs: 0, f: 1, m: 2, none: 3 }, LBL = { obs: "المراقبون (الموجهون)", f: "البنات", m: "البنين", none: "بدون اسم مدرسة" };
  const sorted0 = blank || !isG ? rows0 : [...rows0].sort((a, b) => ord[gOf(a)] - ord[gOf(b)]);
  // «بدون اسم مدرسة» في صفحة مستقلة (فاصل صفحة؛ الهوامش وحدود الصفحة يضبطها التقسيم التلقائي للصفحات)
  const rowOf = (p) => `<tr class="gc-${p.cat || "std"}" style="color:${/^#[0-9a-f]{6}$/i.test(p.color || "") ? p.color : /^#[0-9a-f]{6}$/i.test(COL[p.cat || "std"] || "") ? COL[p.cat || "std"] : "#000"}"><td class="gr-name">${esc(p.name || "")}</td><td dir="ltr">${esc(p.civil_id || "")}</td><td dir="ltr">${esc(p.file_no || "")}</td><td>${esc(p.school || "")}</td><td>${esc(isG ? p.role || "" : p.note || "")}</td></tr>`;
  const main0 = isG && !blank ? sorted0.filter((p) => gOf(p) !== "none") : sorted0, none0 = isG && !blank ? sorted0.filter((p) => gOf(p) === "none") : [];
  const rows = []; let lastG = null;
  for (const p of main0) { if (isG && !blank && gOf(p) !== lastG) { lastG = gOf(p); rows.push(`<tr class="gr-sec"><td colspan="5">${LBL[lastG]}</td></tr>`); } rows.push(rowOf(p)); }
  if (!none0.length) for (let i = rows.length; i < T.minLines; i++) rows.push(`<tr><td class="gr-name">&nbsp;</td><td></td><td></td><td></td><td></td></tr>`);
  const colgroup = `<colgroup><col style="width:29%"><col style="width:19%"><col style="width:12%"><col style="width:20%"><col style="width:20%"></colgroup>`;
  const thead = `<tr><th>الاسم</th><th>الرقم المدني</th><th>رقم الملف</th><th>مركز العمل</th><th>${esc(isG ? "العمل في اللجنة" : d.last_col || "التوقيع")}</th></tr>`;
  const blocks = [{ html: head }];
  if (rows.length) blocks.push({ table: { cls: "gr-t", colgroup, thead, rows } });
  if (none0.length) {
    if (rows.length) blocks.push({ pageBreak: true });
    blocks.push({ html: `<div class="gr-title"><div>${esc(LBL.none)} (${none0.length})</div></div>` });
    blocks.push({ table: { cls: "gr-t", colgroup, thead, rows: none0.map(rowOf) } });
  }
  return { orientation: "portrait", fixedOrientation: true, cls: "t-gr", header: "", identity: "", footer: "", blocks };
}

// ---------------- توزيع لجان تقدير الدرجات على الأسئلة ----------------
export async function gradingDist(ctx) {
  const T = FORMS.grading, d = ctx.rec.data || {};
  const all = Array.isArray(d.dists) && d.dists.length ? d.dists : [{ name: "", ...(d.dist || {}) }];
  const dist = { ...(all[Math.min(Number(ctx.distIdx) || 0, all.length - 1)] || {}) };
  const rows = new Map((d.rows || []).filter((p) => !p.excl).map((p) => [p.id, p]));
  const COL = { std: "#000000", new: "#e00000", expert: "#00a03c", head: "#0050d0", guide: "#7b1fa2", ...(d.colors || {}) };
  const ok = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#000");
  const nm = (id) => { const p = rows.get(id); return p ? `<span style="color:${ok(p.color || COL[p.cat || "std"])}">${esc(p.name)}</span>` : ""; };
  const yr = String(ctx.rec.academic_year || "").split("-");
  const qOf = (str) => String(str || "").split(/[,،\s]+/).map((x) => x.trim()).filter(Boolean);
  const tqs = (t) => (t.qs ? qOf(t.qs) : Object.keys(t.q || {}).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b)));
  if ((dist.v || 0) < 3) dist.comms = (dist.comms || []).filter((c) => !/^لجنة السؤال (الأول|الثاني)/.test(String(c.label || "")));
  const head = `<div class="gd-title"><div>لجان تقدير درجات امتحان ( الفترة ${esc(d.period || "")} )</div>
      <div>للصف ${esc(d.grade || T.grade)} / في مجال ${esc(d.subject || T.subject)}</div>
      <div>للعام الدراسي ${esc(yr[0] || "")}${yr[1] ? " / " + esc(yr[1]) : ""} م</div></div>`;
  const blocks = [{ html: head }];
  if (all.length > 1 && dist.name && dist.split === false) blocks.push({ html: `<div class="gd-sex">لجنة ${esc(String(dist.name).replace(/^لجنة\s+/, "").replace(/^(بنين|بنات)$/, "ال$1"))}</div>` });
  const rev = (dist.review || []).filter(Boolean);
  const gnames = [...(dist.guide_list || []).map((n) => "أ. " + n.replace(/^أ\.\s*/, "")), String(dist.guides || "").trim()].filter(Boolean).join(" - ");
  if (gnames || rev.length) blocks.push({ html: `<table class="gd-box"><tr><th>لجنة المراجعة الفنية<br>منطقة ${esc(d.region || ctx.guide?.region || "الأحمدي")}</th></tr>
    <tr><td>${esc(gnames)}<div class="gd-sub">رؤساء أقسام أو معلمين خبرة</div><div class="gd-inline">${(dist.review || []).map((id, i) => `<span>${i + 1}- ${nm(id)}</span>`).join("")}</div></td></tr></table>` });
  if (blocks.length > 1) blocks.push({ pageBreak: true }); // صفحة الموجهات (لجنة المراجعة الفنية) مستقلة
  for (const c of dist.comms || []) {
    const cc = c.c || [], cells = [];
    for (let i = 0; i < Math.max(Number(c.nc) || 0, cc.length); i++) cells.push(`<td><b>${i + 1}-</b> ${nm(cc[i])}</td>`);
    const trs = []; for (let i = 0; i < cells.length; i += 3) trs.push(`<tr>${cells.slice(i, i + 3).join("")}${"<td></td>".repeat(Math.max(0, 3 - cells.slice(i, i + 3).length))}</tr>`);
    const rr = (c.r || []).filter(Boolean);
    blocks.push({ html: `<table class="gd-box gd-comm"><tr><th colspan="3">${esc(c.label || "")}</th></tr><tr><th colspan="3" class="gd-h2">اسماء المصححين</th></tr>${trs.join("")}
      ${rr.length ? `<tr><td colspan="3"><b>المراجع:</b> ${rr.map(nm).join(" - ")}</td></tr>` : ""}</table>` });
  }
  let lastSex = null, num = 0;
  (dist.tables || []).forEach((t) => {
    const sx = dist.split === false ? "" : t.sex || "f";
    if (blocks.length > 1) blocks.push({ pageBreak: true }); // كل طاولة في صفحة مستقلة (الأولى مع العنوان إن لم يسبقها شيء)
    if (sx !== lastSex) { if (sx) blocks.push({ html: `<div class="gd-sex">${sx === "m" ? "لجنة البنين" : "لجنة البنات"}</div>` }); lastSex = sx; num = 0; }
    num++;
    const qs = tqs(t);
    const ids = qs.flatMap((k) => [...((t.q || {})[k]?.c || []), (t.q || {})[k]?.r]).filter((x) => x && rows.has(x));
    blocks.push({ html: `<div class="gd-th"><span class="gd-n">(${ids.length} معلم)</span><span class="gd-t">طاولة (${num})</span></div>
      <table class="gd-tab"><colgroup><col style="width:14%"><col style="width:43%"><col style="width:43%"></colgroup>
      <tr><th>رقم السؤال</th><th>اسماء المصححين</th><th>اسماء المراجعين</th></tr>
      ${qs.map((k) => { const s = (t.q || {})[k] || {}; return `<tr><th>${esc(k)}</th><td>${(() => { const cs = (s.c || []).filter((id) => rows.has(id)); return cs.length > 2 ? `<div class="gd-grid">${cs.map((id, i) => `<span>${i + 1}- ${nm(id)}</span>`).join("")}</div>` : (cs.length ? cs : ["", ""]).map((id) => `<div>- ${nm(id)}</div>`).join(""); })()}</td><td><div>- ${nm(s.r)}</div></td></tr>`; }).join("")}</table>` });
  });
  return { orientation: "portrait", fixedOrientation: true, cls: "t-gd", header: "", identity: "", footer: "", blocks };
}
