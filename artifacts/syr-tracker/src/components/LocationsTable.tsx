import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Location } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Plus } from "lucide-react";
import { LocationForm } from "./LocationForm";

export function LocationsTable() {
  const { state, updateLocation, addChangelog } = useStore();
  const { user } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);

  const canEdit = user?.role === "Admin" || user?.role === "Programs";

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">إدارة المواقع</h2>
        {canEdit && (
          <Button onClick={() => setIsFormOpen(true)} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="h-4 w-4 ml-2" />
            إضافة موقع
          </Button>
        )}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <Table dir="rtl">
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="text-right font-bold text-slate-700">ID</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الاسم</TableHead>
              <TableHead className="text-right font-bold text-slate-700">المنطقة</TableHead>
              <TableHead className="text-right font-bold text-slate-700">النوع</TableHead>
              <TableHead className="text-right font-bold text-slate-700">المانح المرتبط</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الحالة</TableHead>
              {canEdit && <TableHead className="text-center font-bold text-slate-700">إجراء</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.locations.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="font-mono text-sm text-slate-500">{l.id}</TableCell>
                <TableCell className="font-medium text-slate-800">{l.name}</TableCell>
                <TableCell>{l.area} - {l.governorate}</TableCell>
                <TableCell>{l.type}</TableCell>
                <TableCell>{l.donor !== "none" ? l.donor : "-"}</TableCell>
                <TableCell>
                  <Badge variant={l.active ? "default" : "secondary"} className={l.active ? "bg-emerald-100 text-emerald-800" : ""}>
                    {l.active ? "عامل" : "مغلق"}
                  </Badge>
                </TableCell>
                {canEdit && (
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => setEditingLocation(l)}>
                      <Edit className="h-4 w-4 text-slate-400 hover:text-blue-600" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {(isFormOpen || editingLocation) && (
        <LocationForm 
          location={editingLocation || undefined}
          onClose={() => { setIsFormOpen(false); setEditingLocation(null); }}
        />
      )}
    </div>
  );
}