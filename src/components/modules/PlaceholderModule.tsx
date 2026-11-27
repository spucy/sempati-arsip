import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";

interface PlaceholderModuleProps {
  title: string;
  stageLabel: string;
  description: string;
  plannedFeatures: string[];
}

export function PlaceholderModule({
  title,
  stageLabel,
  description,
  plannedFeatures,
}: PlaceholderModuleProps) {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-semibold mb-4">
          <Layers className="w-3.5 h-3.5" />
          <span>{stageLabel}</span>
        </div>
        <h1 className="text-2xl font-bold text-[#0F2952]">{title}</h1>
        <p className="text-sm text-slate-600 mt-2">{description}</p>

        <div className="mt-6 rounded-xl bg-slate-50 border border-slate-200 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Cakupan Modul yang Disiapkan pada Tahap Berikutnya
          </h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside">
            {plannedFeatures.map((feat) => (
              <li key={feat}>{feat}</li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2952] text-white text-sm font-semibold hover:bg-[#173B75] transition"
          >
            <span>Kembali ke Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
