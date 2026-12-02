// كاتب Excel (.xlsx) صغير بلا مكتبات: ورقة واحدة من اليمين لليسار، دمج خلايا، تنسيقات بسيطة، ترويسة/تذييل طباعة.
// الملف يُبنى في المتصفح ولا يُرسل لأي خادم.
const enc = new TextEncoder();
const xe = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

// ZIP بلا ضغط (store) — يكفي لملفات Office
function zip(files) {
  const parts = [], central = []; let off = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = typeof text === "string" ? enc.encode(text) : text, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
const col = (i) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

/**
 * sheet: { name, rtl, cols:[width], rows:[{ height, cells:[{ v, s }] }], merges:["A1:G1"], styles:[{ font:{b,sz,color,name}, fill, align, valign, wrap, border }],
 *          landscape, fitWidth, header, footer, margins }
 */
export function buildXlsx(sheet) {
  const styles = sheet.styles || [{}];
  const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = ["<border><left/><right/><top/><bottom/><diagonal/></border>"], xfs = [];
  const idx = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
  for (const st of styles) {
    const f = st.font || {};
    const fi = idx(fonts, `<font>${f.b ? "<b/>" : ""}<sz val="${f.sz || 11}"/><color rgb="FF${(f.color || "000000").replace("#", "")}"/><name val="${xe(f.name || "Arial")}"/><charset val="178"/></font>`);
    const fl = st.fill ? idx(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${st.fill.replace("#", "")}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const b = st.border ? (typeof st.border === "string" ? st.border : "thin") : "";
    const bi = b ? idx(borders, `<border><left style="${b}"><color rgb="FF000000"/></left><right style="${b}"><color rgb="FF000000"/></right><top style="${b}"><color rgb="FF000000"/></top><bottom style="${b}"><color rgb="FF000000"/></bottom><diagonal/></border>`) : 0;
    xfs.push(`<xf numFmtId="${st.text ? 49 : 0}" fontId="${fi}" fillId="${fl}" borderId="${bi}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${st.text ? ' applyNumberFormat="1"' : ""}><alignment horizontal="${st.align || "right"}" vertical="${st.valign || "center"}"${st.wrap ? ' wrapText="1"' : ""} readingOrder="2"/></xf>`);
  }
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const rowsXml = sheet.rows.map((r, ri) => `<row r="${ri + 1}"${r.height ? ` ht="${r.height}" customHeight="1"` : ""}>${(r.cells || []).map((c, ci) => {
    if (c == null) return "";
    const ref = col(ci) + (ri + 1), s = c.s ?? 0, v = c.v;
    if (v === undefined || v === null || v === "") return `<c r="${ref}" s="${s}"/>`;
    if (typeof v === "number") return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const m = sheet.margins || { left: 0.3, right: 0.3, top: 0.5, bottom: 0.9, header: 0.3, footer: 0.4 };
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
    + `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"${sheet.rtl ? ' rightToLeft="1"' : ""}/></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
    + `<cols>${(sheet.cols || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    + `<sheetData>${rowsXml}</sheetData>`
    + (sheet.merges?.length ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((x) => `<mergeCell ref="${x}"/>`).join("")}</mergeCells>` : "")
    + `<printOptions horizontalCentered="1"/><pageMargins left="${m.left}" right="${m.right}" top="${m.top}" bottom="${m.bottom}" header="${m.header}" footer="${m.footer}"/>`
    + `<pageSetup paperSize="9" orientation="${sheet.landscape ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/>`
    + (sheet.header || sheet.footer ? `<headerFooter>${sheet.header ? `<oddHeader>${xe(sheet.header)}</oddHeader>` : ""}${sheet.footer ? `<oddFooter>${xe(sheet.footer)}</oddFooter>` : ""}</headerFooter>` : "")
    + `</worksheet>`;
  const name = xe((sheet.name || "Sheet1").slice(0, 31));
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>${sheet.printTitles ? `<definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${name}'!${sheet.printTitles}</definedName></definedNames>` : ""}</workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/worksheets/sheet1.xml", sheetXml],
    ["xl/styles.xml", stylesXml],
  ]);
}
