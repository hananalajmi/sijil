// تجميع إنجازات الفصل الدراسي من ملفات «الإنجازات الشهرية» المشتركة، على هيئة ملف
// «إنجازات اللجنة الفنية المشتركة لمادة الكيمياء – الفصل الأول» (طولي): غلاف، المحتوى، ثم المجالات، ثم الصور.
// البنود المتكررة بين الأشهر تُدمج (وتُجمع أسماؤها)، والصفوف المتطابقة تُدمج (وتُجمع صورها). الصفوف مرتبة بالتاريخ.
import { api } from "../api.js";
import { esc, fmtDateSlash, dayName } from "../ui.js";
import { SHARED_ACH, MONTHLY_ACH, COVER_LINES, FIRST_SUPERVISOR } from "../templates.js";
import { G, officialDates } from "../store.js";
import { val, img, headLogos, logoRow } from "./builders.js";

export const TERM_MONTHS = { "الأول": [9, 10, 11, 12, 1], "الثاني": [2, 3, 4, 5, 6] };
const termKey = (t) => (/ثان/.test(t || "") ? "الثاني" : "الأول");
const norm = (v) => String(v || "").replace(/\s+/g, " ").trim();
const nlbr = (t) => esc(t || "").replace(/\n/g, "<br>");
const splitN = (v) => String(v || "").split(/[،,\n]+/).map((x) => x.trim()).filter(Boolean);
const PARTS = Object.fromEntries(SHARED_ACH.sections.flatMap((s) => s.parts).map((p) => [p.key, p]));

// الأشهر (yyyy-mm) لفصل من عام دراسي «2026-2027»
export function termMonthList(year, term) {
  const [a, b] = String(year || "").split("-").map(Number);
  return TERM_MONTHS[termKey(term)].map((m) => `${m >= 8 ? a : b}-${String(m).padStart(2, "0")}`);
}

// مواعيد اجتماعات اللجنة الفنية من التقويم (التواريخ الثابتة + تواريخي الهامة) لأشهر معينة، كصفوف جدول «اجتماع مكتب التوجيه»
const isCommittee = (t) => /اللجن[ةه]\s*الفني[ةه]/.test(t || "");
export async function committeeMeetings(months) {
  const inM = (d) => months.includes(String(d || "").slice(0, 7));
  const out = [];
  for (const o of officialDates()) if ((isCommittee(o.title) || isCommittee(o.details)) && inM(o.from))
    out.push({ meeting: o.details || o.title, date: o.from, date_to: o.to > o.from ? o.to : "", place: "", target: "", manager: "" });
  const mine = await api.list({ kind: "important_date" }).catch(() => []);
  for (const r of mine) if (isCommittee(r.title) && inM(r.record_date))
    out.push({ meeting: r.title, date: r.record_date, date_to: r.data?.end_date > r.record_date ? r.data.end_date : "", place: r.data?.place || "", target: r.data?.target || "", manager: r.data?.manager || "" });
  // تاريخ واحد = اجتماع واحد (تفاصيل تاريخي الهام أولى لأنها أكمل)
  const byDate = new Map(); for (const x of out) { const ex = byDate.get(x.date); if (!ex || (x.place && !ex.place)) byDate.set(x.date, ex ? { ...ex, ...Object.fromEntries(Object.entries(x).filter(([, v]) => v)) } : x); }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
// هل في الجدول اجتماع للجنة بنفس التاريخ؟
export const hasMeetingOn = (rows, date) => (rows || []).some((r) => r.date === date && (isCommittee(r.meeting) || !norm(r.meeting) || /اجتماع/.test(r.meeting || "")));

export async function termAchContext(p) {
  const months = termMonthList(p.year, p.term);
  const all = (await api.list({ kind: "shared_achievements" })).filter((r) => !r.data?.doc && months.includes(r.data?.month) && (r.section_id || "") === (p.section || ""));
  all.sort((x, y) => x.data.month.localeCompare(y.data.month));
  const sec = p.section ? (await api.sections().catch(() => [])).find((x) => x.id === p.section) : null;
  const bullets = {}, rows = {};
  for (const r of all) {
    const d = r.data || {};
    for (const [key, part] of Object.entries(PARTS)) {
      const list = d[key] || [];
      if (part.type === "bullets") {
        const out = (bullets[key] ||= new Map());
        for (const b of list) {
          const k = norm(b.text); if (!k && !norm(b.names)) continue;
          const ex = out.get(k || "#" + b.id);
          if (ex) ex.names = [...new Set([...ex.names, ...splitN(b.names)])];
          else out.set(k || "#" + b.id, { text: b.text || "", names: splitN(b.names) });
        }
      } else if (part.type === "table") {
        const out = (rows[key] ||= new Map());
        for (const x of list) {
          const sig = part.cols.map(([c]) => norm(x[c])).join("|") + "|" + (x.date_to || "");
          if (!sig.replace(/\|/g, "") && !(x.photos || []).length) continue;
          const ex = out.get(sig);
          if (ex) ex.photos = [...new Set([...(ex.photos || []), ...(x.photos || [])])];
          else out.set(sig, { ...x, photos: [...(x.photos || [])] });
        }
      }
    }
  }
  if (p.cal !== "0") {
    const om = (rows.office_meetings ||= new Map()), cur = [...om.values()];
    for (const m of await committeeMeetings(months)) if (!hasMeetingOn(cur, m.date)) om.set("cal|" + m.date, { ...m, photos: [] });
  }
  // البنود: إذا ما انكتبت في صف الاجتماع، تُؤخذ من «التقرير الأسبوعي للتوجيه الفني» لنفس تاريخ الاجتماع
  const wm = all.length || rows.office_meetings?.size ? (await api.list({ kind: "shared_achievements" }).catch(() => [])).filter((r) => r.data?.doc === "weekly_meeting" && r.data?.meeting_date) : [];
  for (const m of (rows.office_meetings || new Map()).values()) {
    if (norm(m.items) || !m.date) continue;
    const w = wm.find((r) => r.data.meeting_date === m.date && (r.data.items || []).length);
    if (w) m.items = w.data.items.join("\n");
  }
  const byDate = (a) => a.map((r, i) => [r, i]).sort(([x, i], [y, j]) => (x.date ? 0 : 1) - (y.date ? 0 : 1) || (x.date || "").localeCompare(y.date || "") || i - j).map(([r]) => r);
  const observer = all.map((r) => r.data?.observer_name).filter(Boolean).pop() || G().first_supervisor || FIRST_SUPERVISOR.name;
  return {
    kind: "term_ach", year: p.year, term: termKey(p.term), months, count: all.length, sectionName: sec?.name || "",
    stage: all.map((r) => r.data?.stage).filter(Boolean).pop() || SHARED_ACH.stage,
    title: p.title || "", prep: p.prep ?? G().full_name ?? "", head: { title: p.headTitle || "", name: p.headName || "" }, observer,
    coverLines: G().cover?.lines?.length ? G().cover.lines : COVER_LINES,
    bullets: Object.fromEntries(Object.entries(bullets).map(([k, m]) => [k, [...m.values()]])),
    rows: Object.fromEntries(Object.entries(rows).map(([k, m]) => [k, byDate([...m.values()])])),
  };
}

const dateTxt = (r) => {
  if (!r.date) return "";
  const one = (d) => `${esc(dayName(d))}<br>${fmtDateSlash(d)}`;
  return r.date_to && r.date_to > r.date ? `${one(r.date)}<br>إلى<br>${one(r.date_to)}` : one(r.date);
};
const dateLine = (r) => (!r.date ? "" : r.date_to && r.date_to > r.date ? `${esc(dayName(r.date))} ${fmtDateSlash(r.date)} – ${esc(dayName(r.date_to))} ${fmtDateSlash(r.date_to)}` : `${esc(dayName(r.date))} ${fmtDateSlash(r.date)}`);
const ORD = ["أولاً", "ثانياً", "ثالثاً", "رابعاً", "خامساً", "سادساً", "سابعاً", "ثامناً", "تاسعاً", "عاشراً", "حادي عشر", "ثاني عشر"];

export async function termAch(ctx) {
  const yTxt = ctx.year ? ctx.year.split("-").reverse().join("-") : "";
  const subj = norm(G().subject);
  const title = ctx.title || `إنجازات التوجيه الفني${subj ? " لمادة " + (subj.startsWith("ال") ? subj : "ال" + subj) : " للعلوم"}`;
  const region = SHARED_ACH.region;
  const sigs = [
    [SHARED_ACH.observer.replace(/ في /, "<br>في "), ctx.observer ? "أ. " + esc(ctx.observer) : ""],
    ctx.head.name ? [esc(ctx.head.title || "رئيس اللجنة الفنية المشتركة"), "أ. " + esc(ctx.head.name)] : null,
    [esc(MONTHLY_ACH.director.title).replace(/ للعلوم/, "<br>للعلوم"), "أ / " + esc(MONTHLY_ACH.director.name)],
  ].filter(Boolean);
  const cover = `<div class="ta-cover">
    ${logoRow(await headLogos(ctx, "term_ach"), "ta-logos")}
    <div class="ta-lines">${ctx.coverLines.map((l) => `<div>${esc(l)}</div>`).join("")}<div>العام الدراسي ${esc(yTxt)}م</div></div>
    <div class="ta-title">${esc(title)}</div>
    <div class="ta-term">الفصل الدراسي ${esc(ctx.term)}</div>
    <div class="ta-sub">${[ctx.sectionName || (subj ? "توجيه " + (subj.startsWith("ال") ? subj : "ال" + subj) : ""), ctx.stage, region].filter(Boolean).map(esc).join(" – ")}</div>
    ${ctx.prep ? `<div class="ta-prep">إعداد: أ. ${esc(ctx.prep)}</div>` : ""}
    <div class="ta-year">${esc(yTxt)}م</div>
    <div class="ta-sigs" style="grid-template-columns:repeat(${sigs.length},1fr)">${sigs.map(([t, n]) => `<div><div>${t}</div><div>${n}</div></div>`).join("")}</div>
  </div>`;

  // المجالات بالترتيب؛ ما يخلو من أي محتوى لا يُطبع
  const B = (k) => ctx.bullets[k] || [], R = (k) => ctx.rows[k] || [];
  const bulletsHtml = (k) => B(k).map((b) => `<div class="ta-li"><span class="ta-dot">•</span><span>${nlbr(b.text)}${b.names.length ? ` <span class="ta-red">( ${esc(b.names.join("، "))} )</span>` : ""}</span></div>`);
  const table = (k, cols, sub) => {
    const part = PARTS[k], list = R(k);
    if (!list.length) return null;
    const rows = list.map((r) => `<tr>${cols.map(([c]) => `<td class="${c === "date" ? "c-date" : c === "task" ? "tl" : ""}">${c === "date" ? dateTxt(r) : nlbr(r[c])}</td>`).join("")}</tr>`);
    return { sub, table: { cls: `grid ta-t ta-${part.key}`, colgroup: `<colgroup>${cols.map(([c]) => `<col${c === "date" ? ' style="width:28mm"' : c === "guide" && k !== "tasks" ? ' style="width:30mm"' : ""}>`).join("")}</colgroup>`,
      thead: `<tr>${cols.map(([, l]) => `<th>${esc(l)}</th>`).join("")}</tr>`, rows } };
  };
  const C = (k) => PARTS[k].cols;
  // الكتب والمناهج: جدول «المجال | ما تم إنجازه»، والبنود تتوزع على المجالات حسب كلماتها
  const BOOK_AREAS = [["نقد المنهج ورأي الميدان", /نقد|رأي\s*الميدان|ملاحظات/], ["بنك الأسئلة", /بنك|بنوك/], ["التوجيهات الفنية", /توجيهات|التوجيه/],
    ["تأليف المنهج", /تأليف|مؤلف/], ["توزيع المنهج", /توزيع/], ["متابعة المناهج", /./]];
  const booksTable = async () => {
    const list = [...B("books"), ...R("books_ph").map((r) => ({ text: r.work || "", names: splitN(r.guide), photos: r.photos || [], date: r.date }))];
    if (!list.length) return null;
    const groups = BOOK_AREAS.map(([n]) => [n, []]);
    for (const b of list) groups[BOOK_AREAS.findIndex(([, re]) => re.test(b.text))][1].push(b);
    const withPh = list.some((b) => (b.photos || []).length);
    const rows = [];
    for (const [n, l] of groups.filter(([, l]) => l.length)) {
      const pics = []; for (const id of l.flatMap((b) => b.photos || []).slice(0, 4)) pics.push(`<div class="ta-mpc">${await img(id, "ta-pimg")}</div>`);
      rows.push(`<tr><td class="ta-area">${esc(n)}</td><td class="tl">${l.map((b) => `<div class="ta-ach">${nlbr(b.text)}${b.date ? ` <span class="ta-dt">(${fmtDateSlash(b.date)})</span>` : ""}${b.names.length ? ` <span class="ta-red">( ${esc(b.names.join("، "))} )</span>` : ""}</div>`).join("")}</td>${withPh ? `<td class="c-mph">${pics.length ? `<div class="ta-mpics n${pics.length}">${pics.join("")}</div>` : ""}</td>` : ""}</tr>`);
    }
    return { table: { cls: "grid ta-t ta-books", colgroup: `<colgroup><col style="width:34mm"><col>${withPh ? '<col style="width:62mm">' : ""}</colgroup>`, thead: `<tr><th>المجال</th><th>ما تم إنجازه</th>${withPh ? "<th>الصور</th>" : ""}</tr>`, rows } };
  };
  // اجتماعات اللجنة الفنية: اليوم والتاريخ | الصور | البنود
  const meetTable = async () => {
    const list = R("office_meetings"); if (!list.length) return null;
    const rows = [];
    for (const r of list) {
      const pics = []; for (const id of (r.photos || []).slice(0, 4)) pics.push(`<div class="ta-mpc">${await img(id, "ta-pimg")}</div>`);
      const its = String(r.items || "").split("\n").map((x) => x.replace(/^[\s\-•\d.)]+/, "").trim()).filter(Boolean);
      rows.push(`<tr><td class="c-date"><b>${dateTxt(r)}</b>${norm(r.meeting) && !/اللجن[ةه]\s*الفني[ةه]/.test(r.meeting) ? `<div class="ta-mn">${nlbr(r.meeting)}</div>` : ""}</td>
        <td class="c-mph">${pics.length ? `<div class="ta-mpics n${pics.length}">${pics.join("")}</div>` : ""}</td>
        <td class="tl">${its.length ? `<ul class="ta-items">${its.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</td></tr>`);
    }
    return { table: { cls: "grid ta-t ta-meet", colgroup: '<colgroup><col style="width:30mm"><col style="width:68mm"><col></colgroup>', thead: "<tr><th>اليوم والتاريخ</th><th>الصور</th><th>البنود</th></tr>", rows } };
  };
  const pick = (k, order) => order.map((c) => C(k).find(([x]) => x === c)).filter(Boolean);
  const sections = [
    { t: "اجتماعات اللجنة الفنية", items: [
      await meetTable(),
      table("team_meetings", C("team_meetings"), "اجتماعات الفرق")] },
    { t: "مجال الكتب والمناهج الدراسية", items: [await booksTable()] },
    { t: "مجال المعلم", items: [{ bullets: bulletsHtml("teacher") }] },
    { t: "مجال المتعلم", items: [{ bullets: bulletsHtml("learner") }] },
    { t: "مجال الإنماء المهني", items: [
      table("delivered", [["guide", "اسم الموجه"], ["event", "الفعالية"], ["date", "اليوم والتاريخ"], ["place", "المكان"], ["target", "الفئة المستهدفة"]], "الورش والدورات والفعاليات التي قدمها الموجهون"),
      table("attended", [["guide", "اسم الموجه"], ["event", "الفعالية"], ["date", "اليوم والتاريخ"], ["place", "المكان"]], "الدورات والمؤتمرات والملتقيات والورش التي حضرها الموجهون"),
      table("pd", [["event", "العمل ( الفعالية )"], ["date", "اليوم والتاريخ"], ["target", "الفئة المستهدفة"], ["presenter", "تقديم مركز العمل"]], "التنمية المهنية")] },
    { t: "مجال الأنشطة والمسابقات", items: [{ bullets: bulletsHtml("activities") }] },
    { t: "مجال التقويم والامتحانات", items: [{ bullets: bulletsHtml("exams") }] },
    { t: "مجال مشرفي المختبرات", items: [{ bullets: bulletsHtml("labs") }] },
    { t: "أعمال الموجهين في مكتب التوجيه والفرق", items: [table("tasks", pick("tasks", ["guide", "task"]))] },
  ].map((s) => ({ ...s, items: s.items.filter((x) => x && (x.table || x.bullets?.length)) })).filter((s) => s.items.length);

  // الصور: كل فعالية لها صور، بالتاريخ
  const photoRows = [];
  for (const k of ["delivered", "attended", "team_meetings", "pd"])
    for (const r of R(k)) if ((r.photos || []).length) photoRows.push({ k, r });
  photoRows.sort((a, b) => (a.r.date || "9").localeCompare(b.r.date || "9"));

  const blocks = [];
  sections.forEach((s, si) => {
    let head = `<div class="ta-h">${ORD[si]}: ${esc(s.t)}</div>`;
    for (const it of s.items) {
      const sub = it.sub ? `<div class="ta-sub2">${esc(it.sub)}</div>` : "";
      if (it.table) blocks.push({ table: { ...it.table, before: head + sub } });
      else blocks.push({ group: { cls: "ta-bul", head: head + sub, items: it.bullets } });
      head = "";
    }
  });
  if (photoRows.length) {
    let head = `<div class="ta-h">${ORD[sections.length]}: صور توضيحية (التوثيق بالصور)</div>`;
    for (const { r } of photoRows) {
      const pics = []; for (const id of r.photos.slice(0, 3)) pics.push(`<div class="ta-pc">${await img(id, "ta-pimg")}</div>`);
      const nm = r.event || r.meeting || r.team || "";
      blocks.push({ html: `${head}<div class="ta-ph"><table class="ta-pt"><tbody>
        <tr><th>اسم الفعالية</th><td>${nlbr(nm)}</td></tr><tr><th>اليوم / التاريخ</th><td>${dateLine(r)}</td></tr>
        <tr><th>مكان الفعالية</th><td>${nlbr(r.place)}</td></tr>${r.guide || r.manager ? `<tr><th>اسم الموجه</th><td>${nlbr(r.guide || r.manager)}</td></tr>` : ""}</tbody></table>
        <div class="ta-pics n${pics.length}">${pics.join("")}</div></div>` });
      head = "";
    }
  }
  if (!blocks.length) blocks.push({ html: `<div class="ta-empty">لا توجد إنجازات في ملفات أشهر الفصل ${esc(ctx.term)} (${esc(ctx.year)})${ctx.sectionName ? " لقسم " + esc(ctx.sectionName) : ""}.</div>` });
  const titles = [...sections.map((s) => s.t), ...(photoRows.length ? ["صور توضيحية"] : [])];
  const intro = `فيما يلي نستعرض ما تم إنجازه في أعمال ${ctx.sectionName ? "توجيه " + esc(ctx.sectionName) : "التوجيه الفني"} بـ${esc(region)} خلال الفصل الدراسي ${esc(ctx.term)} للعام الدراسي ${esc((ctx.year || "").replace("-", "/"))}م.`;
  const toc = `<div class="ta-toc-w"><table class="ta-toc"><thead><tr><th>البند</th><th>الموضوع</th></tr></thead><tbody>
    ${titles.map((t, i) => `<tr><td>${ORD[i]}</td><td>${esc(t)}</td></tr>`).join("")}</tbody></table><p class="ta-intro">${intro}</p></div>`;
  blocks.push({ html: `<div class="ta-end"><div>${ctx.prep ? `الموجه الفني<br>أ. ${esc(ctx.prep)}` : ""}</div><div>${SHARED_ACH.observer.replace(/ في /, "<br>في ")}<br>${ctx.observer ? "أ. " + val(ctx.observer) : ""}</div></div>` });
  return { orientation: "portrait", cls: "t-ta", covers: [cover, toc], header: "", identity: "", footer: "", blocks };
}
