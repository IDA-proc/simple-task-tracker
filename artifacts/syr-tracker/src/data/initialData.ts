export interface PR {
  id: string;
  date: string;
  donor: string;
  code: string;
  area: string;
  center: string;
  requestor: string;
  desc: string;
  estCost: number;
  reqDelivery: string;
  prReceived?: string;
  cbaPO?: string;
  cbaOK?: string;
  supplier?: string;
  costUSD?: number;
  person?: string;
  procSt?: string;
  finSt?: string;
  agreedDel?: string;
  actualDel?: string;
  finFileDate?: string;
  finRec?: string;
  payDate?: string;
  stage: number;
}

export interface BudgetLine {
  donor: string;
  code: string;
  desc: string;
  total: number;
  spent: number;
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  contact: string;
  phone: string;
  location: string;
  notes: string;
  active: boolean;
}

export interface Location {
  id: string;
  area: string;
  name: string;
  type: string;
  governorate: string;
  donor: string;
  capacity?: string;
  coordinates?: string;
  notes?: string;
  active: boolean;
}

export interface ChangelogEntry {
  id: string;
  who: string;
  role: string;
  color: string;
  msg: string;
  time: string;
}

export const DONORS = [
  { name: "2714-DAM", start: "01 Apr 2026", end: "30 May 2026" },
  { name: "Hasene-2601", start: "01 Apr 2026", end: "28 Feb 2027" },
  { name: "IOM-26", start: "", end: "" },
  { name: "GH-2612", start: "01 Jan 2026", end: "31 Dec 2026" },
];

export const INITIAL_BUDGET_LINES: BudgetLine[] = [
  { donor: "2714-DAM", code: "3.4", desc: "Vehicle Rent & Driver and Fuel for border point", total: 3000, spent: 490 },
  { donor: "2714-DAM", code: "4.11", desc: "Internet & Utilities (Including staff daily meals)", total: 4000, spent: 960 },
  { donor: "2714-DAM", code: "4.12", desc: "Medical coordination with transportation", total: 500, spent: 350 },
  { donor: "Hasene-2601", code: "1.2.2", desc: "Running Costs for Soran PHCC", total: 1500, spent: 145 },
  { donor: "Hasene-2601", code: "1.2.3", desc: "Staff transportation and project management", total: 4600, spent: 0 },
  { donor: "Hasene-2601", code: "1.2.4", desc: "Fuel for Generators and Electrical Subscription", total: 10000, spent: 1317 },
  { donor: "Hasene-2601", code: "1.2.5", desc: "Internet Subscription and phone Communication", total: 600, spent: 0 },
  { donor: "Hasene-2601", code: "1.2.6", desc: "Cleaning and Sterilization Materials", total: 700, spent: 420 },
  { donor: "Hasene-2601", code: "1.2.7", desc: "Maintenance of Medical and non-medical equipment", total: 1200, spent: 976 },
  { donor: "Hasene-2601", code: "1.2.8", desc: "Drinking and washing water", total: 500, spent: 98 },
  { donor: "IOM-26", code: "B.1", desc: "Vehicle Rent & Driver and Fuel", total: 6000, spent: 4700 },
  { donor: "IOM-26", code: "B.2", desc: "Medication & consumables & small medical equipment", total: 4000, spent: 4500 },
  { donor: "IOM-26", code: "B.3", desc: "Staff meals, internet, utilities and other support costs", total: 6000, spent: 4500 },
  { donor: "IOM-26", code: "B.4", desc: "Medical coordination and supervision fees", total: 3000, spent: 2250 },
  { donor: "GH-2612", code: "B.1.1", desc: "Medical consumables and medicines for three clinics", total: 9000, spent: 0 },
  { donor: "GH-2612", code: "E.1.1", desc: "Vehicle running costs for three clinics", total: 3500, spent: 246 },
  { donor: "GH-2612", code: "E.1.2", desc: "Transportation for staff between Al Bab and Jarablus", total: 1500, spent: 0 },
];

export const INITIAL_SUPPLIERS: Supplier[] = [
  { id: "S001", name: "Al-Amal Transport", category: "Transport", contact: "Ahmad Saleh", phone: "+90 532 111 2233", location: "Azaz", notes: "نقل حدودي موثوق", active: true },
  { id: "S002", name: "Gulf Fuel Co.", category: "Fuel", contact: "Khalid Omar", phone: "+90 532 222 3344", location: "Sarmada", notes: "توريد وقود شهري", active: true },
  { id: "S003", name: "MedSupply Syria", category: "Medical", contact: "Rania Hassan", phone: "+90 533 333 4455", location: "Ghandura", notes: "مستلزمات طبية", active: true },
  { id: "S004", name: "Local Supplies LLC", category: "General", contact: "Tariq Nasser", phone: "+90 534 444 5566", location: "Azaz", notes: "مواد تنظيف وقرطاسية", active: true },
  { id: "S005", name: "Al Baraka Trading", category: "General", contact: "Yusuf Khalil", phone: "+90 535 555 6677", location: "Albab", notes: "تجارة عامة", active: true },
  { id: "S006", name: "SyrNet Telecom", category: "Telecom", contact: "Lina Diab", phone: "+90 536 666 7788", location: "Azaz", notes: "اشتراكات انترنت", active: true },
  { id: "S007", name: "Aleppo Medical Center", category: "Medical", contact: "Dr. Sami Farid", phone: "+90 537 777 8899", location: "Albab", notes: "اجهزة طبية", active: false },
];

export const INITIAL_LOCATIONS: Location[] = [
  { id: "L001", area: "Azaz", name: "Azaz PHC", type: "Primary Health Care", governorate: "Aleppo", donor: "2714-DAM", active: true },
  { id: "L002", area: "Sarmada", name: "Soran PHCC", type: "Primary Health Care", governorate: "Idlib", donor: "Hasene-2601", active: true },
  { id: "L003", area: "Ghandura", name: "Jarablus Camp Clinic", type: "Camp Clinic", governorate: "Aleppo", donor: "GH-2612", active: true },
  { id: "L004", area: "Azaz", name: "IOM Field Office", type: "Field Office", governorate: "Aleppo", donor: "IOM-26", active: true },
  { id: "L005", area: "Albab", name: "Al Bab Clinic", type: "Primary Health Care", governorate: "Aleppo", donor: "GH-2612", active: true },
  { id: "L006", area: "Afrin", name: "Afrin Support Center", type: "Distribution Center", governorate: "Aleppo", donor: "none", active: false },
];

export const INITIAL_PRS: PR[] = [
  {
    id: "SYR-0426-001", date: "01 Apr 2026", donor: "2714-DAM", code: "3.4", area: "Azaz", center: "Azaz PHC", requestor: "Ahmad Hassan", desc: "Vehicle rental for border crossing supply run — April batch", estCost: 800, reqDelivery: "15 Apr 2026", stage: 6,
    prReceived: "05 Apr 2026", cbaPO: "08 Apr 2026", cbaOK: "10 Apr 2026", supplier: "Al-Amal Transport", costUSD: 760, person: "Sara Ahmed", procSt: "Received", finSt: "تم تسليم الملف بانتظار دفع PTT", agreedDel: "12 Apr 2026", actualDel: "14 Apr 2026", finFileDate: "16 Apr 2026", finRec: "20 Apr 2026", payDate: "28 Apr 2026"
  },
  {
    id: "SYR-0426-002", date: "03 Apr 2026", donor: "Hasene-2601", code: "1.2.4", area: "Sarmada", center: "Soran PHCC", requestor: "Lina Khalil", desc: "Fuel purchase for generators — monthly supply May", estCost: 2200, reqDelivery: "20 Apr 2026", stage: 3,
    prReceived: "06 Apr 2026", cbaPO: "12 Apr 2026", cbaOK: "14 Apr 2026", supplier: "Gulf Fuel Co.", costUSD: 2100, person: "Mahmoud Nasser", procSt: "Pending for Delivery", agreedDel: "22 Apr 2026"
  },
  {
    id: "SYR-0426-003", date: "05 Apr 2026", donor: "GH-2612", code: "B.1.1", area: "Ghandura", center: "Jarablus Camp Clinic", requestor: "Omar Salim", desc: "Medical consumables replenishment — Q2 batch", estCost: 3500, reqDelivery: "25 Apr 2026", stage: 2,
    prReceived: "10 Apr 2026", person: "Fatima Al-Rashid", procSt: "Collecting Quotations"
  },
  {
    id: "SYR-0426-004", date: "08 Apr 2026", donor: "IOM-26", code: "B.1", area: "Azaz", center: "IOM Field Office", requestor: "Hassan Mahmoud", desc: "Vehicle rental and fuel — field coordination rounds", estCost: 1800, reqDelivery: "18 Apr 2026", stage: 5,
    prReceived: "10 Apr 2026", cbaPO: "13 Apr 2026", cbaOK: "15 Apr 2026", supplier: "Al-Amal Transport", costUSD: 1750, person: "Rania Khalil", procSt: "Pending for Payment", finSt: "تم التنفيذ وبحاجة لدفع كاش", agreedDel: "18 Apr 2026", actualDel: "19 Apr 2026", finFileDate: "21 Apr 2026"
  },
  {
    id: "SYR-0426-005", date: "10 Apr 2026", donor: "Hasene-2601", code: "1.2.6", area: "Sarmada", center: "Soran PHCC", requestor: "Dina Omar", desc: "Cleaning and sterilization materials — monthly restocking", estCost: 280, reqDelivery: "22 Apr 2026", stage: 1
  },
  {
    id: "SYR-0426-006", date: "12 Apr 2026", donor: "GH-2612", code: "E.1.1", area: "Albab", center: "Al Bab Clinic", requestor: "Karim Said", desc: "Vehicle running costs — clinic shuttle Al Bab to Jarablus", estCost: 600, reqDelivery: "30 Apr 2026", stage: 4,
    prReceived: "14 Apr 2026", cbaPO: "16 Apr 2026", cbaOK: "17 Apr 2026", supplier: "Al-Amal Transport", costUSD: 580, person: "Layla Nour", procSt: "Pending for Delivery", agreedDel: "28 Apr 2026"
  }
];

export const ROLE_COLORS: Record<string, string> = {
  Admin: "bg-slate-800",
  Programs: "bg-blue-600",
  Procurement: "bg-orange-500",
  Logistics: "bg-emerald-600",
  Finance: "bg-purple-600"
};

export const ROLE_ARABIC: Record<string, string> = {
  Admin: "مدير النظام",
  Programs: "قسم البرامج",
  Procurement: "قسم المشتريات",
  Logistics: "قسم اللوجستيك",
  Finance: "قسم المالية"
};
