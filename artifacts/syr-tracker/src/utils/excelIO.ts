import * as XLSX from "xlsx";
import type { Location, Supplier, BudgetLine } from "@/data/initialData";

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

export function exportBudgetTemplate() {
  const ws = makeSheet(BUD_HEADERS, [
    ["GH-2612", "B.1.1", "رعاية صحية أولية - حلب", "50000", "0"],
    ["GH-2612", "B.1.2", "توزيع مستلزمات طبية", "30000", "5000"],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الميزانية");
  download(wb, "template_budget.xlsx");
}

export function exportBudgetData(lines: BudgetLine[]) {
  const rows = lines.map(l => [l.donor, l.code, l.desc, l.total, l.spent]);
  const ws = makeSheet(BUD_HEADERS, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الميزانية");
  download(wb, "budget_export.xlsx");
}

export async function importBudget(
  file: File,
  existing: BudgetLine[]
): Promise<{ added: BudgetLine[]; skipped: number; errors: string[] }> {
  const wb = await readFile(file);
  const rows = sheetToRows(wb);
  const added: BudgetLine[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (const row of rows) {
    const donor = String(row["المانح"] || "").trim();
    const code  = String(row["كود البند"] || "").trim();
    const desc  = String(row["الوصف"] || "").trim();
    const total = parseFloat(String(row["الميزانية الإجمالية (USD)"] || "0"));

    if (!donor || !code) { errors.push(`سطر مفقود: المانح أو كود البند`); continue; }
    if (isNaN(total) || total <= 0) { errors.push(`قيمة غير صحيحة للبند ${code}`); continue; }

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
  return { added, skipped, errors };
}
