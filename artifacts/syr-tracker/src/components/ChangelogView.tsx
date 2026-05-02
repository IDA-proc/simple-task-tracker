import { useStore } from "@/data/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_ARABIC } from "@/data/initialData";

export function ChangelogView() {
  const { state } = useStore();
  const { changelog } = state;

  return (
    <Card className="max-w-3xl mx-auto shadow-sm">
      <CardHeader>
        <CardTitle>سجل التغييرات</CardTitle>
      </CardHeader>
      <CardContent>
        {changelog.length === 0 ? (
          <div className="text-center text-slate-500 py-12">لا يوجد نشاطات مسجلة بعد</div>
        ) : (
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-slate-200">
            {changelog.map((entry, idx) => (
              <div key={entry.id || idx} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white ${entry.color} text-white font-bold shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm relative z-10`}>
                  {entry.who.substring(0, 2).toUpperCase()}
                </div>
                
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded border border-slate-200 bg-white shadow-sm">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-slate-800">{entry.who}</span>
                    <span className="text-xs text-slate-500 font-mono">{entry.time}</span>
                  </div>
                  <div className="text-xs text-slate-500 mb-2">{ROLE_ARABIC[entry.role] || entry.role}</div>
                  <div className="text-sm text-slate-700">{entry.msg}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}