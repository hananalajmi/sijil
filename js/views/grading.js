// لجان تقدير درجات الامتحان (نموذج: الاسم، الرقم المدني، مركز العمل، العمل في اللجنة)
// التعبئة من ميزانية المدارس (معلمو كل مدرسة)، والتوزيع مصححان لكل مراجع،
// واستبعاد (حالات خاصة / غير ملتزمة بالحضور / إحالة)، وتلوين الاسم حسب الفئة.
import { api } from "../api.js";
import { state, G } from "../store.js";
import { esc, $, $$, today, toast, modal, confirmBox } from "../ui.js";
import { field, bindFields, recordPage } from "../kit.js";
import { FORMS } from "../templates.js";
import { normCivil, paintCivil } from "./forms.js";
import { distPanel, sexOf, sexGuess } from "./gradingDist.js";

const T = FORMS.grading;
const rid = () => Math.random().toString(36).slice(2, 10);
const CATS = [["", "⚫ معلم"], ["new", "🔴 معلم جديد"], ["expert", "🟢 معلم خبرة"], ["head", "🔵 رئيس قسم"], ["guide", "🟣 موجه فني"]];
// ألوان الفئات (تُغيَّر من القائمة وتُحفظ معها): يتلوّن السطر كله
export const DEF_COLORS = { std: "#000000", new: "#e00000", expert: "#00a03c", head: "#0050d0", guide: "#7b1fa2" };
export const rowColor = (d, p) => (/^#[0-9a-f]{6}$/i.test(p?.color || "") ? p.color : colorOf(d, p?.cat));
export const colorOf = (d, cat) => ({ ...DEF_COLORS, ...(d?.colors || {}) })[cat || "std"] || "#000000";
const ROLES = ["مصحح", "مراجع", "مراقب"]; // المراقب (الموجهون) لا يدخل توزيع الطاولات
const EXCL = ["حالات خاصة", "غير ملتزمة بالحضور", "إحالة"];
const schoolTitle = (id) => state.schools.find((s) => s.id === id)?.title || "";
// اسم الموجه الذي أضاف الصف (يظهر في الشاشة فقط، لا في المطبوع)
const myName = () => String(G().full_name || state.profile?.full_name || "").trim();
// مطابقة اسم مختصر (كلمتان فأكثر) مع الاسم الكامل، بشرط ألا يطابق أكثر من صف
const nA2 = (t) => String(t || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
function prefixMatch(rows, name) {
  const n = nA2(name); if (n.split(" ").length < 2) return null;
  const hits = (rows || []).filter((y) => { const m = nA2(y.name); return m.split(" ").length >= 2 && (n.startsWith(m + " ") || m.startsWith(n + " ") || m === n); });
  return hits.length === 1 ? hits[0] : null;
}
export const isGradingPurpose = (d) => !d.purpose || d.purpose === T.purposes[0];

export function newGrading() {
  // ملف مشترك بين الموجهين (نفس صلاحيات الإنجازات المشتركة)، ويُميَّز بـ data.doc
  return { kind: "shared_achievements", title: T.label, record_date: today(), academic_year: state.year,
    data: { doc: "teacher_list", type: "grading", purpose: T.purposes[0], last_col: "التوقيع", period: T.periods[0], grade: T.grade, subject: T.subject, region: G().region || "الأحمدي", rows: [] } };
}
export const gradingSummary = (r) => {
  const rows = (r.data.rows || []).filter((x) => !x.excl && (x.name || "").trim());
  return `${isGradingPurpose(r.data) ? "لجان تقدير الدرجات — الفترة " + (r.data.period || "") : (r.data.purpose || "") + (r.data.topic ? ": " + r.data.topic : "")} — ${rows.length} معلم`;
};

export async function gradingEditor(main, rec) {
  // الأرقام المدنية والفئات من نماذج اللجان السابقة (لا تُكتب كل مرة)
  const prev = new Map();
  try {
    const old = (await api.list({ kind: "shared_achievements" })).filter((r) => r.data?.doc === "teacher_list" && r.id !== rec.id)
      .sort((a, b) => String(a.updated_at || "").localeCompare(String(b.updated_at || "")));
    for (const r of old) for (const p of r.data.rows || []) { const k = (p.name || "").trim(); if (k) prev.set(k, { civil_id: p.civil_id || "", cat: p.cat || "", file_no: p.file_no || "" }); }
  } catch (_) {}

  return recordPage(main, { backHref: "#/forms?sec=grading", newHref: "#/forms/new?type=grading", rec, title: T.label + " (ملف مشترك)", merge: true,
    beforeApprove: (r) => [!(r.data.rows || []).some((x) => !x.excl) && "أسماء المعلمين"].filter(Boolean),
    render(body, ed) {
      const r = ed.rec, d = r.data;
      const years = [...new Set([state.year, r.academic_year].filter(Boolean))];
      body.innerHTML = `
      <section class="panel"><h2>البيانات</h2><div class="form">
        ${field({ label: "الغرض من القائمة", key: "purpose", type: "select", options: T.purposes, value: d.purpose || T.purposes[0], remember: "grading_purposes", wide: true, hint: "لجان تقدير الدرجات، أو حضور ورشة/دورة… ويمكن إضافة غرض جديد" })}
      </div><div class="form" id="gr-g">
        ${field({ label: "الفترة", key: "period", type: "select", options: T.periods, value: d.period || T.periods[0] })}
        ${field({ label: "الصف", key: "grade", type: "select", options: T.grades, value: d.grade || T.grade, remember: "grading_grades" })}
        ${field({ label: "المجال", key: "subject", type: "select", options: T.subjects, value: d.subject || T.subject, remember: "grading_subjects" })}
      </div><div class="form" id="gr-o">
        ${field({ label: "العنوان (مثل: عنوان الورشة)", key: "topic", type: "textarea", rows: 2, value: d.topic || "", wide: true })}
        ${field({ label: "التاريخ", key: "date", type: "date", value: d.date || "" })}
        ${field({ label: "المكان", key: "place", value: d.place || "" })}
        ${field({ label: "عنوان العمود الأخير", key: "last_col", type: "select", options: T.lastCols, value: d.last_col || "التوقيع", remember: "grading_lastcols" })}
      </div><div class="form">        ${field({ label: "العام الدراسي", key: "academic_year", type: "select", options: years, value: r.academic_year, custom: false })}
        ${field({ label: "المنطقة التعليمية", key: "region", value: d.region ?? (G().region || "الأحمدي") })}
      </div></section>
      <section class="panel"><div class="page-head" style="margin-bottom:6px"><h2>المعلمون</h2>
        <div class="toolbar" style="margin:0"><button class="btn" id="gr-fill">من مدارسي المسجلة</button><label class="btn primary">رفع ميزانية / Excel<input type="file" id="gr-up" accept=".pdf,.docx,.xlsx,application/pdf" multiple hidden></label><button class="btn" id="gr-add">+ اسم</button><button class="btn" id="gr-guides" data-gonly>+ الموجهات (مراقب)</button><button class="btn" id="gr-revs" data-gonly>اختيار المراجعين</button><button class="btn" id="gr-xlsx">تصدير Excel</button></div></div>
        <p class="hint" style="margin-top:0">المستبعدات لا يظهرن في النموذج المطبوع.</p>
        <div id="gr-count" class="hint" style="font-weight:600;margin:6px 0"></div>
        <div class="tbl-wrap"><table class="data gr-t"><thead><tr><th class="c-n">م</th><th>الاسم ونوع المعلم</th><th>الرقم المدني</th><th>مركز العمل</th><th id="gr-lc">العمل في اللجنة</th><th>استبعاد</th><th></th></tr></thead><tbody id="gr-rows"></tbody></table></div></section>`;

      bindFields(body, (k, v) => ed.change((x) => {
        if (k === "academic_year") x.academic_year = v || state.year; else x.data[k] = v;
        x.title = isGradingPurpose(x.data) ? `${T.label} (الفترة ${x.data.period || ""})` : `${x.data.purpose || "قائمة معلمين"}${x.data.topic ? " — " + x.data.topic.slice(0, 50) : ""}`;
        if (k === "purpose" || k === "last_col") paint();
      }));

      const count = () => {
        const rs = ed.rec.data.rows || [], inc = rs.filter((x) => !x.excl);
        const c = (role) => inc.filter((x) => x.role === role).length;
        if (!isGradingPurpose(ed.rec.data)) { $("#gr-count", body).textContent = `العدد: ${inc.length} · مستبعد: ${rs.length - inc.length}`; return; }
        $("#gr-count", body).textContent = `المشاركون: ${inc.length} · مصحح: ${c("مصحح")} · مراجع: ${c("مراجع")} (المطلوب تقريباً: ${inc.length - Math.round(inc.length / 3)} مصحح و${Math.round(inc.length / 3)} مراجع) · بدون تحديد: ${inc.filter((x) => !x.role).length} · مستبعد: ${rs.length - inc.length}`;
      };
      let distRepaint = null;
      const paint = () => {
        const rs = ed.rec.data.rows || [], G_ = isGradingPurpose(ed.rec.data);
        $("#gr-g", body).style.display = G_ ? "" : "none"; $("#gr-o", body).style.display = G_ ? "none" : ""; $$("[data-gonly]", body).forEach((e) => (e.style.display = G_ ? "" : "none"));
        $("#gr-lc", body).textContent = G_ ? "العمل في اللجنة" : (ed.rec.data.last_col || "التوقيع");
        // القائمة مقسومة: البنات، ثم البنين، ثم من بدون اسم مدرسة
        const grpOf = (p) => (p.role === "مراقب" || p.cat === "guide" ? "obs" : !(p.school || "").trim() ? "none" : sexOf(p) === "m" ? "m" : "f");
        $("#gr-rows", body).innerHTML = rs.length ? [["obs", "المراقبون (الموجهون)"], ["f", "البنات"], ["m", "البنين"], ["none", "بدون اسم مدرسة"]].map(([g, l]) => { const list = rs.filter((p) => grpOf(p) === g); return !list.length ? "" : `<tr class="gr-sec"><td colspan="7" style="background:#eef2f8;font-weight:800;font-size:1.05em;padding:8px 10px">${l} (${list.length})</td></tr>` + list.map((p, i) => `<tr data-p="${p.id}" style="${p.excl ? "opacity:.5" : ""}"><td class="c-n">${i + 1}</td>
          <td>${p.by ? `<div class="hint" style="font-size:11px;margin-bottom:2px">أضافته: ${esc(p.by)}</div>` : ""}<input data-f="name" value="${esc(p.name || "")}" aria-label="الاسم ${i + 1}" style="min-width:170px;color:${rowColor(ed.rec.data, p)};font-weight:600"><select data-f="cat" aria-label="نوع المعلم ${i + 1}" style="display:block;margin-top:4px;width:100%;color:${rowColor(ed.rec.data, p)};font-weight:600">${CATS.map(([v, l]) => `<option value="${v}" ${(p.cat || "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></td>
          <td><div class="cid-wrap"><input data-f="civil_id" class="cid" dir="ltr" inputmode="numeric" maxlength="14" value="${esc(p.civil_id || "")}" aria-label="الرقم المدني ${i + 1}" placeholder="12 رقماً" style="color:${rowColor(ed.rec.data, p)}"><span class="cid-n"></span></div><input data-f="file_no" dir="ltr" inputmode="numeric" value="${esc(p.file_no || "")}" aria-label="رقم الملف ${i + 1}" placeholder="رقم الملف" style="margin-top:4px;width:100%"></td>
          <td><input data-f="school" value="${esc(p.school || "")}" aria-label="مركز العمل ${i + 1}" style="min-width:130px;color:${rowColor(ed.rec.data, p)}"><select data-f="sex" aria-label="بنات أو بنين ${i + 1}" style="display:block;margin-top:4px;width:100%"><option value="">${(() => { const g = sexGuess({ ...p, sex: "" }); return g.sex ? `${g.sex === "m" ? "بنين" : "بنات"} (${g.src === "name" ? "من الاسم" : "من المدرسة"})` : "— بنات/بنين —"; })()}</option><option value="f" ${p.sex === "f" ? "selected" : ""}>بنات</option><option value="m" ${p.sex === "m" ? "selected" : ""}>بنين</option></select></td>
          <td>${G_ ? `<select data-f="role" aria-label="العمل في اللجنة ${i + 1}"><option value="">—</option>${ROLES.map((x) => `<option ${p.role === x ? "selected" : ""}>${x}</option>`).join("")}</select>` : `<input data-f="note" value="${esc(p.note || "")}" aria-label="العمود الأخير ${i + 1}" placeholder="(فارغ للتوقيع)" style="min-width:110px">`}</td>
          <td><select data-f="excl" aria-label="استبعاد ${i + 1}"><option value="">—</option>${EXCL.map((x) => `<option ${p.excl === x ? "selected" : ""}>${x}</option>`).join("")}</select></td>
          <td class="c-x"><button class="btn small ghost" data-rm style="color:var(--bad)" aria-label="حذف ${i + 1}">✕</button></td></tr>`).join(""); }).join("")
          : `<tr><td colspan="7" class="hint" style="text-align:center;padding:14px">لا توجد أسماء بعد — اضغطي «رفع ميزانية» أو «من مدارسي المسجلة».</td></tr>`;
        $$("#gr-rows tr[data-p]", body).forEach((tr) => {
          const pid = tr.dataset.p;
          $$("[data-f]", tr).forEach((el) => {
            if (el.classList.contains("cid")) paintCivil(el);
            const ev = el.tagName === "SELECT" ? "change" : "input";
            el.addEventListener(ev, () => {
              if (el.classList.contains("cid")) paintCivil(el);
              const f = el.dataset.f, val = f === "civil_id" ? normCivil(el.value) : el.value;
              ed.change((x) => { const p = x.data.rows.find((y) => y.id === pid); if (p) p[f] = val; if (f === "excl" && val && p) p.role = ""; if (f === "cat" && p) { delete p.color; p.role = val === "guide" ? "مراقب" : val === "expert" || val === "head" ? "مراجع" : "مصحح"; } }, { immediate: el.tagName === "SELECT" });
              if (el.tagName === "SELECT" && f !== "role") paint(); else count();
            });
          });
          $("[data-rm]", tr).onclick = async () => { if (!(await confirmBox("حذف الاسم", "حذف هذا الاسم من النموذج؟", "حذف", true))) return; ed.change((x) => { x.data.rows = x.data.rows.filter((y) => y.id !== pid); }, { immediate: true }); paint(); };
        });
        count(); distRepaint?.();
      };

      // تحديد المراجعين دفعة واحدة: المحدد «مراجع» والباقي «مصحح»
      // كشف Excel (نفس كشف تكاليف لجان التصحيح): م، الاسم، الرقم المدني، الملف، المنطقة، العمل باللجنة، ملاحظات
      $("#gr-xlsx", body).onclick = async () => {
        const d = ed.rec.data, isG = isGradingPurpose(d);
        const rs0 = (d.rows || []).filter((p) => !p.excl && (p.name || "").trim());
        if (!rs0.length) { toast("لا توجد أسماء للتصدير", "error"); return; }
        // اختيار المدارس المشمولة في الكشف
        const sk = (p) => String(p.school || "").trim() || "بدون اسم مدرسة";
        const schools = [...new Set(rs0.map(sk))].sort((a, b) => a.localeCompare(b, "ar"));
        let pick = schools;
        if (schools.length > 1) {
          const pr = modal({ title: "تصدير Excel — اختيار المدارس", wide: true,
            body: `<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="checkbox" id="xs-all" checked> <b>كل المدارس</b></label>
              <div id="xs-l" style="max-height:55vh;overflow:auto">${schools.map((sc) => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" value="${esc(sc)}" checked><span style="flex:1">${esc(sc)}</span><span class="hint">${rs0.filter((p) => sk(p) === sc).length}</span></label>`).join("")}</div>
              <p class="hint" id="xs-n"></p>`,
            actions: [{ label: "إلغاء", value: null }, { label: "تصدير", kind: "primary", value: (b) => $$("#xs-l input:checked", b).map((c) => c.value) }] });
          const cnt = () => { const n = $("#xs-n"); if (n) n.textContent = `سيُصدَّر ${rs0.filter((p) => $$("#xs-l input:checked").map((c) => c.value).includes(sk(p))).length} اسم`; };
          $$("#xs-l input").forEach((c) => (c.onchange = () => { const a = $("#xs-all"); if (a) a.checked = $$("#xs-l input").every((x) => x.checked); cnt(); }));
          const al = $("#xs-all"); if (al) al.onchange = () => { $$("#xs-l input").forEach((c) => (c.checked = al.checked)); cnt(); };
          cnt();
          pick = await pr; if (!pick) return;
          if (!pick.length) { toast("اختاري مدرسة واحدة على الأقل", "error"); return; }
        }
        const rs = rs0.filter((p) => pick.includes(sk(p)));
        const ord = (p) => (p.role === "مراقب" ? 0 : p.role === "مراجع" ? 1 : p.role === "مصحح" ? 2 : 3);
        const list = isG ? rs.map((p, i) => [p, i]).sort((a, b) => ord(a[0]) - ord(b[0]) || a[1] - b[1]).map(([p]) => p) : rs;
        const yr = String(ed.rec.academic_year || state.year || "").split("-");
        const title = isG ? `كشف تكاليف لجان التصحيح (مادة ${d.subject || T.subject}) الصف ${d.grade || T.grade}\nالفترة الدراسية ${d.period || ""}  العام الدراسي  ${yr[0] || ""} - ${yr[1] || ""} م`
          : `${d.purpose || "قائمة المعلمين"}${d.topic ? " — " + d.topic : ""}\nالعام الدراسي  ${yr[0] || ""} - ${yr[1] || ""} م`;
        const S = { title: 1, head: 2, num: 3, name: 4, cell: 5, red: 6 };
        const styles = [{}, { font: { b: true, sz: 20 }, align: "center", wrap: true },
          { font: { b: true, sz: 14 }, fill: "FDE9D9", align: "center", wrap: true, border: "double" },
          { font: { b: true, sz: 14 }, fill: "FFFFFF", align: "center", border: "thin" },
          { font: { b: true, sz: 14 }, align: "right", wrap: true, border: "thin" },
          { font: { b: true, sz: 14 }, align: "center", wrap: true, border: "thin", text: true },
          { font: { b: true, sz: 14, color: "FF0000" }, align: "center", wrap: true, border: "thin" }];
        const lastHead = isG ? "العمل باللجنة" : d.last_col || "التوقيع";
        const rows = [{ height: 20, cells: [] }, { height: 70, cells: [{ v: title, s: S.title }] }, { height: 10, cells: [] },
          { height: 30, cells: ["م", "الاسم", "الرقم المدني", "الملف", "المنطقة", lastHead, "ملاحظات"].map((v) => ({ v, s: S.head })) },
          ...list.map((p, i) => { const role = isG ? p.role || "" : p.note || ""; return { height: 28, cells: [{ v: i + 1, s: S.num }, { v: p.name, s: S.name }, { v: p.civil_id || "", s: S.cell }, { v: p.file_no || "", s: S.cell }, { v: d.region || G().region || "", s: S.cell }, { v: role, s: role === "مراجع" ? S.red : S.cell }, { v: "", s: S.cell }] }; })];
        const { buildXlsx } = await import("../xlsxw.js");
        const blob = buildXlsx({ name: "المادة", rtl: true, landscape: true, cols: [6, 34, 20, 12, 16, 16, 18], rows, styles, merges: ["A2:G2"], printTitles: "$4:$4",
          header: "&C&P", footer: isG ? '&L&"-,Bold"&12رئيس عام الامتحان&C&"-,Bold"&12النائب الأول لرئيس عام الامتحان&R&"-,Bold"&12- نسخة للإدارة المالية\n- نسخة للتنسيق\n- نسخة للجنة تقدير الدرجات' : "" });
        const fname = `${isG ? "كشف تكاليف لجان التصحيح" : d.purpose || "قائمة المعلمين"}${isG && d.period ? " - الفترة " + d.period : ""}.xlsx`;
        const file = new File([blob], fname, { type: blob.type });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; } }
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast("صُدّر كشف Excel");
      };
      // إضافة موجهات المادة بصفة «مراقب» (لا يدخلن توزيع الطاولات)
      $("#gr-guides", body).onclick = async () => {
        const { subjectGuides } = await import("./gradingDist.js");
        const list = await subjectGuides(ed.rec.data.subject);
        const have = new Set((ed.rec.data.rows || []).map((p) => (p.name || "").trim()));
        const pr = modal({ title: "إضافة الموجهات (مراقب)", wide: true, body: `${list.length ? `<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="checkbox" id="gg-all"> <b>تحديد الكل</b></label>
            <div id="gg-l" class="no-gender">${list.map((n) => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" value="${esc(n)}" ${have.has(n) ? "disabled" : ""}><span style="flex:1">${esc(n)}</span>${have.has(n) ? '<span class="pill">موجود</span>' : ""}</label>`).join("")}</div>` : `<p class="hint">لا توجد أسماء موجهين مسجلة لهذه المادة.</p>`}
            <div class="f" style="margin-top:8px"><label for="gg-x">أسماء أخرى (كل اسم في سطر)</label><textarea id="gg-x" rows="3"></textarea></div>`,
          actions: [{ label: "إلغاء", value: null }, { label: "إضافة", kind: "primary", value: (b) => [...$$("#gg-l input:checked:not(:disabled)", b).map((c) => c.value), ...String($("#gg-x", b).value || "").split("\n").map((x) => x.trim()).filter(Boolean)] }] });
        const ga = $("#gg-all"); if (ga) ga.onchange = () => $$("#gg-l input:not(:disabled)").forEach((c) => (c.checked = ga.checked));
        const names = await pr; if (!names) return;
        const add = [...new Set(names)].filter((n) => !have.has(n));
        if (!add.length) { toast("لم تُضف أسماء جديدة"); return; }
        ed.change((x) => { x.data.rows = [...(x.data.rows || []).filter((p) => (p.name || "").trim()), ...add.map((n) => { const pv = prev.get(n) || [...prev.entries()].filter(([k]) => k.startsWith(n + " ") || n.startsWith(k + " ")).map(([, v]) => v).filter((v, _, arr) => arr.length === 1)[0] || {}; return { id: rid(), name: n, civil_id: normCivil(pv.civil_id || ""), file_no: pv.file_no || "", school: "التوجيه الفني", cat: "guide", role: "مراقب", excl: "", by: myName() }; })]; }, { immediate: true });
        paint(); toast(`أُضيف ${add.length} موجه/ة بصفة مراقب`);
      };
      $("#gr-revs", body).onclick = async () => {
        const rs = (ed.rec.data.rows || []).filter((p) => !p.excl && (p.name || "").trim() && p.role !== "مراقب");
        if (!rs.length) { toast("أضيفي الأسماء أولاً", "error"); return; }
        const sorted = [...rs].sort((a, b) => (a.name || "").localeCompare(b.name || "", "ar"));
        const pr = modal({ title: "اختيار المراجعين", wide: true, body: `<p class="hint" style="margin-top:0">حدّدي المراجعات فقط؛ الباقيات يصرن «مصحح». ابحثي بالاسم:</p>
            <input id="rv-q" placeholder="بحث بالاسم…" style="width:100%;margin-bottom:6px">
            <div id="rv-l" style="max-height:55vh;overflow:auto">${sorted.map((p) => `<label data-n="${esc(p.name)}" style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)"><input type="checkbox" value="${p.id}" ${p.role === "مراجع" ? "checked" : ""}><span style="flex:1;color:${rowColor(ed.rec.data, p)};font-weight:600">${esc(p.name)}</span><span class="hint">${esc(p.school || "")}</span></label>`).join("")}</div>
            <p class="hint" id="rv-n"></p>`,
          actions: [{ label: "إلغاء", value: null }, { label: "حفظ", kind: "primary", value: (b) => $$("#rv-l input:checked", b).map((c) => c.value) }] });
        const cnt = () => { const n = $("#rv-n"); if (n) n.textContent = `المحدد: ${$$("#rv-l input:checked").length} مراجع`; };
        $$("#rv-l input").forEach((c) => (c.onchange = cnt)); cnt();
        const q = $("#rv-q"); if (q) q.oninput = () => $$("#rv-l label").forEach((l) => (l.style.display = !q.value.trim() || l.dataset.n.includes(q.value.trim()) ? "" : "none"));
        const ids = await pr; if (!ids) return;
        const set = new Set(ids);
        ed.change((x) => { x.data.rows.forEach((p) => { if (!p.excl && (p.name || "").trim() && p.role !== "مراقب") p.role = set.has(p.id) ? "مراجع" : "مصحح"; }); }, { immediate: true });
        paint(); toast(`المراجعون: ${set.size} · المصححون: ${rs.length - set.size}`);
      };
      $("#gr-add", body).onclick = () => { const nid = rid(); ed.change((x) => { x.data.rows = [...(x.data.rows || []), { id: nid, name: "", civil_id: "", school: "", cat: "", role: "", excl: "", by: myName() }]; }, { immediate: true }); paint(); $(`tr[data-p="${nid}"] input`, body)?.focus(); };

      // تعبئة من ميزانية المدارس: معلمو المدارس المختارة (المسجلون من ملف الميزانية في «المدارس والمعلمات»)
      $("#gr-fill", body).onclick = async () => {
        const schools = state.schools.filter((s) => state.teachers.some((t) => t.school_id === s.id));
        if (!schools.length) { toast("لا توجد مدارس فيها معلمات — أضيفيها من «المدارس والمعلمات» (إنشاء مدرسة من الميزانية)", "error"); return; }
        const pr = modal({ title: "تعبئة من ميزانية المدارس", wide: true,
          body: `<p class="hint" style="margin-top:0">اختاري المدارس؛ تُضاف معلماتها مع اسم المدرسة كمركز عمل. الموجود مسبقاً لا يتكرر.</p>
            <label style="display:block;margin:6px 0"><input type="checkbox" id="gs-all" checked> كل المدارس</label>
            <div id="gs-l">${schools.map((s) => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" value="${s.id}" checked><span style="flex:1">${esc(s.title)}</span><span class="hint">${state.teachers.filter((t) => t.school_id === s.id).length} معلم</span></label>`).join("")}</div>`,
          actions: [{ label: "إلغاء", value: null }, { label: "إضافة", kind: "primary", value: (b) => $$("#gs-l input:checked", b).map((c) => c.value) }] });
        const all = $("#gs-all"); if (all) all.onchange = () => $$("#gs-l input").forEach((c) => { c.checked = all.checked; });
        const ids = await pr; if (!ids?.length) return;
        const have = new Set((ed.rec.data.rows || []).map((p) => (p.name || "").trim()));
        const add = [];
        for (const sid of ids) for (const t of state.teachers.filter((x) => x.school_id === sid)) {
          const name = (t.title || "").trim(); if (!name || have.has(name)) continue; have.add(name);
          const pv = prev.get(name) || {};
          const cat = pv.cat || (/رئيس/.test(t.data?.job_title || "") ? "head" : "");
          add.push({ id: rid(), teacher_id: t.id, name, civil_id: normCivil(t.data?.civil_id || pv.civil_id || ""), school: schoolTitle(sid), cat, role: "", excl: "", by: myName() });
        }
        if (add.length) { ed.change((x) => { x.data.rows = [...(x.data.rows || []).filter((p) => (p.name || "").trim()), ...add]; }, { immediate: true }); paint(); }
        // الأرقام المدنية من ملفات الميزانية المرفوعة لكل مدرسة (لمن ليس له رقم)
        const got = await civilFromBudgets(ids);
        toast(`${add.length ? `أُضيف ${add.length} اسم` : "كل الأسماء مضافة مسبقاً"}${got ? ` · ${got} رقم مدني من الميزانيات` : ""}`);
      };

      // يقرأ ملفات الميزانية (المرفقة بالمدارس) ويكمل الأرقام المدنية الناقصة
      const civilFromBudgets = async (sids) => {
        const names = new Map(); // المدرسة ← أسماء بلا رقم
        for (const sid of sids) { const st = schoolTitle(sid); const ns = (ed.rec.data.rows || []).filter((p) => p.school === st && (p.name || "").trim() && !normCivil(p.civil_id)).map((p) => p.name.trim()); if (ns.length) names.set(sid, ns); }
        if (!names.size) return 0;
        toast("جارٍ قراءة الأرقام المدنية من ملفات الميزانية…");
        const found = new Map(); let noFile = 0, failed = 0;
        const { civilIdsFromBudget } = await import("../pdfnames.js");
        for (const [sid, ns] of names) {
          const files = (await api.files(`&record_id=eq.${sid}&category=eq.attachment`).catch(() => [])).filter((f) => f.subcategory === "budget");
          if (!files.length) { noFile++; continue; }
          for (const f of files) {
            const left = ns.filter((n) => !found.has(n)); if (!left.length) break;
            try { const blob = await api.fileBlob(f.storage_path); const m = await civilIdsFromBudget(new File([blob], f.title || "budget", { type: f.mime || blob.type }), left); m.forEach((v, k) => found.set(k, v)); }
            catch (e) { console.warn(e); failed++; }
          }
        }
        if (found.size) { ed.change((x) => { x.data.rows.forEach((p) => { const v = found.get((p.name || "").trim()); if (v && !normCivil(p.civil_id)) p.civil_id = v; }); }, { immediate: true }); paint(); }
        const miss = [...names.values()].flat().length - found.size;
        if (miss > 0) toast(`${miss} اسم بدون رقم مدني${noFile ? ` (${noFile} مدرسة بلا ملف ميزانية مرفوع)` : ""}${failed ? " — تعذّرت قراءة بعض الملفات (قد تكون مصوَّرة)" : ""}`, "error");
        return found.size;
      };

      // رفع ميزانية (ملف أو أكثر): يُقرأ على الجهاز ولا يُحفظ الملف؛ تُضاف الأسماء والأرقام المدنية بعد المراجعة
      $("#gr-up", body).onchange = async (e) => {
        const files = [...e.target.files]; e.target.value = ""; if (!files.length) return;
        toast("جارٍ قراءة ملف الميزانية…");
        const { budgetPeople } = await import("../pdfnames.js");
        const res = [];
        for (const f of files) { try { res.push({ f, ...(await budgetPeople(f)) }); } catch (err) { toast(`«${f.name}»: ${err.message || "تعذّرت القراءة"}`, "error"); } }
        if (!res.length) return;
        const cur = new Map((ed.rec.data.rows || []).flatMap((p) => [[(p.name || "").trim(), p], ...(normCivil(p.civil_id) ? [["#" + normCivil(p.civil_id), p]] : [])]));
        const box = document.createElement("div");
        box.innerHTML = `<p class="hint" style="margin-top:0">راجعي اسم المدرسة والأسماء، وألغي تحديد ما ليس اسم معلمة. الملف لا يُحفظ في الموقع.</p>` + res.map((r, fi) => `
          <div class="panel" style="padding:10px;margin:8px 0"><div class="f"><label>مركز العمل (${esc(r.f.name)})</label><input data-sch="${fi}" value="${esc(r.school)}" placeholder="اسم المدرسة"></div>
          ${r.people.length ? r.people.map((p, i) => { const ex = cur.get(p.name) || (p.civil_id ? cur.get("#" + p.civil_id) : null) || prefixMatch(ed.rec.data.rows, p.name); return `<label style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-pp="${fi}:${i}" ${ex && normCivil(ex.civil_id) && (ex.file_no || !p.file_no) ? "" : "checked"}><span style="flex:1">${esc(p.name)}${p.head ? ' <span class="pill">رئيس قسم</span>' : ""}${ex ? ' <span class="pill">موجود</span>' : ""}</span><span dir="ltr" class="hint" style="${p.civil_id ? "" : "color:var(--bad)"}">${p.civil_id ? esc(p.civil_id) : "بدون رقم"}${p.file_no ? ` · ملف ${esc(p.file_no)}` : ""}</span></label>`; }).join("")
            : `<p class="hint">لم أجد أسماء مكتوبة في الملف (قد يكون مصوَّراً).</p>`}</div>`).join("");
        const v = await modal({ title: "أسماء من الميزانية", wide: true, body: box, actions: [{ label: "إلغاء", value: null }, { label: "إضافة المحدد", kind: "primary",
          value: (b) => ({ sch: $$("[data-sch]", b).map((x) => x.value.trim()), pick: $$("[data-pp]:checked", b).map((x) => x.dataset.pp.split(":").map(Number)) }) }] });
        if (!v || !v.pick.length) return;
        let added = 0, filled = 0;
        ed.change((x) => {
          x.data.rows = (x.data.rows || []).filter((p) => (p.name || "").trim());
          for (const [fi, i] of v.pick) {
            const p = res[fi].people[i], ex = x.data.rows.find((y) => (y.name || "").trim() === p.name) || (p.civil_id ? x.data.rows.find((y) => normCivil(y.civil_id) === p.civil_id) : null) || prefixMatch(x.data.rows, p.name);
            if (ex) { if (!ex.file_no && p.file_no) ex.file_no = p.file_no; if (p.role === "مراقب" && !ex.role) { ex.role = "مراقب"; ex.cat = "guide"; } if (!normCivil(ex.civil_id) && p.civil_id) { ex.civil_id = p.civil_id; filled++; } if (!ex.school && v.sch[fi]) ex.school = v.sch[fi]; continue; }
            const pv = prev.get(p.name) || {};
            x.data.rows.push({ id: rid(), name: p.name, file_no: p.file_no || pv.file_no || "", civil_id: p.civil_id || normCivil(pv.civil_id || ""), school: v.sch[fi] || (p.role === "مراقب" ? "التوجيه الفني" : ""), cat: p.role === "مراقب" ? "guide" : pv.cat || (p.head ? "head" : ""), role: p.role || "", excl: "", by: myName() });
            added++;
          }
        }, { immediate: true });
        paint(); toast(`أُضيف ${added} اسم${filled ? ` وأُكمل ${filled} رقم مدني` : ""}`);
      };

      paint();
      distRepaint = distPanel(body, ed);
    } });
}
