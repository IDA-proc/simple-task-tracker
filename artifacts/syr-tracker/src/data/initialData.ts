// ─── Settings API sync helper ─────────────────────────────────────────────────
function syncSetting(key: string, value: unknown): void {
  fetch(`/api/syr/settings/${key}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value }),
  }).catch(() => {});
}

// ─── Procurement Thresholds ────────────────────────────────────────────────────

const THRESHOLDS_KEY = "syr_proc_thresholds_v1";

export interface Signatory {
  userId: string;
  name: string;
  role: string;
  department: string;
}

export interface ProcurementThreshold {
  id: string;
  name: string;
  minAmount: number;        // lower bound (inclusive); ignored when isEmergency=true
  maxAmount: number | null; // upper bound (inclusive); null = no upper limit
  isEmergency?: boolean;    // available at any amount, not range-based
  color: string;            // tailwind color token: emerald | blue | amber | orange | red | rose
  signatories?: Signatory[]; // required signatories for this threshold
}

export const DEFAULT_PROC_THRESHOLDS: ProcurementThreshold[] = [
  { id: "direct",    name: "شراء مباشر",    minAmount: 0,     maxAmount: 1000,  color: "emerald" },
  { id: "three",     name: "ثلاث عروض",      minAmount: 1001,  maxAmount: 10000, color: "blue"    },
  { id: "one_env",   name: "ظرف مغلق",       minAmount: 10001, maxAmount: 50000, color: "amber"   },
  { id: "two_env",   name: "ظرفين مغلقين",   minAmount: 50001, maxAmount: null,  color: "orange"  },
  { id: "emergency", name: "شراء طوارئ",     minAmount: 0,     maxAmount: null,  isEmergency: true, color: "rose" },
];

export function loadProcThresholds(): ProcurementThreshold[] {
  try {
    const s = localStorage.getItem(THRESHOLDS_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  return DEFAULT_PROC_THRESHOLDS.map(t => ({ ...t }));
}

export function saveProcThresholds(list: ProcurementThreshold[]): void {
  localStorage.setItem(THRESHOLDS_KEY, JSON.stringify(list));
  syncSetting("procThresholds", list);
}

/** Returns the best-matched threshold for a given amount (non-emergency only) */
export function suggestThreshold(amount: number, thresholds: ProcurementThreshold[]): ProcurementThreshold | null {
  return thresholds.find(t =>
    !t.isEmergency &&
    amount >= t.minAmount &&
    (t.maxAmount === null || amount <= t.maxAmount)
  ) ?? null;
}

export interface PRHistoryEntry {
  id: string;
  time: string;       // ISO timestamp
  who: string;        // user display name
  role: string;       // user role key
  field: string;      // Arabic field label (or "إنشاء الطلب")
  from?: string;      // previous value (omitted for creation)
  to: string;         // new value
}

export interface PRSignature {
  userId: string;
  name: string;
  role: string;
  department: string;
  order: number;
  signedAt?: string;   // ISO timestamp when signed
  comment?: string;
}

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
  // Responsible persons per department
  personPrograms?: string;
  personProcurement?: string;
  personLogistics?: string;
  personFinance?: string;
  procurementMethod?: string; // عتبة الشراء المختارة
  // Issuance workflow
  issuanceStatus?: 'draft' | 'pending_signatures' | 'submitted';
  signatures?: PRSignature[];
  submittedAt?: string;        // ISO when fully signed & submitted
  createdBy?: string;          // userId of creator
  // Rejection fields
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  // Per-PR audit trail
  history?: PRHistoryEntry[];
  // Project linkage (#11)
  project?: string;
  // Multiple suppliers (#4)
  suppliers?: string[];
  // URL-based attachments (#22)
  attachments?: { name: string; url: string; addedAt: string; addedBy: string }[];
}

// ─── Staff per department ──────────────────────────────────────────────────────

const STAFF_KEY = "syr_dept_staff_v1";

export interface DeptStaff {
  programs:    string[];
  procurement: string[];
  logistics:   string[];
  finance:     string[];
}

export const DEFAULT_DEPT_STAFF: DeptStaff = {
  programs:    ["أحمد حسن", "لينا خليل", "عمر فاضل", "رانيا موسى"],
  procurement: ["سارة أحمد", "محمود ناصر", "طارق سيد"],
  logistics:   ["هنا دياب", "كريم سليم", "نور الدين"],
  finance:     ["فرح عدنان", "خالد محمود", "ميسم حمدان"],
};

export function loadDeptStaff(): DeptStaff {
  try {
    const s = localStorage.getItem(STAFF_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed && typeof parsed === "object") return { ...DEFAULT_DEPT_STAFF, ...parsed };
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_DEPT_STAFF };
}

export function saveDeptStaff(staff: DeptStaff): void {
  localStorage.setItem(STAFF_KEY, JSON.stringify(staff));
  syncSetting("deptStaff", staff);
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
  email?: string;
  location: string;
  notes: string;
  active: boolean;
}

// ─── Supplier Categories ───────────────────────────────────────────────────────

const CATS_KEY = "syr_supplier_cats_v1";

export const DEFAULT_SUPPLIER_CATEGORIES: string[] = [
  "نقل وتوصيل",
  "وقود",
  "مستلزمات طبية",
  "مواد عامة",
  "اتصالات وانترنت",
  "غذاء وتموين",
  "صيانة وإنشاء",
  "قرطاسية ومكتبية",
];

export function loadSupplierCategories(): string[] {
  try {
    const s = localStorage.getItem(CATS_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  return [...DEFAULT_SUPPLIER_CATEGORIES];
}

export function saveSupplierCategories(cats: string[]): void {
  localStorage.setItem(CATS_KEY, JSON.stringify(cats));
  syncSetting("supplierCategories", cats);
}

// ─── Procurement Statuses ───────────────────────────────────────────────────
const PROC_ST_KEY = "syr_proc_statuses_v1";

export const DEFAULT_PROC_STATUSES: string[] = [
  "Collecting Quotations",
  "CBA & PO Preparation",
  "Pending for Delivery",
  "Pending for Payment",
  "Received",
  "COMPLETED",
  "CANCELLED",
];

export function loadProcStatuses(): string[] {
  try {
    const s = localStorage.getItem(PROC_ST_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  return [...DEFAULT_PROC_STATUSES];
}

export function saveProcStatuses(list: string[]): void {
  localStorage.setItem(PROC_ST_KEY, JSON.stringify(list));
  syncSetting("procStatuses", list);
}

// ─── Finance / Cash Statuses ────────────────────────────────────────────────
const FIN_ST_KEY = "syr_fin_statuses_v1";

export const DEFAULT_FIN_STATUSES: string[] = [
  "تم تسليم الملف بانتظار دفع PTT",
  "تم التنفيذ وبحاجة لدفع كاش",
  "لم يتم التنفيذ بسبب عدم وجود كاش",
];

export function loadFinStatuses(): string[] {
  try {
    const s = localStorage.getItem(FIN_ST_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  return [...DEFAULT_FIN_STATUSES];
}

export function saveFinStatuses(list: string[]): void {
  localStorage.setItem(FIN_ST_KEY, JSON.stringify(list));
  syncSetting("finStatuses", list);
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

// ─── User & Permissions System ───────────────────────────────────────────────

export type PageKey =
  | "dashboard"
  | "summary"
  | "issuance"
  | "requests"
  | "procurement"
  | "logistics"
  | "finance"
  | "budget"
  | "suppliers"
  | "locations"
  | "changelog"
  | "users"
  | "settings";

export type PermLevel = "none" | "view" | "edit";

export interface UserPermissions {
  [page: string]: PermLevel;
}

export interface AppUser {
  id: string;
  name: string;
  username: string;
  password: string;
  email?: string;     // for email notifications
  role: string;       // Programs | Procurement | Logistics | Finance | Management | Admin
  department: string;
  active: boolean;
  permissions: UserPermissions;
  allowedDonors?: string[];   // empty/undefined = all donors allowed (#23)
  allowedAreas?: string[];    // empty/undefined = all areas allowed (#23)
}

// Settings audit log (#10)
const SETTINGS_AUDIT_KEY = "syr_settings_audit_v1";
export interface SettingsAuditEntry {
  id: string;
  time: string;
  who: string;
  section: string;
  detail: string;
}
export function logSettingsAudit(who: string, section: string, detail: string): void {
  try {
    const entries: SettingsAuditEntry[] = JSON.parse(localStorage.getItem(SETTINGS_AUDIT_KEY) || "[]");
    entries.unshift({ id: `sa-${Date.now()}`, time: new Date().toISOString(), who, section, detail });
    localStorage.setItem(SETTINGS_AUDIT_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {}
}
export function loadSettingsAudit(): SettingsAuditEntry[] {
  try { return JSON.parse(localStorage.getItem(SETTINGS_AUDIT_KEY) || "[]"); } catch { return []; }
}

// Stage transition rules
export interface StageRule {
  stage: number;
  label: string;
  description: string;
  trigger: string; // what field/action triggers moving to this stage
  color: string;
}

export const STAGE_RULES: StageRule[] = [
  { stage: 1, label: "إنشاء الطلب",         description: "تم إنشاء الطلب من قسم البرامج",                   trigger: "إنشاء الطلب (تلقائي)",                color: "bg-slate-400" },
  { stage: 2, label: "استلام المشتريات",    description: "استلمت المشتريات الطلب وبدأت المعالجة",           trigger: "تعبئة تاريخ استلام الطلب (prReceived)",  color: "bg-blue-500" },
  { stage: 3, label: "إعداد أمر الشراء",   description: "تم إعداد CBA وأمر الشراء واعتماده",              trigger: "تعبئة تاريخ CBA/PO (cbaPO)",             color: "bg-indigo-500" },
  { stage: 4, label: "متفق على التسليم",   description: "تم الاتفاق مع المورد على تاريخ التسليم",          trigger: "تعبئة تاريخ التسليم المتفق عليه (agreedDel)", color: "bg-orange-500" },
  { stage: 5, label: "تم التسليم",          description: "تم استلام البضاعة فعلياً وانتظار معالجة الدفع",  trigger: "تعبئة تاريخ الاستلام الفعلي (actualDel)", color: "bg-purple-500" },
  { stage: 6, label: "مكتمل ومدفوع",       description: "تم الدفع وإغلاق الطلب وتحديث الميزانية",          trigger: "تعبئة تاريخ الدفع (payDate)",             color: "bg-emerald-500" },
];

const STAGE_SETTINGS_KEY_EXT = "syr_stage_rules_v1";
export function loadStageRules(): StageRule[] {
  try {
    const s = localStorage.getItem(STAGE_SETTINGS_KEY_EXT);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* ignore */ }
  return STAGE_RULES;
}

// Default permissions per role
export function defaultPermsForRole(role: string): UserPermissions {
  return defaultPerms(role);
}

function defaultPerms(role: string): UserPermissions {
  const none: UserPermissions = { dashboard:"none",summary:"none",issuance:"none",requests:"none",procurement:"none",logistics:"none",finance:"none",budget:"none",suppliers:"none",locations:"none",changelog:"none",users:"none",settings:"none" };
  if (role === "Admin") {
    return { dashboard:"edit",summary:"view",issuance:"edit",requests:"edit",procurement:"edit",logistics:"edit",finance:"edit",budget:"edit",suppliers:"edit",locations:"edit",changelog:"view",users:"edit",settings:"edit" };
  }
  if (role === "Management") {
    return { ...none, dashboard:"view",summary:"view",issuance:"view",requests:"view",procurement:"view",logistics:"view",finance:"view",budget:"view",changelog:"view" };
  }
  if (role === "Programs") {
    return { ...none, dashboard:"view",summary:"view",issuance:"edit",requests:"edit",budget:"view",locations:"edit" };
  }
  if (role === "Procurement") {
    return { ...none, dashboard:"view",summary:"view",issuance:"view",requests:"view",procurement:"edit",suppliers:"edit" };
  }
  if (role === "Logistics") {
    return { ...none, dashboard:"view",summary:"view",issuance:"view",requests:"view",logistics:"edit" };
  }
  if (role === "Finance") {
    return { ...none, dashboard:"view",summary:"view",issuance:"view",finance:"edit",budget:"view" };
  }
  return none;
}

export const INITIAL_USERS: AppUser[] = [
  // Admin
  { id:"U000", name:"مدير النظام", username:"admin", password:"admin123", email:"admin@syr-tracker.org", role:"Admin", department:"الإدارة العليا", active:true, permissions: defaultPerms("Admin") },
  // Management
  { id:"U001", name:"خالد العمر", username:"khalid.omar", password:"syr2026", email:"khalid.omar@syr-tracker.org", role:"Management", department:"الإدارة", active:true, permissions: defaultPerms("Management") },
  { id:"U002", name:"سمر الحسن", username:"samar.hassan", password:"syr2026", email:"samar.hassan@syr-tracker.org", role:"Management", department:"الإدارة", active:true, permissions: defaultPerms("Management") },
  // Programs
  { id:"U011", name:"أحمد حسان", username:"ahmad.hassan", password:"syr2026", email:"ahmad.hassan@syr-tracker.org", role:"Programs", department:"قسم البرامج", active:true, permissions: defaultPerms("Programs") },
  { id:"U012", name:"لينا خليل", username:"lina.khalil", password:"syr2026", email:"lina.khalil@syr-tracker.org", role:"Programs", department:"قسم البرامج", active:true, permissions: defaultPerms("Programs") },
  { id:"U013", name:"عمر سالم", username:"omar.salim", password:"syr2026", email:"omar.salim@syr-tracker.org", role:"Programs", department:"قسم البرامج", active:true, permissions: defaultPerms("Programs") },
  { id:"U014", name:"دينا عمر", username:"dina.omar", password:"syr2026", email:"dina.omar@syr-tracker.org", role:"Programs", department:"قسم البرامج", active:true, permissions: defaultPerms("Programs") },
  { id:"U015", name:"كريم سعيد", username:"karim.said", password:"syr2026", email:"karim.said@syr-tracker.org", role:"Programs", department:"قسم البرامج", active:true, permissions: defaultPerms("Programs") },
  { id:"U016", name:"نور الدين", username:"nour.din", password:"syr2026", email:"nour.din@syr-tracker.org", role:"Programs", department:"قسم البرامج", active:true, permissions: defaultPerms("Programs") },
  // Procurement
  { id:"U021", name:"سارة أحمد", username:"sara.ahmed", password:"syr2026", email:"sara.ahmed@syr-tracker.org", role:"Procurement", department:"قسم المشتريات", active:true, permissions: defaultPerms("Procurement") },
  { id:"U022", name:"محمود ناصر", username:"mahmoud.nasser", password:"syr2026", email:"mahmoud.nasser@syr-tracker.org", role:"Procurement", department:"قسم المشتريات", active:true, permissions: defaultPerms("Procurement") },
  { id:"U023", name:"فاطمة الرشيد", username:"fatima.rashid", password:"syr2026", email:"fatima.rashid@syr-tracker.org", role:"Procurement", department:"قسم المشتريات", active:true, permissions: defaultPerms("Procurement") },
  // Logistics
  { id:"U031", name:"رانيا خليل", username:"rania.khalil", password:"syr2026", email:"rania.khalil@syr-tracker.org", role:"Logistics", department:"قسم اللوجستيك", active:true, permissions: defaultPerms("Logistics") },
  { id:"U032", name:"ليلى نور", username:"layla.nour", password:"syr2026", email:"layla.nour@syr-tracker.org", role:"Logistics", department:"قسم اللوجستيك", active:true, permissions: defaultPerms("Logistics") },
  // Finance
  { id:"U041", name:"حسان محمود", username:"hassan.mahmoud", password:"syr2026", email:"hassan.mahmoud@syr-tracker.org", role:"Finance", department:"قسم المالية", active:true, permissions: defaultPerms("Finance") },
  { id:"U042", name:"ياسمين فارس", username:"yasmin.faris", password:"syr2026", email:"yasmin.faris@syr-tracker.org", role:"Finance", department:"قسم المالية", active:true, permissions: defaultPerms("Finance") },
];

export const DONORS = [
  { name: "2714-DAM",    start: "01 Apr 2026", end: "30 May 2026" },
  { name: "Hasene-2601", start: "01 Apr 2026", end: "28 Feb 2027" },
  { name: "IOM-26",      start: "",            end: "" },
  { name: "GH-2612",     start: "01 Jan 2026", end: "31 Dec 2026" },
];

export const INITIAL_BUDGET_LINES: BudgetLine[] = [
  { donor:"2714-DAM",    code:"3.4",   desc:"Vehicle Rent & Driver and Fuel for border point",            total:3000,  spent:490  },
  { donor:"2714-DAM",    code:"4.11",  desc:"Internet & Utilities (Including staff daily meals)",          total:4000,  spent:960  },
  { donor:"2714-DAM",    code:"4.12",  desc:"Medical coordination with transportation",                   total:500,   spent:350  },
  { donor:"Hasene-2601", code:"1.2.2", desc:"Running Costs for Soran PHCC",                               total:1500,  spent:145  },
  { donor:"Hasene-2601", code:"1.2.3", desc:"Staff transportation and project management",                total:4600,  spent:0    },
  { donor:"Hasene-2601", code:"1.2.4", desc:"Fuel for Generators and Electrical Subscription",            total:10000, spent:1317 },
  { donor:"Hasene-2601", code:"1.2.5", desc:"Internet Subscription and phone Communication",              total:600,   spent:0    },
  { donor:"Hasene-2601", code:"1.2.6", desc:"Cleaning and Sterilization Materials",                       total:700,   spent:420  },
  { donor:"Hasene-2601", code:"1.2.7", desc:"Maintenance of Medical and non-medical equipment",           total:1200,  spent:976  },
  { donor:"Hasene-2601", code:"1.2.8", desc:"Drinking and washing water",                                 total:500,   spent:98   },
  { donor:"IOM-26",      code:"B.1",   desc:"Vehicle Rent & Driver and Fuel",                             total:6000,  spent:4700 },
  { donor:"IOM-26",      code:"B.2",   desc:"Medication & consumables & small medical equipment",         total:4000,  spent:4500 },
  { donor:"IOM-26",      code:"B.3",   desc:"Staff meals, internet, utilities and other support costs",   total:6000,  spent:4500 },
  { donor:"IOM-26",      code:"B.4",   desc:"Medical coordination and supervision fees",                  total:3000,  spent:2250 },
  { donor:"GH-2612",     code:"B.1.1", desc:"Medical consumables and medicines for three clinics",        total:9000,  spent:0    },
  { donor:"GH-2612",     code:"E.1.1", desc:"Vehicle running costs for three clinics",                    total:3500,  spent:246  },
  { donor:"GH-2612",     code:"E.1.2", desc:"Transportation for staff between Al Bab and Jarablus",       total:1500,  spent:0    },
];

export const INITIAL_SUPPLIERS: Supplier[] = [
  { id:"S001", name:"Al-Amal Transport",    category:"Transport", contact:"Ahmad Saleh",    phone:"+90 532 111 2233", location:"Azaz",     notes:"نقل حدودي موثوق",       active:true  },
  { id:"S002", name:"Gulf Fuel Co.",        category:"Fuel",      contact:"Khalid Omar",    phone:"+90 532 222 3344", location:"Sarmada",  notes:"توريد وقود شهري",       active:true  },
  { id:"S003", name:"MedSupply Syria",      category:"Medical",   contact:"Rania Hassan",   phone:"+90 533 333 4455", location:"Ghandura", notes:"مستلزمات طبية",         active:true  },
  { id:"S004", name:"Local Supplies LLC",   category:"General",   contact:"Tariq Nasser",   phone:"+90 534 444 5566", location:"Azaz",     notes:"مواد تنظيف وقرطاسية",  active:true  },
  { id:"S005", name:"Al Baraka Trading",    category:"General",   contact:"Yusuf Khalil",   phone:"+90 535 555 6677", location:"Albab",    notes:"تجارة عامة",             active:true  },
  { id:"S006", name:"SyrNet Telecom",       category:"Telecom",   contact:"Lina Diab",      phone:"+90 536 666 7788", location:"Azaz",     notes:"اشتراكات انترنت",       active:true  },
  { id:"S007", name:"Aleppo Medical Center",category:"Medical",   contact:"Dr. Sami Farid", phone:"+90 537 777 8899", location:"Albab",    notes:"اجهزة طبية",             active:false },
];

export const INITIAL_LOCATIONS: Location[] = [
  { id:"L001", area:"Azaz",     name:"Azaz PHC",              type:"Primary Health Care",  governorate:"Aleppo", donor:"2714-DAM",    active:true  },
  { id:"L002", area:"Sarmada",  name:"Soran PHCC",            type:"Primary Health Care",  governorate:"Idlib",  donor:"Hasene-2601", active:true  },
  { id:"L003", area:"Ghandura", name:"Jarablus Camp Clinic",  type:"Camp Clinic",          governorate:"Aleppo", donor:"GH-2612",     active:true  },
  { id:"L004", area:"Azaz",     name:"IOM Field Office",      type:"Field Office",         governorate:"Aleppo", donor:"IOM-26",      active:true  },
  { id:"L005", area:"Albab",    name:"Al Bab Clinic",         type:"Primary Health Care",  governorate:"Aleppo", donor:"GH-2612",     active:true  },
  { id:"L006", area:"Afrin",    name:"Afrin Support Center",  type:"Distribution Center",  governorate:"Aleppo", donor:"none",        active:false },
];

export const INITIAL_PRS: PR[] = [
  {
    id:"SYR-0426-001", date:"01 Apr 2026", donor:"2714-DAM", code:"3.4", area:"Azaz", center:"Azaz PHC", requestor:"Ahmad Hassan",
    desc:"Vehicle rental for border crossing supply run — April batch", estCost:800, reqDelivery:"15 Apr 2026", stage:6,
    prReceived:"05 Apr 2026", cbaPO:"08 Apr 2026", cbaOK:"10 Apr 2026", supplier:"Al-Amal Transport", costUSD:760,
    person:"Sara Ahmed", procSt:"Received", finSt:"تم تسليم الملف بانتظار دفع PTT",
    agreedDel:"12 Apr 2026", actualDel:"14 Apr 2026", finFileDate:"16 Apr 2026", finRec:"20 Apr 2026", payDate:"28 Apr 2026"
  },
  {
    id:"SYR-0426-002", date:"03 Apr 2026", donor:"Hasene-2601", code:"1.2.4", area:"Sarmada", center:"Soran PHCC", requestor:"Lina Khalil",
    desc:"Fuel purchase for generators — monthly supply May", estCost:2200, reqDelivery:"20 Apr 2026", stage:3,
    prReceived:"06 Apr 2026", cbaPO:"12 Apr 2026", cbaOK:"14 Apr 2026", supplier:"Gulf Fuel Co.", costUSD:2100,
    person:"Mahmoud Nasser", procSt:"Pending for Delivery", agreedDel:"22 Apr 2026"
  },
  {
    id:"SYR-0426-003", date:"05 Apr 2026", donor:"GH-2612", code:"B.1.1", area:"Ghandura", center:"Jarablus Camp Clinic", requestor:"Omar Salim",
    desc:"Medical consumables replenishment — Q2 batch", estCost:3500, reqDelivery:"25 Apr 2026", stage:2,
    prReceived:"10 Apr 2026", person:"Fatima Al-Rashid", procSt:"Collecting Quotations"
  },
  {
    id:"SYR-0426-004", date:"08 Apr 2026", donor:"IOM-26", code:"B.1", area:"Azaz", center:"IOM Field Office", requestor:"Hassan Mahmoud",
    desc:"Vehicle rental and fuel — field coordination rounds", estCost:1800, reqDelivery:"18 Apr 2026", stage:5,
    prReceived:"10 Apr 2026", cbaPO:"13 Apr 2026", cbaOK:"15 Apr 2026", supplier:"Al-Amal Transport", costUSD:1750,
    person:"Rania Khalil", procSt:"Pending for Payment", finSt:"تم التنفيذ وبحاجة لدفع كاش",
    agreedDel:"18 Apr 2026", actualDel:"19 Apr 2026", finFileDate:"21 Apr 2026"
  },
  {
    id:"SYR-0426-005", date:"10 Apr 2026", donor:"Hasene-2601", code:"1.2.6", area:"Sarmada", center:"Soran PHCC", requestor:"Dina Omar",
    desc:"Cleaning and sterilization materials — monthly restocking", estCost:280, reqDelivery:"22 Apr 2026", stage:1
  },
  {
    id:"SYR-0426-006", date:"12 Apr 2026", donor:"GH-2612", code:"E.1.1", area:"Albab", center:"Al Bab Clinic", requestor:"Karim Said",
    desc:"Vehicle running costs — clinic shuttle Al Bab to Jarablus", estCost:600, reqDelivery:"30 Apr 2026", stage:4,
    prReceived:"14 Apr 2026", cbaPO:"16 Apr 2026", cbaOK:"17 Apr 2026", supplier:"Al-Amal Transport", costUSD:580,
    person:"Layla Nour", procSt:"Pending for Delivery", agreedDel:"28 Apr 2026"
  },
];

export const ROLE_COLORS: Record<string, string> = {
  Admin:       "bg-slate-800",
  Management:  "bg-rose-600",
  Programs:    "bg-blue-600",
  Procurement: "bg-orange-500",
  Logistics:   "bg-emerald-600",
  Finance:     "bg-purple-600",
};

export const ROLE_ARABIC: Record<string, string> = {
  Admin:       "مدير النظام",
  Management:  "الإدارة",
  Programs:    "قسم البرامج",
  Procurement: "قسم المشتريات",
  Logistics:   "قسم اللوجستيك",
  Finance:     "قسم المالية",
};

/** Returns true if this PR is stalled waiting for cash payment */
export function isCashBlocked(pr: { finSt?: string }): boolean {
  if (!pr.finSt) return false;
  return (
    pr.finSt.includes("كاش") ||
    pr.finSt.toLowerCase().includes("cash")
  );
}

export const ALL_PAGES: { key: PageKey; label: string; roles: string[] }[] = [
  { key:"dashboard",    label:"لوحة التحكم",       roles:["Admin","Management","Programs","Procurement","Logistics","Finance"] },
  { key:"summary",      label:"ملخص شامل",         roles:["Admin","Management","Programs","Procurement","Logistics","Finance"] },
  { key:"issuance",     label:"اصدار طلب شراء",   roles:["Admin","Management","Programs","Procurement","Logistics","Finance"] },
  { key:"requests",     label:"الطلبات",             roles:["Admin","Programs","Procurement","Logistics","Finance"] },
  { key:"procurement",  label:"المشتريات",           roles:["Admin","Procurement"] },
  { key:"logistics",    label:"اللوجستيك",           roles:["Admin","Logistics"] },
  { key:"finance",      label:"المالية",              roles:["Admin","Finance"] },
  { key:"budget",       label:"الميزانية",            roles:["Admin","Finance","Programs","Management"] },
  { key:"suppliers",    label:"الموردون",             roles:["Admin","Procurement"] },
  { key:"locations",    label:"المواقع",              roles:["Admin","Programs"] },
  { key:"changelog",    label:"سجل التغييرات",       roles:["Admin"] },
  { key:"users",        label:"إدارة المستخدمين",    roles:["Admin"] },
  { key:"settings",     label:"الإعدادات",            roles:["Admin"] },
];
