// الإحصائيات: تُحسب مباشرة من السجلات الفعلية، وكل رقم مربوط بمصدره
import { api } from "../api.js";
import { state, opts, schoolById, termOpts, termMasc, G, setGuideData } from "../store.js";
import { esc, $, $$, dayName, fmtDate, toast, modal } from "../ui.js";
import { go, schoolOptions } from "../kit.js";
import { visitStatsContext, examStatsContext } from "../report/context.js";
import { STATS } from "../templates.js";

export default async function view(main, { name, params }) {
  const stats = () => view(main, { name, params });
  const termParam = params.term != null ? (params.term === "all" ? "all" : termMasc(params.term)) : (termOpts()[0] || "");
  const term = termParam === "all" ? "" : termParam;
  const termSel = `<select id="term" aria-label="الفصل الدراسي">${[["all", "كل الفصول"], ...termOpts().map((t) => [t, "الفصل " + t])].map(([v, l]) => `<option value="${esc(v)}" ${v === termParam ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")).toString();

  if (name === "stats-visits") {
    const school = params.school || "";
    const ctx = await visitStatsContext({ year: state.year, term, school });
    const p = qs({ year: state.year, term, school });
    const over = ctx.rows.filter((r) => r.visits.length > 3);
    main.innerHTML = `<div class="container">
      <div class="page-head"><div><h1>إحصائية زيارات المعلمين</h1><div class="sub">العام ${esc(state.year)} — تُحسب من سجلات زيارة المعلم مباشرة؛ كل زيارة تُحسب مرة واحدة</div></div>
        <div class="row"><a class="btn primary" href="#/print/stats-visits?${p}&auto=1">طباعة / PDF</a><a class="btn" href="#/print/stats-visits?${p}">معاينة</a><a class="btn" href="#/print/stats-visits?${p}&word=1">Word</a></div></div>
      <div class="toolbar">${termSel}<select id="school" aria-label="المدرسة">${schoolOptions(school).replace("— اختاري المدرسة —", "كل المدارس")}</select></div>
      <div class="tiles" style="margin-bottom:14px"><div class="tile"><span class="num">${ctx.total}</span><b>زيارة محسوبة</b><span>بلا تكرار</span></div>
        <div class="tile"><span class="num">${ctx.rows.filter((r) => r.visits.length).length}</span><b>معلماً تمت زيارتهم</b></div>
        <div class="tile"><span class="num">${ctx.rows.filter((r) => !r.visits.length && !r.reason).length}</span><b>لم تتم زيارتهم</b><span>بدون سبب مسجّل</span></div>
        <div class="tile"><span class="num">${ctx.rows.filter((r) => r.reason).length}</span><b>بعذر</b><span>إجازة، مجلس، وضع…</span></div></div>
      ${over.length ? `<div class="alert" style="margin-bottom:12px">${over.length} معلم لهم أكثر من 3 زيارات في هذه الفترة. النموذج الرسمي فيه 3 خانات فقط، فتظهر أول 3 زيارات في الطباعة، وتبقى البقية في سجل المعلم.</div>` : ""}
      ${ctx.rows.length ? `<div class="tbl-wrap"><table class="data"><thead><tr><th>م</th><th>المدرسة</th><th>اسم المعلم</th><th>الزيارة الأولى</th><th>الزيارة الثانية</th><th>الزيارة الثالثة</th><th>سبب عدم الزيارة</th></tr></thead><tbody>
        ${ctx.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.school)}</td><td>${esc(r.teacher)}</td>
          ${[0, 1, 2].map((k) => { const v = r.visits[k]; return `<td>${v ? `<a class="src-link" href="#/${v.src === "sv" ? "school-visits" : "teacher-visits"}/${v.id}" title="${v.src === "sv" ? "من زيارة الموجه للمدرسة" : "فتح الزيارة المصدر"}">${dayName(v.date)} ${fmtDate(v.date)}</a><br><small>${esc(v.cls)}</small>` : ""}</td>`; }).join("")}
          <td>${r.visits.length >= 3 ? "" : term ? `<select class="why" data-t="${r.teacher_id}" aria-label="سبب عدم زيارة ${esc(r.teacher)}"><option value="">—</option>${[...new Set([...opts("no_visit_reasons"), r.reason].filter(Boolean))].map((o) => `<option ${o === r.reason ? "selected" : ""}>${esc(o)}</option>`).join("")}<option value="__write">✍️ اكتبي السبب…</option></select>` : `<span class="why-t">${esc(r.reason)}</span>`}</td></tr>`).join("")}</tbody></table></div>`
        : `<div class="empty">لا توجد أسماء معلمات بعد. <a href="#/schools">أضيفيها من صفحة المدارس</a></div>`}
      <p class="hint">اضغطي على أي تاريخ لفتح الزيارة التي جاء منها. إذا لم تُزر المعلمة لسبب (إجازة دراسية، مجلس، وضع…) اختاريه من «سبب عدم الزيارة»${term ? "" : " بعد اختيار الفترة"}، فيظهر في الطباعة مكان الزيارات الناقصة.</p></div>`;
    const nav = () => go(`#/stats-visits?${qs({ term: $("#term", main).value, school: $("#school", main).value })}`);
    $("#term", main).onchange = nav; $("#school", main).onchange = nav;
    $$("select.why", main).forEach((sel) => (sel.onchange = async () => {
      const i = state.teachers.findIndex((t) => t.id === sel.dataset.t); if (i < 0) return;
      if (sel.value === "__write") {
        const txt = await modal({ title: "سبب عدم الزيارة", body: `<div class="f"><label for="why-txt">اكتبي السبب</label><input id="why-txt" type="text" placeholder="مثال: مهمة رسمية"></div>`,
          actions: [{ label: "إلغاء", value: null }, { label: "حفظ", kind: "primary", value: (b) => b.querySelector("#why-txt").value.trim() }] });
        if (!txt) { stats(); return; }
        sel.insertAdjacentHTML("afterbegin", `<option>${esc(txt)}</option>`); sel.value = txt;
      }
      const t = state.teachers[i], key = `${state.year}|${term}`;
      const no_visit = { ...(t.data?.no_visit || {}) };
      if (sel.value) no_visit[key] = sel.value; else delete no_visit[key];
      sel.disabled = true;
      try { state.teachers[i] = await api.update(t.id, { data: { ...(t.data || {}), no_visit } }, t.version); toast("حُفظ السبب"); stats(); }
      catch (e) { toast("تعذر الحفظ: " + e.message, "error"); sel.disabled = false; }
    }));
    return;
  }

  const examType = name === "stats-practical" ? "practical" : "theory";
  const versions = STATS[examType].versions;
  const version = params.version || versions[0].id;
  const ctx = await examStatsContext({ year: state.year, term, examType, version });
  const p = qs({ year: state.year, term, type: examType, version });
  main.innerHTML = `<div class="container">
    <div class="page-head"><div><h1>إحصائية متابعة الامتحان ${examType === "theory" ? "النظري" : "العملي"}</h1><div class="sub">العام ${esc(state.year)} — من سجلات «متابعة الامتحانات»</div></div>
      <div class="row"><a class="btn" href="#/exams/new?type=${examType}">+ متابعة امتحان</a><a class="btn primary" href="#/print/stats-exams?${p}&auto=1">طباعة / PDF</a><a class="btn" href="#/print/stats-exams?${p}">معاينة</a><a class="btn" href="#/print/stats-exams?${p}&word=1">Word</a></div></div>
    <div class="toolbar">${termSel}${versions.length > 1 ? `<select id="ver" aria-label="إصدار القالب">${versions.map((v) => `<option value="${v.id}" ${v.id === version ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select>` : ""}</div>
    ${versions.length > 1 ? `<p class="hint">يوجد إصداران رسميان لهذا القالب يختلفان في العنوان فقط: «للفترة الدراسية» (2025-2026) و«للفصل الدراسي» (2024-2025). اختاري المطلوب.</p>` : ""}
    ${ctx.vertical && ctx.groups.length ? `<div class="tbl-wrap"><table class="data"><thead><tr><th>م</th><th>المدرسة</th><th>امتحان الصف</th><th>اليوم والتاريخ</th></tr></thead><tbody>
      ${ctx.groups.map((g, gi) => g.exams.map((e, k) => `<tr${k ? "" : ' style="border-top:2px solid var(--line-strong,#999)"'}><td>${k ? "" : gi + 1}</td><td>${k ? "" : `<b>${esc(g.school)}</b>`}</td><td>${esc(e.grade)}</td><td>${e.id ? `<a class="src-link" href="#/exams/${e.id}">${dayName(e.date)} ${fmtDate(e.date)}</a>` : e.date ? `${dayName(e.date)} ${fmtDate(e.date)}` : ""}</td></tr>`).join("")).join("")}
      </tbody></table></div><p class="hint">${ctx.total} متابعة في ${ctx.groups.length} مدرسة — مدرسة مدرسة، والصفوف والتواريخ تحت بعض.</p>`
      : ctx.rows.length ? `<div class="tbl-wrap"><table class="data"><thead><tr><th>م</th><th>المدرسة</th><th>امتحان الصف</th><th>اليوم والتاريخ</th><th>امتحان الصف</th><th>اليوم والتاريخ</th><th>امتحان الصف</th><th>اليوم والتاريخ</th></tr></thead><tbody>
      ${ctx.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.school)}</td>${[0, 1, 2].map((k) => { const e = r.exams[k]; return e ? `<td>${esc(e.grade)}</td><td><a class="src-link" href="#/exams/${e.id}">${dayName(e.date)} ${fmtDate(e.date)}</a></td>` : "<td></td><td></td>"; }).join("")}</tr>`).join("")}
      </tbody></table></div><p class="hint">${ctx.total} متابعة. إذا زادت متابعات المدرسة عن 3 تنتقل إلى صف إضافي لنفس المدرسة.</p>`
      : `<div class="empty"><h2>لا توجد متابعات ${examType === "theory" ? "نظرية" : "عملية"} في هذه الفترة</h2><div class="row"><a class="btn primary" href="#/exams/new?type=${examType}">+ متابعة امتحان</a></div></div>`}</div>`;
  const nav = () => go(`#/${name}?${qs({ term: $("#term", main).value, version: $("#ver", main)?.value })}`);
  $("#term", main).onchange = nav; $("#ver", main) && ($("#ver", main).onchange = nav);
  if (examType === "practical") manualPractical(main, term, () => view(main, { name, params: { ...params, term } }));
}

// إدخال يدوي لإحصائية العملي (مثل ورقة التعبئة): بطاقة لكل مدرسة — المدرسة، ثم لكل صف (العاشر / الحادي عشر / الثاني عشر) اليوم والتاريخ.
// تُحفظ في بياناتك وتظهر في الإحصائية والطباعة مدرسة مدرسة
function manualPractical(main, term, rerender) {
  const key = `${state.year}|${term || ""}|practical`;
  const all = () => ({ ...(G().exam_manual || {}) });
  const GR = ["العاشر", "الحادي عشر", "الثاني عشر"];
  const rid = () => Math.random().toString(36).slice(2, 10);
  // تحويل الصيغة القديمة (صف لكل سطر) إلى بطاقات مدارس
  let cards = [];
  for (const r of all()[key] || []) {
    if (r.dates) { cards.push({ id: r.id || rid(), school: r.school || "", dates: { ...r.dates } }); continue; }
    let c = cards.find((x) => x.school === (r.school || "") && !(x.dates[r.grade]));
    if (!c) { c = { id: rid(), school: r.school || "", dates: {} }; cards.push(c); }
    if (r.grade) c.dates[r.grade] = r.date || ""; else if (r.date) c.dates[GR[0]] ||= r.date;
  }
  const schools = state.schools.map((s) => s.title).filter(Boolean);
  const box = document.createElement("section");
  box.className = "panel"; box.style.marginTop = "14px";
  main.querySelector(".container").insertBefore(box, main.querySelector(".container > .tbl-wrap, .container > .empty"));
  let timer = null;
  const save = (now) => { clearTimeout(timer); const run = async () => { const a = all(); a[key] = cards.filter((c) => (c.school || "").trim() || Object.values(c.dates).some(Boolean)); await setGuideData("exam_manual", a); }; if (now) return run(); timer = setTimeout(run, 600); };
  const paint = () => {
    box.innerHTML = `<div class="page-head" style="margin-bottom:6px"><h2>تعبئة المدارس</h2><div class="toolbar" style="margin:0"><button class="btn primary" id="mp-add">+ مدرسة</button><button class="btn" id="mp-done">تحديث الإحصائية</button></div></div>
      <p class="hint" style="margin-top:0">لكل مدرسة: اكتبي اسمها، ثم تاريخ امتحان كل صف (اليوم يطلع تلقائياً). اتركي الصف فارغاً إن لم يُتابَع.</p>
      <datalist id="mp-sch">${schools.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
      ${cards.length ? cards.map((c, ci) => `<div class="panel" data-c="${c.id}" style="padding:10px;margin:8px 0">
        <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>${ci + 1}.</b><label style="width:auto;margin:0"><b>المدرسة</b></label><input data-k="school" list="mp-sch" value="${esc(c.school || "")}" placeholder="اسم المدرسة" style="flex:1;min-width:180px"><button class="btn small ghost" data-x style="color:var(--bad)">حذف المدرسة</button></div>
        ${GR.map((g) => `<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;padding-inline-start:18px">
          <b style="flex-basis:100%">- الصف ${esc(g)}</b>
          <span class="hint">اليوم</span><span data-day="${esc(g)}" style="min-width:70px;border:1px solid var(--line);border-radius:8px;padding:6px 10px;text-align:center">${c.dates[g] ? esc(dayName(c.dates[g])) : "—"}</span>
          <span class="hint">التاريخ</span><input data-g="${esc(g)}" type="date" value="${esc(c.dates[g] || "")}"></div>`).join("")}
      </div>`).join("") : `<p class="hint">لا توجد مدارس — اضغطي «+ مدرسة».</p>`}`;
    $$("[data-c]", box).forEach((el) => {
      const c = cards.find((x) => x.id === el.dataset.c);
      $("[data-k=school]", el).oninput = (e) => { c.school = e.target.value; save(); };
      $$("[data-g]", el).forEach((inp) => (inp.onchange = inp.oninput = () => { c.dates[inp.dataset.g] = inp.value; const d = el.querySelector(`[data-day="${inp.dataset.g}"]`); if (d) d.textContent = inp.value ? dayName(inp.value) : "—"; save(); }));
      $("[data-x]", el).onclick = () => { cards = cards.filter((x) => x !== c); save(true); paint(); };
    });
    $("#mp-add", box).onclick = () => { cards.push({ id: rid(), school: "", dates: {} }); paint(); $$("[data-c]", box).pop()?.querySelector("[data-k=school]")?.focus(); };
    $("#mp-done", box).onclick = async () => { await save(true); toast("حُفظت"); rerender(); };
  };
  paint();
}
