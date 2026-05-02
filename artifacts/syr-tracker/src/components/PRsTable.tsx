import { PR } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Eye } from "lucide-react";

interface PRsTableProps {
  prs: PR[];
  userRole: string;
  onEdit: (pr: PR) => void;
}

const STAGE_LABELS = ["الاستلام", "عروض الأسعار", "أمر الشراء", "قيد التسليم", "الملف المالي", "مكتمل"];
const STAGE_COLORS = [
  "bg-slate-200 text-slate-800",
  "bg-blue-100 text-blue-800",
  "bg-indigo-100 text-indigo-800",
  "bg-orange-100 text-orange-800",
  "bg-purple-100 text-purple-800",
  "bg-emerald-100 text-emerald-800"
];

export function PRsTable({ prs, userRole, onEdit }: PRsTableProps) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <Table dir="rtl">
        <TableHeader className="bg-slate-50">
          <TableRow>
            <TableHead className="text-right w-[120px] font-bold text-slate-700">الرقم (ID)</TableHead>
            <TableHead className="text-right font-bold text-slate-700">التاريخ</TableHead>
            <TableHead className="text-right font-bold text-slate-700">المانح / البند</TableHead>
            <TableHead className="text-right max-w-xs font-bold text-slate-700">الوصف</TableHead>
            <TableHead className="text-right font-bold text-slate-700">التكلفة (USD)</TableHead>
            <TableHead className="text-right font-bold text-slate-700">المرحلة</TableHead>
            <TableHead className="text-right font-bold text-slate-700">الحالة</TableHead>
            <TableHead className="text-center font-bold text-slate-700">إجراء</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {prs.map((pr) => (
            <TableRow key={pr.id} className="hover:bg-slate-50/50 transition-colors">
              <TableCell className="font-mono text-sm font-medium text-slate-700">{pr.id}</TableCell>
              <TableCell className="font-mono text-sm text-slate-600">{pr.date}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-medium text-slate-800">{pr.donor}</span>
                  <span className="text-xs text-slate-500 font-mono">{pr.code}</span>
                </div>
              </TableCell>
              <TableCell className="max-w-xs truncate text-slate-600" title={pr.desc}>
                {pr.desc}
              </TableCell>
              <TableCell className="font-mono font-medium text-slate-800">
                ${(pr.costUSD || pr.estCost).toLocaleString()}
              </TableCell>
              <TableCell>
                <Badge variant="outline" className={`${STAGE_COLORS[pr.stage - 1]} border-0 whitespace-nowrap`}>
                  {pr.stage}: {STAGE_LABELS[pr.stage - 1]}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="text-sm">
                  {pr.procSt && <div className="text-slate-700 truncate max-w-[150px]" title={pr.procSt}>{pr.procSt}</div>}
                  {pr.finSt && <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[150px]" title={pr.finSt}>{pr.finSt}</div>}
                </div>
              </TableCell>
              <TableCell className="text-center">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => onEdit(pr)}
                  className="text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                  data-testid={`edit-pr-${pr.id}`}
                >
                  {userRole === "Admin" || 
                   (userRole === "Programs" && pr.stage === 1) ||
                   (userRole === "Procurement") ||
                   (userRole === "Logistics" && pr.stage >= 2) ||
                   (userRole === "Finance" && pr.stage >= 4) ? 
                    <Edit className="h-4 w-4" /> : 
                    <Eye className="h-4 w-4" />
                  }
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {prs.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="h-32 text-center text-slate-500">
                لا يوجد طلبات متاحة
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}