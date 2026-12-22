// حفظ الصور من الموقع إلى الجهاز:
// - في الآيفون/الآيباد: زر «حفظ في الصور» يفتح قائمة المشاركة (فيها «حفظ الصور»).
// - في الكمبيوتر: تنزيل كل صورة كملف.
// الصور تُجهَّز أولاً، ثم يُضغط الزر (المشاركة في سفاري تحتاج ضغطة مباشرة من المستخدم).
import { api } from "./api.js";
import { toast, modal, download, esc } from "./ui.js";

const extOf = (f, blob) => (/\.(jpe?g|png|heic|webp|gif)$/i.exec(f.title || "")?.[0] || "." + ((f.mime || blob.type || "image/jpeg").split("/")[1] || "jpg").replace("jpeg", "jpg"));

export async function savePhotos(pids, baseName = "صورة") {
  pids = [...new Set((pids || []).filter(Boolean))];
  if (!pids.length) return toast("ما في صور للحفظ", "error");
  toast(`جارٍ تجهيز ${pids.length === 1 ? "الصورة" : pids.length + " صور"}…`);
  const files = [];
  for (const [i, pid] of pids.entries()) {
    try {
      const f = await api.fileById(pid); const blob = await api.fileBlob(f.storage_path);
      const name = `${baseName}${pids.length > 1 ? " " + (i + 1) : ""}${extOf(f, blob)}`.replace(/[\\/:*?"<>|]/g, "-");
      files.push(new File([blob], name, { type: f.mime || blob.type || "image/jpeg" }));
    } catch (_) {}
  }
  if (!files.length) return toast("تعذر تحميل الصور", "error");
  const canShare = !!(navigator.canShare && navigator.canShare({ files }));
  const urls = files.map((f) => URL.createObjectURL(f));
  const box = document.createElement("div");
  box.innerHTML = `<p class="hint" style="margin-top:0">${files.length === 1 ? "الصورة جاهزة" : files.length + " صور جاهزة"}.${canShare ? " اضغطي «حفظ في الصور» ثم اختاري «حفظ الصور» أو «حفظ الصورة»." : ""}</p>
    <div style="display:grid;grid-template-columns:repeat(${Math.min(files.length, 3)},1fr);gap:6px;max-height:50vh;overflow:auto">${urls.map((u) => `<img src="${u}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px">`).join("")}</div>`;
  // المشاركة تُستدعى مباشرة داخل الضغطة (سفاري يرفضها بعد انتظار)
  const share = () => { navigator.share({ files }).catch((err) => { if (err?.name !== "AbortError") toast("تعذرت المشاركة: " + err.message, "error"); }); return "share"; };
  const acts = canShare ? [{ label: "إغلاق", value: null }, { label: "تنزيل كملفات", value: "dl" }, { label: "📥 حفظ في الصور", kind: "primary", value: share }] : [{ label: "إغلاق", value: null }, { label: "⬇️ تنزيل", kind: "primary", value: "dl" }];
  const v = await modal({ title: "حفظ الصور", body: box, actions: acts });
  if (v === "dl") files.forEach((f, i) => setTimeout(() => download(f, f.name), i * 400));
  setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 60000);
}
