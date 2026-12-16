import React from 'react';
import {
  AlertTriangle,
  Headset,
  RadioTower,
  SearchCheck,
} from 'lucide-react';
import { type IncidentRecord } from '../types/incidents';

interface StatsStripProps {
  incidents: IncidentRecord[];
}

export const StatsStrip: React.FC<StatsStripProps> = ({ incidents }) => {
  const total = incidents.length;
  const detectadas = incidents.filter((i) => i.causaDetectada).length;
  const comunicadas = incidents.filter((i) => i.comunicadoCorrecto).length;
  const incumplimientos = incidents.filter((i) => i.incumplimientoProcedimiento).length;

  const cards = [
    {
      label: 'Total Alarmas',
      value: total,
      icon: RadioTower,
      valueClass: 'text-slate-900 dark:text-white',
      iconClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
    },
    {
      label: 'Causa Detectada',
      value: detectadas,
      icon: SearchCheck,
      valueClass: 'text-emerald-700 dark:text-emerald-400',
      iconClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
    },
    {
      label: 'Comunicado Correcto',
      value: comunicadas,
      icon: Headset,
      valueClass: 'text-sky-700 dark:text-sky-400',
      iconClass: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400',
    },
    {
      label: 'Incumplimiento Protocolo',
      value: incumplimientos,
      icon: AlertTriangle,
      valueClass: 'text-rose-700 dark:text-rose-400',
      iconClass: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400',
    },
  ];

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Indicadores de incidentes">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
              <p className={`font-display font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-1 ${card.valueClass}`}>
                {card.value}
              </p>
            </div>
            <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${card.iconClass}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </section>
  );
};
