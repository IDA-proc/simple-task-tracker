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

export function exportLocationsTemplate() {
  const ws = makeSheet(LOC_HEADERS, [
    ["LOC-001", "مثال: مستشفى الأمل", "حلب", "حلب", "مستشفى", "GH-2612", "200 سرير", "36.20,37.16", "", "عامل"],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "المواقع");
  download(wb, "template_locations.xlsx");
}

export function exportLocationsData(locations: Location[]) {
  const rows = locations.map(l => [
    l.id, l.name, l.area, l.governorate, l.type, l.donor,
    l.capacity || "", l.coordinates || "", l.notes || "",
    l.active ? "عامل" : "مغلق",
  ]);
  const ws = makeSheet(LOC_HEADERS, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "المواقع");
  download(wb, "locations_export.xlsx");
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

export function exportSuppliersTemplate() {
  const ws = makeSheet(SUP_HEADERS, [
    ["مثال: شركة الأمل للنقل", "نقل وتوصيل", "أحمد محمد", "+963-912-345678", "info@example.com", "حلب", "", "نشط"],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الموردون");
  download(wb, "template_suppliers.xlsx");
}

export function exportSuppliersData(suppliers: Supplier[]) {
  const rows = suppliers.map(s => [
    s.name, s.category, s.contact, s.phone,
    s.email || "", s.location, s.notes,
    s.active ? "نشط" : "غير نشط",
  ]);
  const ws = makeSheet(SUP_HEADERS, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الموردون");
  download(wb, "suppliers_export.xlsx");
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
  const wb = new ExcelJS.Workbook();

  // ── قوائم: data source for dropdowns (hidden-ish, col A = donor names) ──
  const listsWs = wb.addWorksheet("قوائم");
  knownDonors.forEach((d, i) => {
    listsWs.getCell(i + 1, 1).value = d.name;
  });

  // ── Main: بيانات الميزانية ──
  const ws = wb.addWorksheet("الميزانية");
  ws.columns = [
    { header: "المانح",                       key: "donor", width: 22 },
    { header: "كود البند",                    key: "code",  width: 14 },
    { header: "الوصف",                        key: "desc",  width: 40 },
    { header: "الميزانية الإجمالية (USD)",    key: "total", width: 24 },
    { header: "المصروف المسبق / الخارجي (USD)", key: "spent", width: 28 },
  ];
  ws.addRow([knownDonors[0]?.name || "DONOR", "X.1.1", "وصف البند", 50000, 0]);

  // Donor dropdown — column A
  ws.dataValidations.add("A2:A1001", {
    type: "list",
    allowBlank: false,
    formulae: [`'قوائم'!$A$1:$A$${knownDonors.length}`],
    showErrorMessage: true,
    errorStyle: "error",
    errorTitle: "مانح غير صحيح",
    error: `الأسماء المتاحة: ${knownDonors.map(d => d.name).join(" | ")}`,
  });

  // ── Ref: مرجع الماندون ──
  const refWs = wb.addWorksheet("مرجع — الماندون");
  refWs.addRow(["⚠️ استخدم الأسماء بالضبط كما تظهر في عمود المانح", "", "", ""]);
  refWs.addRow(["اسم المانح", "بداية المشروع", "نهاية المشروع", "الكودات الموجودة حالياً"]);
  for (const d of knownDonors) {
    const codes = existingLines.filter(b => b.donor === d.name).map(b => b.code).join(" | ");
    refWs.addRow([d.name, d.start || "—", d.end || "—", codes || "لا توجد بنود بعد"]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  downloadBuffer(buffer, "template_budget.xlsx");
}

export function exportBudgetData(
  lines: BudgetLine[],
  knownDonors: { name: string; start?: string; end?: string }[]
) {
  const rows = lines.map(l => [l.donor, l.code, l.desc, l.total, l.spent]);
  const ws = makeSheet(BUD_HEADERS, rows);
  const refWs = makeDonorRefSheet(knownDonors, lines);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الميزانية");
  XLSX.utils.book_append_sheet(wb, refWs, "مرجع — الماندون");
  download(wb, "budget_export.xlsx");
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

  // ── مرجع — بنود الميزانية ───────────────────────────────────────────────────
  const budRef = wb.addWorksheet("مرجع — بنود الميزانية");
  budRef.addRow(["⚠️ استخدم قيم المانح والكود بالضبط كما تظهر هنا", "", "", "", ""]);
  budRef.addRow(["المانح", "كود البند", "وصف البند", "الميزانية الإجمالية ($)", "المتاح التقريبي ($)"]);
  for (const b of budgetLines) {
    budRef.addRow([b.donor, b.code, b.desc, b.total, Math.max(0, b.total - b.spent)]);
  }

  // ── مرجع — المواقع ──────────────────────────────────────────────────────────
  const locRef = wb.addWorksheet("مرجع — المواقع");
  locRef.addRow(["⚠️ استخدم قيم المنطقة والموقع بالضبط كما تظهر هنا", "", "", ""]);
  locRef.addRow(["المنطقة", "اسم الموقع", "النوع", "المانح المرتبط"]);
  for (const l of locations.filter(loc => loc.active)) {
    locRef.addRow([l.area, l.name, l.type, l.donor !== "none" ? l.donor : "—"]);
  }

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

  const buffer = await wb.xlsx.writeBuffer();
  downloadBuffer(buffer, `SYR_Budget_Report_${dateSlug}.xlsx`);
}
