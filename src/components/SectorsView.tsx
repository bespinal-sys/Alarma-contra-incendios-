import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  Plus,
} from 'lucide-react';
import {
  EDIFICIOS_META,
  type EdificioSector,
  ESTRUCTURA_EDIFICIOS,
  type IncidentRecord,
} from '../types/incidents';

interface SectorsViewProps {
  incidents: IncidentRecord[];
  onQuickRegister: (edificio: EdificioSector, nivel: string) => void;
}

export const SectorsView: React.FC<SectorsViewProps> = ({
  incidents,
  onQuickRegister,
}) => {
  const [expandedSector, setExpandedSector] = useState<EdificioSector>('Torre 1');

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Mapa Operativo de Sectores del Centro Cívico
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Selecciona un edificio y toca un nivel para iniciar un reporte de alarma preconfigurado desde tu dispositivo portátil.
        </p>
      </div>

      <div className="space-y-3">
        {EDIFICIOS_META.map((sector) => {
          const isOpen = expandedSector === sector.id;
          const sectorIncidents = incidents.filter((i) => i.edificio === sector.id);
          const incumplimientos = sectorIncidents.filter(
            (i) => i.incumplimientoProcedimiento,
          ).length;
          const levels = ESTRUCTURA_EDIFICIOS[sector.id];

          return (
            <section
              key={sector.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <button
                type="button"
                onClick={() =>
                  setExpandedSector((prev) => (prev === sector.id ? sector.id : sector.id))
                }
                className="w-full min-h-[68px] px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                      {sector.id}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {sector.resumen} · {sectorIncidents.length} incidentes
                      {incumplimientos > 0 ? ` · ${incumplimientos} incumplimientos` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {incumplimientos > 0 && (
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  )}
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {levels.map((nivel) => {
                      const count = sectorIncidents.filter((i) => i.nivel === nivel).length;
                      const hasAlert = sectorIncidents.some(
                        (i) => i.nivel === nivel && i.incumplimientoProcedimiento,
                      );

                      return (
                        <button
                          key={nivel}
                          type="button"
                          onClick={() => onQuickRegister(sector.id, nivel)}
                          className={`min-h-[52px] px-3 py-2.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1 ${
                            hasAlert
                              ? 'border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25 hover:bg-rose-100/70'
                              : count > 0
                                ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 w-full">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {nivel}
                            </span>
                            <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {count === 0 ? 'Sin eventos' : `${count} ${count === 1 ? 'evento' : 'eventos'}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
