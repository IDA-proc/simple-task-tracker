import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Location } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface LocationFormProps {
  location?: Location;
  onClose: () => void;
}

export function LocationForm({ location, onClose }: LocationFormProps) {
  const { state, addLocation, updateLocation, addChangelog } = useStore();
  const { user } = useAuth();
  
  const [formData, setFormData] = useState<Partial<Location>>(
    location || {
      name: "", area: "", type: "", governorate: "", donor: "none", active: true
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location) {
      updateLocation(location.id, formData);
      addChangelog({
        who: user?.name || "Unknown",
        role: user?.role || "",
        color: "bg-blue-600",
        msg: `تم تعديل بيانات الموقع ${formData.name}`,
        time: "الآن"
      });
    } else {
      const id = `L${String(state.locations.length + 1).padStart(3, '0')}`;
      addLocation({ ...formData, id } as Location);
      addChangelog({
        who: user?.name || "Unknown",
        role: user?.role || "",
        color: "bg-blue-600",
        msg: `تم إضافة موقع جديد ${formData.name}`,
        time: "الآن"
      });
    }
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>{location ? 'تعديل موقع' : 'إضافة موقع جديد'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>الاسم</Label>
            <Input required value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>المنطقة</Label>
              <Input required value={formData.area || ''} onChange={e => setFormData({...formData, area: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>المحافظة</Label>
              <Input required value={formData.governorate || ''} onChange={e => setFormData({...formData, governorate: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>النوع</Label>
              <Input required value={formData.type || ''} onChange={e => setFormData({...formData, type: e.target.value})} placeholder="مثال: Primary Health Care" />
            </div>
            <div className="space-y-2">
              <Label>المانح المرتبط</Label>
              <Input value={formData.donor || ''} onChange={e => setFormData({...formData, donor: e.target.value})} />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit">{location ? 'حفظ التعديلات' : 'إضافة الموقع'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}