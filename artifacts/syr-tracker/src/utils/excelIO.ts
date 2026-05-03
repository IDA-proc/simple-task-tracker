import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import type { Location, Supplier, BudgetLine, PR } from "@/data/initialData";

/** Trigger a browser file download from an ArrayBuffer */
function downloadBuffer(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface BudgetImportResult {
  added: BudgetLine[];
  skipped: number;
  errors: string[];
  unknownDonors: string[];
}

function download(wb: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(wb, filename);
}

function makeSheet(headers: string[], rows: (string | number)[][] = []): XLSX.WorkSheet {
  const data = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const colWidth = headers.map(() => ({ wch: 22 }));
  ws["!cols"] = colWidth;
  return ws;
}

/** Convert 0-based column index to Excel letter(s): 0→A, 25→Z, 26→AA */
function colLetter(idx: number): string {
  let s = "";
  let n = idx + 1;
  while (n > 0) {
    s = String.fromCharCode(64 + (n % 26 || 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Turn a donor name into a valid Excel Named Range name (prefix SYR_) */
function donorRangeName(donor: string): string {
  return "SYR_" + donor.replace(/[^A-Za-z0-9]/g, "_");
}

/**
 * Build a "قوائم" (Lists) helper sheet used as the data source for dropdowns.
 *
 * Layout:
 *   Col A           : unique donor names        → named range SYR_Donors
 *   Col B…B+N       : one column per donor's codes → named range SYR_<donor>
 *   Col B+N+1       : unique active areas         → named range SYR_Areas
 *   Col B+N+2       : all active center names     → named range SYR_Centers
 */
function makeListsSheet(
  budgetLines: BudgetLine[],
  locations: Location[]
): { ws: XLSX.WorkSheet; names: { Name: string; Ref: string }[] } {
  const SN = "قوائم";

  const uniqueDonors = [...new Set(budgetLines.map(b => b.donor))];
  const donorCodes: Record<string, string[]> = {};
  for (const b of budgetLines) {
    if (!donorCodes[b.donor]) donorCodes[b.donor] = [];
    donorCodes[b.donor].push(b.code);
  }

  const uniqueAreas   = [...new Set(locations.filter(l => l.active).map(l => l.area))];
  const activeCenters = locations.filter(l => l.active).map(l => l.name);

  // Column indices (0-based)
  const donorColIdx   = 0;                             // Col A
  const codeColStart  = 1;                             // Col B, C, D… (one per donor)
  const areasColIdx   = codeColStart + uniqueDonors.length;
  const centersColIdx = areasColIdx + 1;

  const maxRows = Math.max(
    uniqueDonors.length,
    ...uniqueDonors.map(d => donorCodes[d]?.length ?? 0),
    uniqueAreas.length,
    activeCenters.length,
    1
  );

  const rows: string[][] = [];
  for (let r = 0; r < maxRows; r++) {
    const row: string[] = [];
    row.push(uniqueDonors[r] ?? "");                       // Col A: donors
    for (let d = 0; d < uniqueDonors.length; d++) {
      row.push(donorCodes[uniqueDonors[d]]?.[r] ?? "");    // Col B+: codes
    }
    row.push(uniqueAreas[r]   ?? "");                      // areas col
    row.push(activeCenters[r] ?? "");                      // centers col
    rows.push(row);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Named ranges
  const names: { Name: string; Ref: string }[] = [
    {
      Name: "SYR_Donors",
      Ref: `'${SN}'!$${colLetter(donorColIdx)}$1:$${colLetter(donorColIdx)}$${uniqueDonors.length}`,
    },
    {
      Name: "SYR_Areas",
      Ref: `'${SN}'!$${colLetter(areasColIdx)}$1:$${colLetter(areasColIdx)}$${uniqueAreas.length}`,
    },
    {
      Name: "SYR_Centers",
      Ref: `'${SN}'!$${colLetter(centersColIdx)}$1:$${colLetter(centersColIdx)}$${activeCenters.length}`,
    },
  ];

  // One named range per donor's code list (enables cascading)
  uniqueDonors.forEach((donor, d) => {
    const numCodes = donorCodes[donor]?.length ?? 0;
    if (numCodes === 0) return;
    const col = colLetter(codeColStart + d);
    names.push({
      Name: donorRangeName(donor),
      Ref: `'${SN}'!$${col}$1:$${col}$${numCodes}`,
    });
  });

  return { ws, names };
}

/** Add Excel data-validation dropdown rules to a worksheet */
function addValidations(
  ws: XLSX.WorkSheet,
  rules: Array<{ sqref: string; formula1: string; errorTitle: string; error: string; errorStyle?: string }>
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (ws as any)["!dataValidations"] = rules.map(r => ({
    sqref:            r.sqref,
    type:             "list",
    formula1:         r.formula1,
    showDropDown:     false,       // false = show the dropdown arrow in Excel
    showErrorMessage: true,
    errorStyle:       r.errorStyle ?? "stop",
    errorTitle:       r.errorTitle,
    error:            r.error,
  }));
}

function readFile(file: File): Promise<XLSX.WorkBook> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        resolve(XLSX.read(data, { type: "array" }));
      } catch { reject(new Error("تعذّر قراءة الملف")); }
    };
    reader.onerror = () => reject(new Error("خطأ في قراءة الملف"));
    reader.readAsArrayBuffer(file);
  });
}

function sheetToRows(wb: XLSX.WorkBook): Record<string, string>[] {
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9).toUpperCase();
}

// ── LOCATIONS ────────────────────────────────────────────────────────────────

const LOC_HEADERS = [
  "الكود (ID)",
  "اسم الموقع",
  "المنطقة",
  "المحافظة",
  "النوع",
  "المانح",
  "السعة",
  "الإحداثيات",
  "ملاحظات",
  "الحالة (عامل / مغلق)",
];

const LOC_COL_DEFS = [
  { header: "الكود (ID)",             width: 14 },
  { header: "اسم الموقع",             width: 28 },
  { header: "المنطقة",                width: 16 },
  { header: "المحافظة",               width: 16 },
  { header: "النوع",                  width: 18 },
  { header: "المانح",                 width: 18 },
  { header: "السعة",                  width: 14 },
  { header: "الإحداثيات",             width: 18 },
  { header: "ملاحظات",               width: 30 },
  { header: "الحالة (عامل / مغلق)",  width: 18 },
];

export async function exportLocationsTemplate() {
  const wb = syrWorkbook();
  syrSheet(wb, "المواقع",
    `نموذج استيراد المواقع — SYR Tracker`,
    LOC_COL_DEFS,
    [["LOC-001", "مثال: مستشفى الأمل", "حلب", "حلب", "مستشفى", "GH-2612", "200 سرير", "36.20,37.16", "", "عامل"]],
    { warnRows: [0] }
  );
  downloadBuffer(await wb.xlsx.writeBuffer(), "template_locations.xlsx");
}

export async function exportLocationsData(locations: Location[]) {
  const wb   = syrWorkbook();
  const rows = locations.map(l => [
    l.id, l.name, l.area, l.governorate, l.type, l.donor,
    l.capacity || "", l.coordinates || "", l.notes || "",
    l.active ? "عامل" : "مغلق",
  ]);
  syrSheet(wb, "المواقع",
    `قائمة المواقع — SYR Tracker`,
    LOC_COL_DEFS, rows
  );
  downloadBuffer(await wb.xlsx.writeBuffer(), "locations_export.xlsx");
}

export async function importLocations(
  file: File,
  existing: Location[]
): Promise<{ added: Location[]; skipped: number; errors: string[] }> {
  const wb = await readFile(file);
  const rows = sheetToRows(wb);
  const added: Location[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (const row of rows) {
    const name = String(row["اسم الموقع"] || "").trim();
    const area = String(row["المنطقة"] || "").trim();
    if (!name || !area) { errors.push(`سطر مفقود: اسم الموقع أو المنطقة`); continue; }

    const id = String(row["الكود (ID)"] || "").trim() || `LOC-${uid()}`;
    if (existing.find(l => l.id === id) || added.find(l => l.id === id)) {
      skipped++;
      continue;
    }

    added.push({
      id,
      name,
      area,
      governorate: String(row["المحافظة"] || area).trim(),
      type: String(row["النوع"] || "").trim(),
      donor: String(row["المانح"] || "none").trim(),
      capacity: String(row["السعة"] || "").trim() || undefined,
      coordinates: String(row["الإحداثيات"] || "").trim() || undefined,
      notes: String(row["ملاحظات"] || "").trim() || undefined,
      active: String(row["الحالة (عامل / مغلق)"] || "عامل").trim() !== "مغلق",
    });
  }
  return { added, skipped, errors };
}

// ── SUPPLIERS ────────────────────────────────────────────────────────────────

const SUP_HEADERS = [
  "الاسم",
  "الفئة",
  "جهة التواصل",
  "رقم الهاتف",
  "البريد الإلكتروني",
  "الموقع / المدينة",
  "ملاحظات",
  "الحالة (نشط / غير نشط)",
];

const SUP_COL_DEFS = [
  { header: "الاسم",                      width: 30 },
  { header: "الفئة",                      width: 22 },
  { header: "جهة التواصل",               width: 22 },
  { header: "رقم الهاتف",                width: 18 },
  { header: "البريد الإلكتروني",         width: 28 },
  { header: "الموقع / المدينة",          width: 18 },
  { header: "ملاحظات",                   width: 30 },
  { header: "الحالة (نشط / غير نشط)",    width: 20 },
];

export async function exportSuppliersTemplate() {
  const wb = syrWorkbook();
  syrSheet(wb, "الموردون",
    `نموذج استيراد الموردين — SYR Tracker`,
    SUP_COL_DEFS,
    [["مثال: شركة الأمل للنقل", "نقل وتوصيل", "أحمد محمد", "+963-912-345678", "info@example.com", "حلب", "", "نشط"]],
    { warnRows: [0] }
  );
  downloadBuffer(await wb.xlsx.writeBuffer(), "template_suppliers.xlsx");
}

export async function exportSuppliersData(suppliers: Supplier[]) {
  const wb   = syrWorkbook();
  const rows = suppliers.map(s => [
    s.name, s.category, s.contact, s.phone,
    s.email || "", s.location, s.notes,
    s.active ? "نشط" : "غير نشط",
  ]);
  syrSheet(wb, "الموردون",
    `قائمة الموردين — SYR Tracker`,
    SUP_COL_DEFS, rows
  );
  downloadBuffer(await wb.xlsx.writeBuffer(), "suppliers_export.xlsx");
}

export async function importSuppliers(
  file: File,
  existing: Supplier[]
): Promise<{ added: Supplier[]; skipped: number; errors: string[] }> {
  const wb = await readFile(file);
  const rows = sheetToRows(wb);
  const added: Supplier[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (const row of rows) {
    const name = String(row["الاسم"] || "").trim();
    if (!name) { errors.push("سطر مفقود: اسم المورد"); continue; }

    if (existing.find(s => s.name === name) || added.find(s => s.name === name)) {
      skipped++;
      continue;
    }

    added.push({
      id: `SUP-${uid()}`,
      name,
      category: String(row["الفئة"] || "مواد عامة").trim(),
      contact: String(row["جهة التواصل"] || "").trim(),
      phone: String(row["رقم الهاتف"] || "").trim(),
      email: String(row["البريد الإلكتروني"] || "").trim() || undefined,
      location: String(row["الموقع / المدينة"] || "").trim(),
      notes: String(row["ملاحظات"] || "").trim(),
      active: String(row["الحالة (نشط / غير نشط)"] || "نشط").trim() !== "غير نشط",
    });
  }
  return { added, skipped, errors };
}

// ── BUDGET LINES ─────────────────────────────────────────────────────────────

const BUD_HEADERS = [
  "المانح",
  "كود البند",
  "الوصف",
  "الميزانية الإجمالية (USD)",
  "المصروف المسبق / الخارجي (USD)",
];

/** Builds a reference sheet listing all known donors + their existing codes */
function makeDonorRefSheet(
  knownDonors: { name: string; start?: string; end?: string }[],
  existingLines: BudgetLine[]
): XLSX.WorkSheet {
  const rows: (string | number)[][] = [];

  // Header
  rows.push(["⚠️ استخدم الأسماء بالضبط كما تظهر هنا في عمود 'المانح'", "", "", ""]);
  rows.push(["اسم المانح", "بداية المشروع", "نهاية المشروع", "الكودات الموجودة حالياً"]);

  for (const d of knownDonors) {
    const codes = existingLines
      .filter(b => b.donor === d.name)
      .map(b => b.code)
      .join(" | ");
    rows.push([d.name, d.start || "—", d.end || "—", codes || "لا توجد بنود بعد"]);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 28 }, { wch: 16 }, { wch: 16 }, { wch: 40 }];
  return ws;
}

export async function exportBudgetTemplate(
  knownDonors: { name: string; start?: string; end?: string }[],
  existingLines: BudgetLine[]
) {
  const wb = syrWorkbook();

  // ── قوائم: data source for dropdowns (col A = donor names) ──
  const listsWs = wb.addWorksheet("قوائم");
  knownDonors.forEach((d, i) => { listsWs.getCell(i + 1, 1).value = d.name; });

  // ── Main: بيانات الميزانية ──
  const ws = wb.addWorksheet("الميزانية");
  ws.views = [{ rightToLeft: true }];

  // Column widths
  const budColDefs = [
    { key: "donor", width: 22 },
    { key: "code",  width: 14 },
    { key: "desc",  width: 40 },
    { key: "total", width: 24 },
    { key: "spent", width: 28 },
  ];
  const budHeaders = ["المانح", "كود البند", "الوصف", "الميزانية الإجمالية (USD)", "المصروف المسبق / الخارجي (USD)"];
  budColDefs.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });

  // Title row
  ws.mergeCells(1, 1, 1, 5);
  const bt = ws.getCell(1, 1);
  bt.value     = "نموذج استيراد الميزانية — SYR Tracker";
  bt.font      = { bold: true, size: 13, color: { argb: "FF1E3A5F" }, name: "Calibri" };
  bt.alignment = { horizontal: "center", vertical: "middle" };
  bt.fill      = TH_TITLE_FILL;
  ws.getRow(1).height = 30;

  // Header row
  const bh = ws.getRow(2);
  budHeaders.forEach((h, i) => { bh.getCell(i + 1).value = h; });
  syrHeader(bh, 5);
  bh.commit();

  // Example data row
  const ex = ws.getRow(3);
  ex.getCell(1).value = knownDonors[0]?.name || "DONOR";
  ex.getCell(2).value = "X.1.1";
  ex.getCell(3).value = "وصف البند";
  ex.getCell(4).value = 50000;
  ex.getCell(5).value = 0;
  syrRow(ex, 0, 5, { numericCols: [4, 5], highlight: TH_WARN_FILL });
  ex.commit();

  syrPrint(ws, { titleRow: 2 });

  // Donor dropdown — rows 3+ (header at row 2, data starts row 3)
  ws.dataValidations.add("A3:A1001", {
    type: "list", allowBlank: false,
    formulae: [`'قوائم'!$A$1:$A$${knownDonors.length}`],
    showErrorMessage: true, errorStyle: "error",
    errorTitle: "مانح غير صحيح",
    error: `الأسماء المتاحة: ${knownDonors.map(d => d.name).join(" | ")}`,
  });

  // ── Ref: مرجع الماندون ──
  const refWs = wb.addWorksheet("مرجع — الماندون");
  refWs.views = [{ rightToLeft: true }];
  [28, 16, 16, 42].forEach((w, i) => { refWs.getColumn(i + 1).width = w; });

  const rw = refWs.getRow(1);
  rw.getCell(1).value = "⚠️ استخدم الأسماء بالضبط كما تظهر في عمود المانح";
  rw.getCell(1).font  = { bold: true, color: { argb: "FF92400E" }, size: 10, name: "Calibri" };
  rw.getCell(1).fill  = TH_WARN_FILL;
  rw.height = 22;
  rw.commit();

  const rh = refWs.getRow(2);
  ["اسم المانح", "بداية المشروع", "نهاية المشروع", "الكودات الموجودة حالياً"].forEach((h, i) => {
    rh.getCell(i + 1).value = h;
  });
  syrHeader(rh, 4);
  rh.commit();

  knownDonors.forEach((d, idx) => {
    const codes = existingLines.filter(b => b.donor === d.name).map(b => b.code).join(" | ");
    const r = refWs.getRow(idx + 3);
    [d.name, d.start || "—", d.end || "—", codes || "لا توجد بنود بعد"].forEach((v, i) => {
      r.getCell(i + 1).value = v;
    });
    syrRow(r, idx, 4);
    r.commit();
  });
  syrPrint(refWs, { titleRow: 2 });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBuffer(buffer, "template_budget.xlsx");
}

export async function exportBudgetData(
  lines: BudgetLine[],
  knownDonors: { name: string; start?: string; end?: string }[]
) {
  const wb   = syrWorkbook();
  const rows = lines.map(l => [l.donor, l.code, l.desc, l.total, l.spent]);

  syrSheet(wb, "الميزانية",
    `بيانات الميزانية — SYR Tracker`,
    [
      { header: "المانح",                           width: 22 },
      { header: "كود البند",                        width: 14 },
      { header: "الوصف",                            width: 42 },
      { header: "الميزانية الإجمالية (USD)",        width: 26 },
      { header: "المصروف المسبق / الخارجي (USD)",  width: 26 },
    ],
    rows,
    { numericCols: [4, 5] }
  );

  // Reference sheet — donors
  const refWs = wb.addWorksheet("مرجع — الماندون");
  refWs.views = [{ rightToLeft: true }];
  refWs.getColumn(1).width = 28;
  refWs.getColumn(2).width = 16;
  refWs.getColumn(3).width = 16;
  refWs.getColumn(4).width = 42;

  const warnRow = refWs.getRow(1);
  warnRow.getCell(1).value = "⚠️ استخدم الأسماء بالضبط كما تظهر هنا في عمود 'المانح'";
  warnRow.getCell(1).font  = { bold: true, color: { argb: "FF92400E" }, size: 10, name: "Calibri" };
  warnRow.getCell(1).fill  = TH_WARN_FILL;
  warnRow.commit();

  const refHeader = refWs.getRow(2);
  ["اسم المانح", "بداية المشروع", "نهاية المشروع", "الكودات الموجودة حالياً"].forEach((h, i) => {
    refHeader.getCell(i + 1).value = h;
  });
  syrHeader(refHeader, 4);
  refHeader.commit();

  knownDonors.forEach((d, idx) => {
    const codes = lines.filter(b => b.donor === d.name).map(b => b.code).join(" | ");
    const r = refWs.getRow(idx + 3);
    r.getCell(1).value = d.name;
    r.getCell(2).value = d.start || "—";
    r.getCell(3).value = d.end   || "—";
    r.getCell(4).value = codes   || "لا توجد بنود بعد";
    syrRow(r, idx, 4);
    r.commit();
  });

  syrPrint(refWs, { titleRow: 2 });
  downloadBuffer(await wb.xlsx.writeBuffer(), "budget_export.xlsx");
}

export async function importBudget(
  file: File,
  existing: BudgetLine[],
  knownDonorNames: string[]
): Promise<BudgetImportResult> {
  const wb = await readFile(file);

  // Always read from the first sheet called "الميزانية" if it exists, else sheet 0
  const sheetName = wb.SheetNames.find(n => n === "الميزانية") ?? wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });

  const added: BudgetLine[] = [];
  const errors: string[] = [];
  const unknownDonors: string[] = [];
  let skipped = 0;

  for (const row of rows) {
    const donor = String(row["المانح"] || "").trim();
    const code  = String(row["كود البند"] || "").trim();
    const desc  = String(row["الوصف"] || "").trim();
    const total = parseFloat(String(row["الميزانية الإجمالية (USD)"] || "0"));

    if (!donor || !code) { errors.push(`سطر مفقود: المانح أو كود البند`); continue; }

    // ── Donor validation ──────────────────────────────────────────────────────
    if (!knownDonorNames.includes(donor)) {
      // Try to suggest the closest known donor name
      const suggestion = knownDonorNames.find(
        k => k.toLowerCase().replace(/[-_ ]/g, "") === donor.toLowerCase().replace(/[-_ ]/g, "")
      );
      const hint = suggestion ? ` (هل تقصد: "${suggestion}"?)` : ` — الأسماء المتاحة: ${knownDonorNames.join(" | ")}`;
      errors.push(`مانح غير معروف "${donor}"${hint}. تم تجاهل البند ${code}`);
      if (!unknownDonors.includes(donor)) unknownDonors.push(donor);
      continue;
    }
    // ─────────────────────────────────────────────────────────────────────────

    if (isNaN(total) || total <= 0) { errors.push(`قيمة غير صحيحة للبند ${code} (${donor})`); continue; }

    if (
      existing.find(b => b.donor === donor && b.code === code) ||
      added.find(b => b.donor === donor && b.code === code)
    ) { skipped++; continue; }

    added.push({
      donor,
      code,
      desc: desc || code,
      total,
      spent: parseFloat(String(row["المصروف المسبق / الخارجي (USD)"] || "0")) || 0,
    });
  }
  return { added, skipped, errors, unknownDonors };
}

// ── PURCHASE REQUESTS (PRs) ───────────────────────────────────────────────────

export interface PRImportResult {
  added: Omit<PR, "id">[];
  skipped: number;
  errors: string[];
  invalidBudgetLines: string[];   // "donor / code" combos not found in system
}

const PR_HEADERS = [
  "المانح",
  "كود البند",
  "المنطقة",
  "موقع التسليم",
  "مقدم الطلب",
  "الوصف التفصيلي",
  "التكلفة التقديرية (USD)",
  "تاريخ التسليم المطلوب (YYYY-MM-DD)",
];

/**
 * Builds the budget-reference sheet that lists every valid donor+code so the
 * user can copy them exactly into the main data sheet.
 */
function makeBudgetRefSheet(budgetLines: BudgetLine[]): XLSX.WorkSheet {
  const rows: (string | number)[][] = [];
  rows.push([
    "⚠️ استخدم القيم في عمودَي 'المانح' و'كود البند' بالضبط كما تظهر هنا",
    "", "", "", "",
  ]);
  rows.push(["المانح", "كود البند", "وصف البند", "الميزانية الإجمالية ($)", "المتاح التقريبي ($)"]);
  for (const b of budgetLines) {
    rows.push([b.donor, b.code, b.desc, b.total, Math.max(0, b.total - b.spent)]);
  }
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 18 }, { wch: 12 }, { wch: 42 }, { wch: 22 }, { wch: 20 }];
  return ws;
}

/**
 * Builds the locations reference sheet so the user knows which areas/centers exist.
 */
function makeLocRefSheet(locations: Location[]): XLSX.WorkSheet {
  const active = locations.filter(l => l.active);
  const rows: (string | number)[][] = [];
  rows.push(["⚠️ استخدم القيم في عمودَي 'المنطقة' و'موقع التسليم' بالضبط كما تظهر هنا", "", "", ""]);
  rows.push(["المنطقة", "اسم الموقع", "النوع", "المانح المرتبط"]);
  for (const l of active) {
    rows.push([l.area, l.name, l.type, l.donor !== "none" ? l.donor : "—"]);
  }
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 18 }, { wch: 28 }, { wch: 16 }, { wch: 16 }];
  return ws;
}

/** Convert 1-indexed column number to Excel letter(s): 1→A, 26→Z, 27→AA */
function excelColLetter(n: number): string {
  let s = "";
  while (n > 0) {
    s = String.fromCharCode(64 + (n % 26 || 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// ── Shared Excel Theme Helpers ────────────────────────────────────────────────
// Used by all SYR Tracker export functions for consistent print-ready formatting.

const TH_HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
const TH_ODD_FILL:    ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
const TH_EVEN_FILL:   ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
const TH_TITLE_FILL:  ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8F0FE" } };
const TH_WARN_FILL:   ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };

const TH_CELL_BORDER = {
  top:    { style: "thin" as const, color: { argb: "FFE2E8F0" } },
  left:   { style: "thin" as const, color: { argb: "FFE2E8F0" } },
  bottom: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
  right:  { style: "thin" as const, color: { argb: "FFE2E8F0" } },
};

const TH_HEADER_BORDER = {
  top:    { style: "thin" as const, color: { argb: "FF93C5FD" } },
  left:   { style: "thin" as const, color: { argb: "FF93C5FD" } },
  bottom: { style: "medium" as const, color: { argb: "FF93C5FD" } },
  right:  { style: "thin" as const, color: { argb: "FF93C5FD" } },
};

/** Create a new SYR Tracker workbook with metadata */
function syrWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator  = "SYR Tracker";
  wb.created  = new Date();
  wb.modified = new Date();
  return wb;
}

/** Apply print setup to a worksheet (landscape for wide tables) */
function syrPrint(ws: ExcelJS.Worksheet, opts: { landscape?: boolean; titleRow?: number } = {}) {
  ws.pageSetup.orientation      = opts.landscape ? "landscape" : "portrait";
  ws.pageSetup.fitToPage        = true;
  ws.pageSetup.fitToWidth       = 1;
  ws.pageSetup.fitToHeight      = 0;
  ws.pageSetup.showGridLines    = false;
  ws.pageSetup.horizontalCentered = true;
  ws.pageSetup.printTitlesRow   = opts.titleRow ? `${opts.titleRow}:${opts.titleRow}` : "2:2";
  ws.pageSetup.margins = { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 };
  ws.headerFooter.oddFooter  = `&C&"Calibri,Regular"&8SYR Tracker — &D&R&8صفحة &P / &N`;
}

/** Style the header row of a worksheet */
function syrHeader(row: ExcelJS.Row, numCols: number) {
  row.height = 24;
  for (let c = 1; c <= numCols; c++) {
    const cell     = row.getCell(c);
    cell.font      = { bold: true, color: { argb: "FFFFFFFF" }, size: 10, name: "Calibri" };
    cell.fill      = TH_HEADER_FILL;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border    = TH_HEADER_BORDER;
  }
}

/** Style a data row with alternating fill + borders */
function syrRow(
  row: ExcelJS.Row,
  rowIdx: number,          // 0-based for alternating
  numCols: number,
  opts: { numericCols?: number[]; rightCols?: number[]; highlight?: ExcelJS.Fill } = {}
) {
  const fill = opts.highlight ?? (rowIdx % 2 === 0 ? TH_EVEN_FILL : TH_ODD_FILL);
  row.height = 18;
  for (let c = 1; c <= numCols; c++) {
    const cell  = row.getCell(c);
    cell.fill   = fill;
    cell.border = TH_CELL_BORDER;
    cell.font   = { size: 10, name: "Calibri" };
    if (opts.numericCols?.includes(c)) {
      cell.numFmt    = "#,##0";
      cell.alignment = { horizontal: "center", vertical: "middle" };
    } else {
      cell.alignment = { horizontal: "right", vertical: "middle" };
    }
  }
}

/** Add a title row that spans all columns, then a styled header row, then data rows.
 *  Returns the worksheet. Column widths are set via colDefs.
 */
function syrSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  title: string,
  colDefs: { header: string; width: number }[],
  dataRows: (string | number | null | undefined)[][],
  opts: {
    landscape?:   boolean;
    numericCols?: number[];   // 1-based column indices treated as numbers
    warnRows?:    number[];   // 0-based data-row indices to highlight in amber
  } = {}
): ExcelJS.Worksheet {
  const ws  = wb.addWorksheet(sheetName);
  ws.views  = [{ rightToLeft: true }];
  const n   = colDefs.length;

  // Column widths
  colDefs.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });

  // Row 1: title
  ws.mergeCells(1, 1, 1, n);
  const tc    = ws.getCell(1, 1);
  tc.value     = title;
  tc.font      = { bold: true, size: 13, color: { argb: "FF1E3A5F" }, name: "Calibri" };
  tc.alignment = { horizontal: "center", vertical: "middle" };
  tc.fill      = TH_TITLE_FILL;
  ws.getRow(1).height = 30;

  // Row 2: header
  const hr = ws.getRow(2);
  colDefs.forEach((c, i) => { hr.getCell(i + 1).value = c.header; });
  syrHeader(hr, n);
  hr.commit();

  // Rows 3+: data
  dataRows.forEach((rd, idx) => {
    const r = ws.getRow(idx + 3);
    rd.forEach((v, ci) => { r.getCell(ci + 1).value = v ?? null; });
    const hi = opts.warnRows?.includes(idx) ? TH_WARN_FILL : undefined;
    syrRow(r, idx, n, { numericCols: opts.numericCols, highlight: hi });
    r.commit();
  });

  syrPrint(ws, { landscape: opts.landscape, titleRow: 2 });
  return ws;
}

export async function exportPRsTemplate(budgetLines: BudgetLine[], locations: Location[]) {
  const uniqueDonors  = [...new Set(budgetLines.map(b => b.donor))];
  const donorCodes: Record<string, string[]> = {};
  for (const b of budgetLines) {
    if (!donorCodes[b.donor]) donorCodes[b.donor] = [];
    donorCodes[b.donor].push(b.code);
  }
  const uniqueAreas   = [...new Set(locations.filter(l => l.active).map(l => l.area))];
  const activeCenters = locations.filter(l => l.active).map(l => l.name);
  const maxCodeRows   = Math.max(...uniqueDonors.map(d => donorCodes[d]?.length ?? 0), 0);

  // ── Column layout in "قوائم" sheet (1-indexed) ─────────────────────────────
  // Col 1 (A): donor names list               → col A dropdown
  // Col 2..N+1 (B..): per-donor code columns  → cascading col B dropdown
  //   Row 1 of each code col = donor name (so MATCH can find the right column)
  //   Rows 2+ = that donor's codes
  // Col N+2: unique area names                → col C dropdown
  // Col N+3: all center names                 → col D dropdown
  const donorNamesCol  = 1;
  const codeColStart   = 2;                               // B = first donor
  const areasColNum    = codeColStart + uniqueDonors.length;   // after last donor col
  const centersColNum  = areasColNum + 1;
  const areasColLetter   = excelColLetter(areasColNum);
  const centersColLetter = excelColLetter(centersColNum);

  const maxRows = Math.max(
    uniqueDonors.length,
    maxCodeRows,
    uniqueAreas.length,
    activeCenters.length,
    1
  );

  const wb = new ExcelJS.Workbook();

  // ── ورقة "قوائم" ─────────────────────────────────────────────────────────
  const listsWs = wb.addWorksheet("قوائم");

  // Row 1: donor names as column headers (B1, C1, D1…) — used by MATCH for cascading
  {
    const r = listsWs.getRow(1);
    r.getCell(donorNamesCol).value = null;                 // A1 intentionally blank
    uniqueDonors.forEach((donor, i) => {
      r.getCell(codeColStart + i).value = donor;
    });
    r.commit();
  }

  // Rows 2+: donor list in col A; codes per donor in B, C…; areas & centers at end
  for (let i = 0; i < maxRows; i++) {
    const r = listsWs.getRow(i + 2);
    r.getCell(donorNamesCol).value = uniqueDonors[i] ?? null;
    uniqueDonors.forEach((donor, d) => {
      r.getCell(codeColStart + d).value = donorCodes[donor]?.[i] ?? null;
    });
    r.getCell(areasColNum).value   = uniqueAreas[i]   ?? null;
    r.getCell(centersColNum).value = activeCenters[i] ?? null;
    r.commit();
  }

  const donorListEnd  = uniqueDonors.length + 1;   // row end for donor list (col A)
  const areaListEnd   = uniqueAreas.length   + 1;
  const centerListEnd = activeCenters.length + 1;

  // ── ورقة "طلبات الشراء" ─────────────────────────────────────────────────
  const ws = wb.addWorksheet("طلبات الشراء");
  ws.columns = [
    { header: "المانح",                              key: "donor",  width: 20 },
    { header: "كود البند",                           key: "code",   width: 14 },
    { header: "المنطقة",                             key: "area",   width: 18 },
    { header: "موقع التسليم",                        key: "center", width: 28 },
    { header: "مقدم الطلب",                          key: "req",    width: 22 },
    { header: "الوصف التفصيلي",                      key: "desc",   width: 42 },
    { header: "التكلفة التقديرية (USD)",              key: "cost",   width: 22 },
    { header: "تاريخ التسليم المطلوب (YYYY-MM-DD)",  key: "date",   width: 32 },
  ];
  const firstLine = budgetLines[0];
  const firstLoc  = locations.find(l => l.active);
  ws.addRow([
    firstLine?.donor || uniqueDonors[0] || "",
    firstLine?.code  || donorCodes[uniqueDonors[0]]?.[0] || "",
    firstLoc?.area   || uniqueAreas[0]  || "",
    firstLoc?.name   || activeCenters[0] || "",
    "اسم مقدم الطلب",
    "وصف تفصيلي للطلب...",
    5000,
    new Date().toISOString().slice(0, 10),
  ]);

  // ── Data Validations ─────────────────────────────────────────────────────
  // Col A: donor dropdown from col A of قوائم (rows 2 onward)
  ws.dataValidations.add("A2:A1001", {
    type: "list", allowBlank: false,
    formulae: [`'قوائم'!$A$2:$A$${donorListEnd}`],
    showErrorMessage: true, errorStyle: "error",
    errorTitle: "مانح غير صحيح",
    error: "اختر المانح من القائمة المنسدلة",
  });

  // Col B: CASCADING dropdown — MATCH finds the column for the selected donor (row 1),
  // then INDIRECT builds a reference to codes in rows 2+ of that column.
  // Formula: INDIRECT("'قوائم'!$"&MID(ADDRESS(1,MATCH(A2,'قوائم'!$1:$1,0)),2,1)&"$2:$"& ... &"$1000")
  // MID(ADDRESS(1,N),2,1) extracts the single column letter (works for A–Z, i.e. ≤26 donors).
  const cascadeF =
    `INDIRECT("'قوائم'!$"` +
    `&MID(ADDRESS(1,MATCH(A2,'قوائم'!$1:$1,0)),2,1)` +
    `&"$2:$"` +
    `&MID(ADDRESS(1,MATCH(A2,'قوائم'!$1:$1,0)),2,1)` +
    `&"$1000")`;
  ws.dataValidations.add("B2:B1001", {
    type: "list", allowBlank: false,
    formulae: [cascadeF],
    showErrorMessage: true, errorStyle: "error",
    errorTitle: "كود غير صحيح",
    error: "اختر المانح في العمود A أولاً — ستظهر كوداته تلقائياً هنا",
  });

  // Col C: area dropdown
  ws.dataValidations.add("C2:C1001", {
    type: "list", allowBlank: true,
    formulae: [`'قوائم'!$${areasColLetter}$2:$${areasColLetter}$${areaListEnd}`],
    showErrorMessage: true, errorStyle: "warning",
    errorTitle: "منطقة غير موجودة", error: "اختر المنطقة من القائمة",
  });

  // Col D: center dropdown
  ws.dataValidations.add("D2:D1001", {
    type: "list", allowBlank: true,
    formulae: [`'قوائم'!$${centersColLetter}$2:$${centersColLetter}$${centerListEnd}`],
    showErrorMessage: true, errorStyle: "warning",
    errorTitle: "موقع غير موجود", error: "اختر موقع التسليم من القائمة",
  });

  // Also style the main data sheet header
  ws.views = [{ rightToLeft: true }];
  const wsHdr = ws.getRow(1);
  syrHeader(wsHdr, 8);
  wsHdr.height = 24;
  wsHdr.commit();
  syrPrint(ws, { landscape: true, titleRow: 1 });

  // ── مرجع — بنود الميزانية ───────────────────────────────────────────────────
  const budRef = wb.addWorksheet("مرجع — بنود الميزانية");
  budRef.views = [{ rightToLeft: true }];
  [20, 14, 42, 22, 20].forEach((w, i) => { budRef.getColumn(i + 1).width = w; });

  const bw = budRef.getRow(1);
  bw.getCell(1).value = "⚠️ استخدم قيم المانح والكود بالضبط كما تظهر هنا";
  bw.getCell(1).font  = { bold: true, color: { argb: "FF92400E" }, size: 10, name: "Calibri" };
  bw.getCell(1).fill  = TH_WARN_FILL;
  bw.height = 22; bw.commit();

  const bh2 = budRef.getRow(2);
  ["المانح", "كود البند", "وصف البند", "الميزانية الإجمالية ($)", "المتاح التقريبي ($)"].forEach((h, i) => {
    bh2.getCell(i + 1).value = h;
  });
  syrHeader(bh2, 5); bh2.commit();

  budgetLines.forEach((b, idx) => {
    const r = budRef.getRow(idx + 3);
    [b.donor, b.code, b.desc, b.total, Math.max(0, b.total - b.spent)].forEach((v, i) => {
      r.getCell(i + 1).value = v;
    });
    syrRow(r, idx, 5, { numericCols: [4, 5] });
    r.commit();
  });
  syrPrint(budRef, { titleRow: 2 });

  // ── مرجع — المواقع ──────────────────────────────────────────────────────────
  const locRef = wb.addWorksheet("مرجع — المواقع");
  locRef.views = [{ rightToLeft: true }];
  [20, 30, 18, 18].forEach((w, i) => { locRef.getColumn(i + 1).width = w; });

  const lw = locRef.getRow(1);
  lw.getCell(1).value = "⚠️ استخدم قيم المنطقة والموقع بالضبط كما تظهر هنا";
  lw.getCell(1).font  = { bold: true, color: { argb: "FF92400E" }, size: 10, name: "Calibri" };
  lw.getCell(1).fill  = TH_WARN_FILL;
  lw.height = 22; lw.commit();

  const lh2 = locRef.getRow(2);
  ["المنطقة", "اسم الموقع", "النوع", "المانح المرتبط"].forEach((h, i) => {
    lh2.getCell(i + 1).value = h;
  });
  syrHeader(lh2, 4); lh2.commit();

  locations.filter(loc => loc.active).forEach((l, idx) => {
    const r = locRef.getRow(idx + 3);
    [l.area, l.name, l.type, l.donor !== "none" ? l.donor : "—"].forEach((v, i) => {
      r.getCell(i + 1).value = v;
    });
    syrRow(r, idx, 4);
    r.commit();
  });
  syrPrint(locRef, { titleRow: 2 });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBuffer(buffer, "template_purchase_requests.xlsx");
}

export async function importPRs(
  file: File,
  existingPRs: PR[],
  budgetLines: BudgetLine[],
  locations: Location[]
): Promise<PRImportResult> {
  const wb = await readFile(file);

  // Read from "طلبات الشراء" sheet if present, else first sheet
  const sheetName = wb.SheetNames.find(n => n === "طلبات الشراء") ?? wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });

  const added: Omit<PR, "id">[] = [];
  const errors: string[] = [];
  const invalidBudgetLines: string[] = [];
  let skipped = 0;

  // Build lookup sets for fast validation
  const budgetSet = new Set(budgetLines.map(b => `${b.donor}||${b.code}`));
  const areaSet   = new Set(locations.filter(l => l.active).map(l => l.area));
  const centerSet = new Set(locations.filter(l => l.active).map(l => l.name));

  for (const row of rows) {
    const donor      = String(row["المانح"]                           || "").trim();
    const code       = String(row["كود البند"]                        || "").trim();
    const area       = String(row["المنطقة"]                          || "").trim();
    const center     = String(row["موقع التسليم"]                     || "").trim();
    const requestor  = String(row["مقدم الطلب"]                       || "").trim();
    const desc       = String(row["الوصف التفصيلي"]                   || "").trim();
    const estCost    = parseFloat(String(row["التكلفة التقديرية (USD)"] || "0"));
    const reqDelivery = String(row["تاريخ التسليم المطلوب (YYYY-MM-DD)"] || "").trim();

    // ── Required field checks ─────────────────────────────────────────────────
    if (!donor || !code || !area || !center || !requestor || !desc) {
      errors.push(`سطر ناقص: تحقق من (المانح، الكود، المنطقة، الموقع، مقدم الطلب، الوصف)`);
      continue;
    }
    if (isNaN(estCost) || estCost <= 0) {
      errors.push(`تكلفة غير صحيحة للطلب: ${donor}/${code} — ${desc.substring(0, 30)}`);
      continue;
    }

    // ── Budget-line validation (hard block) ───────────────────────────────────
    const budgetKey = `${donor}||${code}`;
    if (!budgetSet.has(budgetKey)) {
      const combo = `${donor} / ${code}`;
      errors.push(`بند ميزانية غير موجود: "${combo}" — تحقق من ورقة المرجع`);
      if (!invalidBudgetLines.includes(combo)) invalidBudgetLines.push(combo);
      continue;
    }

    // ── Location soft-checks (warn but don't block if typo in area/center) ───
    if (!areaSet.has(area)) {
      errors.push(`تحذير: المنطقة "${area}" غير موجودة في النظام — تمت إضافة الطلب مع التنبيه`);
    }
    if (!centerSet.has(center)) {
      errors.push(`تحذير: الموقع "${center}" غير موجود في النظام — تمت إضافة الطلب مع التنبيه`);
    }

    // ── Duplicate check (same desc + donor + code already in PRs) ────────────
    const isDup = existingPRs.some(
      p => p.donor === donor && p.code === code && p.desc.trim() === desc.trim()
    );
    if (isDup) { skipped++; continue; }

    added.push({
      date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      donor, code, area, center, requestor, desc,
      estCost, reqDelivery,
      stage: 1,
    });
  }
  return { added, skipped, errors, invalidBudgetLines };
}

// ── PURCHASE REQUESTS — STYLED EXCEL EXPORT ──────────────────────────────────

export async function exportPRsData(
  prs: PR[],
  opts: {
    budgetOverrun?: Record<string, { committed: number; available: number; overBy: number }>;
    stageLabels?: Record<number, string>;
    filename?: string;
  } = {}
): Promise<void> {
  const wb       = syrWorkbook();
  const today    = new Date().toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });
  const dateSlug = new Date().toISOString().slice(0, 10);
  const { budgetOverrun = {}, stageLabels = {}, filename } = opts;

  // Stage fill colours (light tints matching the UI badges)
  const STAGE_FILLS: Record<number, ExcelJS.Fill> = {
    1: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } },
    2: { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } },
    3: { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } },
    4: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7ED" } },
    5: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFAF5FF" } },
    6: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDF4" } },
  };
  const OVERDUE_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
  const OVERRUN_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
  const maxStage = 6;

  const isOverdue = (pr: PR) => {
    if (pr.stage === maxStage || pr.actualDel) return false;
    if (!pr.reqDelivery) return false;
    return new Date(pr.reqDelivery) < new Date();
  };
  const rowFill = (pr: PR): ExcelJS.Fill => {
    if (`${pr.donor}||${pr.code}` in budgetOverrun) return OVERRUN_FILL;
    if (isOverdue(pr)) return OVERDUE_FILL;
    return STAGE_FILLS[pr.stage] ?? STAGE_FILLS[1];
  };

  // ── Column definitions ──────────────────────────────────────────────────────
  const cols = [
    { header: "الرقم",                    width: 14 },
    { header: "التاريخ",                  width: 14 },
    { header: "المانح",                   width: 18 },
    { header: "كود البند",                width: 14 },
    { header: "المنطقة",                  width: 16 },
    { header: "موقع التسليم",             width: 28 },
    { header: "مقدم الطلب",              width: 20 },
    { header: "الوصف",                   width: 42 },
    { header: "تكلفة تقديرية ($)",       width: 20 },
    { header: "تكلفة فعلية ($)",         width: 18 },
    { header: "تسليم مطلوب",            width: 16 },
    { header: "تسليم فعلي",             width: 16 },
    { header: "المرحلة",                 width: 24 },
    { header: "المورد",                  width: 26 },
    { header: "مسؤول البرامج",          width: 20 },
    { header: "مسؤول المشتريات",        width: 20 },
    { header: "مسؤول اللوجستيك",       width: 20 },
    { header: "مسؤول المالية",          width: 20 },
    { header: "حالة المشتريات",         width: 28 },
    { header: "الحالة المالية",          width: 28 },
    { header: "تاريخ الدفع",            width: 16 },
  ];
  const n = cols.length;

  // ── Main sheet ──────────────────────────────────────────────────────────────
  const ws  = wb.addWorksheet("طلبات الشراء");
  ws.views  = [{ rightToLeft: true }];
  cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });

  // Row 1 — title
  ws.mergeCells(1, 1, 1, n);
  const tc    = ws.getCell(1, 1);
  tc.value     = `تقرير طلبات الشراء — ${today}`;
  tc.font      = { bold: true, size: 13, color: { argb: "FF1E3A5F" }, name: "Calibri" };
  tc.alignment = { horizontal: "center", vertical: "middle" };
  tc.fill      = TH_TITLE_FILL;
  ws.getRow(1).height = 30;

  // Row 2 — summary stats
  const total       = prs.length;
  const done        = prs.filter(p => p.stage === maxStage).length;
  const overdueN    = prs.filter(p => isOverdue(p)).length;
  const overrunN    = prs.filter(p => `${p.donor}||${p.code}` in budgetOverrun).length;
  ws.mergeCells(2, 1, 2, n);
  const sc     = ws.getCell(2, 1);
  sc.value     = `الإجمالي: ${total} طلب  |  مكتمل: ${done}  |  متأخر: ${overdueN}  |  تجاوز ميزانية: ${overrunN}`;
  sc.font      = { size: 9, italic: true, color: { argb: "FF475569" }, name: "Calibri" };
  sc.alignment = { horizontal: "center", vertical: "middle" };
  sc.fill      = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  ws.getRow(2).height = 18;

  // Row 3 — header
  const hr = ws.getRow(3);
  cols.forEach((c, i) => { hr.getCell(i + 1).value = c.header; });
  syrHeader(hr, n);
  hr.commit();

  // Rows 4+ — data
  prs.forEach((pr, idx) => {
    const stageLbl = stageLabels[pr.stage] || `المرحلة ${pr.stage}`;
    const fill     = rowFill(pr);
    const row      = ws.getRow(idx + 4);
    const vals: (string | number)[] = [
      pr.id,
      pr.date,
      pr.donor,
      pr.code,
      pr.area,
      pr.center,
      pr.requestor,
      pr.desc,
      pr.estCost,
      pr.costUSD ?? "—",
      pr.reqDelivery  || "—",
      pr.actualDel    || "—",
      stageLbl,
      pr.supplier     || "—",
      pr.personPrograms    || "—",
      pr.personProcurement || "—",
      pr.personLogistics   || "—",
      pr.personFinance     || "—",
      pr.procSt  || "—",
      pr.finSt   || "—",
      pr.payDate || "—",
    ];
    vals.forEach((v, ci) => { row.getCell(ci + 1).value = v; });
    syrRow(row, idx, n, { numericCols: [9, 10], highlight: fill });
    // Bold overrun / overdue indicators in stage column
    if (`${pr.donor}||${pr.code}` in budgetOverrun) {
      row.getCell(13).font = { bold: true, color: { argb: "FFB91C1C" }, size: 10, name: "Calibri" };
    } else if (isOverdue(pr)) {
      row.getCell(13).font = { bold: true, color: { argb: "FF92400E" }, size: 10, name: "Calibri" };
    }
    row.commit();
  });

  syrPrint(ws, { landscape: true, titleRow: 3 });
  ws.pageSetup.printTitlesRow = "3:3";

  // ── Legend sheet ────────────────────────────────────────────────────────────
  const leg = wb.addWorksheet("دليل الألوان");
  leg.views = [{ rightToLeft: true }];
  [36, 18].forEach((w, i) => { leg.getColumn(i + 1).width = w; });

  const lhRow = leg.getRow(1);
  ["المرحلة / الحالة", "لون الصف"].forEach((h, i) => { lhRow.getCell(i + 1).value = h; });
  syrHeader(lhRow, 2); lhRow.commit();

  const legends: [string, string][] = [
    ["✅ مكتمل ومدفوع (المرحلة 6)",    "FF86EFAC"],
    ["📦 تم التسليم (المرحلة 5)",       "FFD8B4FE"],
    ["🤝 متفق على التسليم (المرحلة 4)", "FFFED7AA"],
    ["📋 إعداد أمر الشراء (المرحلة 3)", "FFC7D2FE"],
    ["📥 استلام المشتريات (المرحلة 2)", "FFBFDBFE"],
    ["🆕 إنشاء الطلب (المرحلة 1)",      "FFE2E8F0"],
    ["⏰ متأخر عن موعد التسليم",         "FFFDE68A"],
    ["🔴 تجاوز ميزانية البند",           "FFFCA5A5"],
  ];
  legends.forEach(([label, argb], idx) => {
    const r = leg.getRow(idx + 2);
    r.getCell(1).value     = label;
    r.getCell(1).font      = { size: 10, name: "Calibri" };
    r.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
    r.getCell(1).border    = TH_CELL_BORDER;
    r.getCell(2).fill      = { type: "pattern", pattern: "solid", fgColor: { argb } };
    r.getCell(2).border    = TH_CELL_BORDER;
    r.height = 22;
    r.commit();
  });
  syrPrint(leg, { titleRow: 1 });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBuffer(buffer, filename ?? `SYR_PRs_${dateSlug}.xlsx`);
}

// ── MANAGEMENT BUDGET REPORT ──────────────────────────────────────────────────

export async function exportManagementReport(
  budgetLines: BudgetLine[],
  prs: PR[],
  donors: { name: string; start?: string; end?: string }[]
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SYR Tracker";
  wb.created = new Date();

  const today = new Date().toLocaleDateString("ar-SA", {
    year: "numeric", month: "long", day: "numeric",
  });
  const dateSlug = new Date().toISOString().slice(0, 10);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const lineStats = (donor: string, code: string) => {
    const line      = budgetLines.find(b => b.donor === donor && b.code === code);
    const manual    = line?.spent ?? 0;
    const prDone    = prs.filter(p => p.donor === donor && p.code === code && p.stage === 6)
                        .reduce((s, p) => s + (p.costUSD ?? p.estCost), 0);
    const committed = prs.filter(p => p.donor === donor && p.code === code && p.stage < 6)
                        .reduce((s, p) => s + (p.costUSD ?? p.estCost), 0);
    const totalSpent = manual + prDone;
    const total      = line?.total ?? 0;
    const available  = total - totalSpent - committed;
    const usedPct    = total ? Math.min(100, Math.round(((totalSpent + committed) / total) * 100)) : 0;
    return { manual, prDone, committed, totalSpent, total, available, usedPct };
  };

  const statusLabel = (usedPct: number, available: number) => {
    if (available < 0) return "تجاوز الميزانية ⚠️";
    if (usedPct >= 85)  return "استخدام مرتفع جداً";
    if (usedPct >= 60)  return "استخدام مرتفع";
    return "ضمن الميزانية ✅";
  };

  type EFill  = ExcelJS.Fill;
  const redFill:    EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
  const orangeFill: EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7ED" } };
  const amberFill:  EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEFCE8" } };
  const greenFill:  EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDF4" } };
  const whiteFill:  EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };

  const rowFill = (usedPct: number, available: number): EFill => {
    if (available < 0) return redFill;
    if (usedPct >= 85)  return orangeFill;
    if (usedPct >= 60)  return amberFill;
    return whiteFill;
  };

  const statusFontArgb = (usedPct: number, available: number) => {
    if (available < 0) return "FF991B1B";
    if (usedPct >= 85)  return "FF9A3412";
    if (usedPct >= 60)  return "FF854D0E";
    return "FF166534";
  };

  const navyFill:  EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  const slate700:  EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
  const deepRed:   EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB91C1C" } };
  const lightBlue: EFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8F0FE" } };

  const centerAlign: ExcelJS.Alignment = { horizontal: "center", vertical: "middle" };
  const rightAlign:  ExcelJS.Alignment = { horizontal: "right",  vertical: "middle" };
  const hairBorder  = { style: "hair" as const, color: { argb: "FFE2E8F0" } };

  const styleHeader = (row: ExcelJS.Row, fill: EFill = navyFill) => {
    row.eachCell(c => {
      c.font      = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill      = fill;
      c.alignment = centerAlign;
    });
    row.height = 22;
  };

  // ── Sheet 1: Executive Summary ─────────────────────────────────────────────
  const s1 = wb.addWorksheet("ملخص تنفيذي");
  s1.views = [{ rightToLeft: true }];

  s1.mergeCells("A1:G1");
  const t1 = s1.getCell("A1");
  t1.value     = `تقرير الميزانية التنفيذي — ${today}`;
  t1.font      = { bold: true, size: 14, color: { argb: "FF1E3A5F" } };
  t1.alignment = centerAlign;
  t1.fill      = lightBlue;
  s1.getRow(1).height = 30;
  s1.addRow([]);

  styleHeader(s1.addRow(["المانح", "الإجمالي ($)", "المصروف ($)", "الالتزامات ($)", "المتاح ($)", "نسبة الاستخدام", "الحالة"]));

  let gTotal = 0, gSpent = 0, gComm = 0;

  for (const donor of donors) {
    const dLines = budgetLines.filter(b => b.donor === donor.name);
    if (!dLines.length) continue;

    const dTotal   = dLines.reduce((s, l) => s + l.total, 0);
    const dManual  = dLines.reduce((s, l) => s + l.spent, 0);
    const dPrDone  = prs.filter(p => p.donor === donor.name && p.stage === 6).reduce((s, p) => s + (p.costUSD ?? p.estCost), 0);
    const dComm    = prs.filter(p => p.donor === donor.name && p.stage < 6) .reduce((s, p) => s + (p.costUSD ?? p.estCost), 0);
    const dSpent   = dManual + dPrDone;
    const dAvail   = dTotal - dSpent - dComm;
    const dPct     = dTotal ? Math.min(100, Math.round(((dSpent + dComm) / dTotal) * 100)) : 0;

    const rf    = rowFill(dPct, dAvail);
    const label = statusLabel(dPct, dAvail);
    const fc    = statusFontArgb(dPct, dAvail);

    const row = s1.addRow([donor.name, dTotal, dSpent, dComm, dAvail, `${dPct}%`, label]);
    row.eachCell((c, i) => {
      if (i >= 2 && i <= 5) c.numFmt = "#,##0";
      c.alignment = i === 1 ? rightAlign : centerAlign;
      c.border    = { bottom: hairBorder };
      c.fill      = i <= 5 ? whiteFill : rf;
    });
    row.getCell(5).font = { bold: true, color: { argb: dAvail < 0 ? "FFB91C1C" : "FF166534" } };
    row.getCell(7).font = { bold: true, color: { argb: fc } };
    row.height = 18;

    gTotal += dTotal; gSpent += dSpent; gComm += dComm;
  }

  s1.addRow([]);
  const gAvail = gTotal - gSpent - gComm;
  const gPct   = gTotal ? Math.min(100, Math.round(((gSpent + gComm) / gTotal) * 100)) : 0;
  const totRow = s1.addRow(["الإجمالي الكلي", gTotal, gSpent, gComm, gAvail, `${gPct}%`, statusLabel(gPct, gAvail)]);
  styleHeader(totRow, slate700);
  totRow.eachCell((c, i) => { if (i >= 2 && i <= 5) c.numFmt = "#,##0"; });

  s1.columns = [
    { width: 22 }, { width: 18 }, { width: 18 },
    { width: 18 }, { width: 18 }, { width: 16 }, { width: 24 },
  ];
  syrPrint(s1, { landscape: true, titleRow: 3 });

  // ── Sheet 2: Line Details ──────────────────────────────────────────────────
  const s2 = wb.addWorksheet("تفاصيل البنود");
  s2.views = [{ rightToLeft: true }];

  s2.mergeCells("A1:K1");
  const t2 = s2.getCell("A1");
  t2.value     = `تفاصيل بنود الميزانية — ${today}`;
  t2.font      = { bold: true, size: 13, color: { argb: "FF1E3A5F" } };
  t2.alignment = centerAlign;
  t2.fill      = lightBlue;
  s2.getRow(1).height = 26;
  s2.addRow([]);

  styleHeader(s2.addRow([
    "المانح", "كود البند", "الوصف",
    "الإجمالي ($)", "خارجي ($)", "مكتملة ($)", "التزامات ($)",
    "إجمالي المصروف ($)", "المتاح ($)", "%", "الحالة",
  ]));

  for (const line of budgetLines) {
    const { manual, prDone, committed, totalSpent, total, available, usedPct } = lineStats(line.donor, line.code);
    const rf    = rowFill(usedPct, available);
    const label = statusLabel(usedPct, available);
    const fc    = statusFontArgb(usedPct, available);

    const row = s2.addRow([
      line.donor, line.code, line.desc,
      total, manual, prDone, committed, totalSpent, available, `${usedPct}%`, label,
    ]);
    row.eachCell((c, i) => {
      if (i >= 4 && i <= 9) c.numFmt = "#,##0";
      c.alignment = i <= 3 ? rightAlign : centerAlign;
      c.border    = { bottom: hairBorder };
      c.fill      = i <= 3 ? (available < 0 ? { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF2F2" } } : whiteFill) : rf;
    });
    row.getCell(9).font  = { bold: true, color: { argb: available < 0 ? "FFB91C1C" : "FF166534" } };
    row.getCell(11).font = { bold: true, color: { argb: fc } };
    row.height = 18;
  }

  s2.columns = [
    { width: 20 }, { width: 14 }, { width: 40 },
    { width: 16 }, { width: 14 }, { width: 14 }, { width: 16 },
    { width: 18 }, { width: 16 }, { width: 8  }, { width: 24 },
  ];
  syrPrint(s2, { landscape: true, titleRow: 3 });

  // ── Sheet 3: Overrun Lines ─────────────────────────────────────────────────
  const overrunLines = budgetLines.filter(l => lineStats(l.donor, l.code).available < 0);

  const s3 = wb.addWorksheet("تجاوزات الميزانية");
  s3.views = [{ rightToLeft: true }];

  s3.mergeCells("A1:H1");
  const t3 = s3.getCell("A1");
  t3.value     = overrunLines.length > 0
    ? `⚠️ بنود متجاوِزة للميزانية (${overrunLines.length} بند) — ${today}`
    : `✅ لا توجد تجاوزات للميزانية — ${today}`;
  t3.font      = { bold: true, size: 13, color: { argb: overrunLines.length > 0 ? "FF991B1B" : "FF166534" } };
  t3.alignment = centerAlign;
  t3.fill      = overrunLines.length > 0 ? redFill : greenFill;
  s3.getRow(1).height = 26;
  s3.addRow([]);

  if (overrunLines.length > 0) {
    styleHeader(s3.addRow([
      "المانح", "كود البند", "الوصف",
      "الميزانية ($)", "إجمالي المصروف ($)", "الالتزامات ($)", "المتاح ($)", "الفائض ($)",
    ]), deepRed);

    for (const line of overrunLines) {
      const { totalSpent, committed, available } = lineStats(line.donor, line.code);
      const overBy = Math.abs(available);
      const row = s3.addRow([
        line.donor, line.code, line.desc,
        line.total, totalSpent, committed, available, overBy,
      ]);
      row.eachCell((c, i) => {
        if (i >= 4) c.numFmt = "#,##0";
        c.alignment = i <= 3 ? rightAlign : centerAlign;
        c.fill   = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF2F2" } };
        c.border = { bottom: { style: "hair", color: { argb: "FFFCA5A5" } } };
      });
      row.getCell(7).font = { bold: true, color: { argb: "FFB91C1C" } };
      row.getCell(8).font = { bold: true, color: { argb: "FFB91C1C" } };
      row.height = 18;
    }
  } else {
    const r = s3.addRow(["لا توجد بنود متجاوِزة للميزانية حالياً ✅"]);
    r.getCell(1).font      = { bold: true, color: { argb: "FF166534" }, size: 12 };
    r.getCell(1).alignment = centerAlign;
  }

  s3.columns = [
    { width: 20 }, { width: 14 }, { width: 40 },
    { width: 16 }, { width: 18 }, { width: 16 }, { width: 16 }, { width: 16 },
  ];
  syrPrint(s3, { landscape: true, titleRow: 3 });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBuffer(buffer, `SYR_Budget_Report_${dateSlug}.xlsx`);
}
