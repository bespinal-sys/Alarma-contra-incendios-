import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FlaskConical,
  Image as ImageIcon,
  Paperclip,
  Radio,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { type IncidentRecord } from '../types/incidents';

interface IncidentsViewProps {
  incidents: IncidentRecord[];
  loading: boolean;
  onViewDetail: (incident: IncidentRecord) => void;
  onRequestDelete: (incident: IncidentRecord) => void;
  onExportCsv: () => void;
  onSeedDemo: () => Promise<void>;
  onOpenRegister: () => void;
}

function getTipoTextClass(tipo: string): string {
  if (tipo.includes('Fuego')) return 'text-rose-700 dark:text-rose-400';
  if (tipo.includes('Intrusión')) return 'text-amber-700 dark:text-amber-400';
  if (tipo.includes('Técnica')) return 'text-sky-700 dark:text-sky-400';
  if (tipo.includes('Médica')) return 'text-purple-700 dark:text-purple-400';
  return 'text-slate-600 dark:text-slate-300';
}

function formatDateTime(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return `${d.toLocaleDateString('es-ES')} ${d.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export const IncidentsView: React.FC<IncidentsViewProps> = ({
  incidents,
  loading,
  onViewDetail,
  onRequestDelete,
  onExportCsv,
  onSeedDemo,
  onOpenRegister,
}) => {
  const [search, setSearch] = useState('');
  const [filterEdificio, setFilterEdificio] = useState('todos');
  const [filterProcedimiento, setFilterProcedimiento] = useState('todos');
  const [seeding, setSeeding] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((item) => {
      const matchSearch =
        !q ||
        item.observaciones.toLowerCase().includes(q) ||
        (item.causaDetalle && item.causaDetalle.toLowerCase().includes(q)) ||
        (item.dispositivoId && item.dispositivoId.toLowerCase().includes(q)) ||
        item.tipo.toLowerCase().includes(q) ||
        item.incidentCode.toLowerCase().includes(q) ||
        item.nivel.toLowerCase().includes(q);

      const matchEdificio =
        filterEdificio === 'todos' || item.edificio === filterEdificio;

      let matchProc = true;
      if (filterProcedimiento === 'incumplido') {
        matchProc = item.incumplimientoProcedimiento === true;
      } else if (filterProcedimiento === 'cumplido') {
        matchProc = item.incumplimientoProcedimiento === false;
      }

      return matchSearch && matchEdificio && matchProc;
    });
  }, [incidents, search, filterEdificio, filterProcedimiento]);

  async function handleSeed() {
    if (seeding) return;
    setSeeding(true);
    try {
      await onSeedDemo();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Barra de Filtros y Acciones */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
        <div className="flex flex-col lg:flex-row gap-3 justify-between lg:items-center">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, causa, equipo..."
                className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <select
              value={filterEdificio}
              onChange={(e) => setFilterEdificio(e.target.value)}
              aria-label="Filtrar por edificio"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <option value="todos">Todos los Edificios</option>
              <option value="Torre 1">Torre 1 (23 Niveles + PB)</option>
              <option value="Torre 2">Torre 2 (24 Niveles + PB)</option>
              <option value="Cuerpo bajo A">Cuerpo bajo A (5 Niveles + PB)</option>
              <option value="Cuerpo bajo B">Cuerpo bajo B (7 Niveles + PB)</option>
              <option value="Cuerpo bajo C">Cuerpo bajo C (7 Niveles + PB)</option>
              <option value="Complejo de Sótanos">Complejo de Sótanos</option>
            </select>

            <select
              value={filterProcedimiento}
              onChange={(e) => setFilterProcedimiento(e.target.value)}
              aria-label="Filtrar por cumplimiento de procedimiento"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <option value="todos">Todos los Procedimientos</option>
              <option value="incumplido">Con Incumplimiento</option>
              <option value="cumplido">Procedimiento Conforme</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportCsv}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50"
            >
              <FlaskConical className="w-4 h-4 text-slate-500" />
              <span>{seeding ? 'Cargando...' : 'Cargar Datos Demo'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Loading State */}
      {loading && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && filtered.length === 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No se han registrado incidentes con estos filtros
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Registra una activación desde tu dispositivo portátil o carga datos de demostración para explorar el tablero.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenRegister}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors"
            >
              Registrar Alarma
            </button>
          </div>
        </div>
      )}

      {/* Vista Móvil / Portátil (Tarjetas Táctiles) */}
      {!loading && filtered.length > 0 && (
        <div className="md:hidden space-y-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              onClick={() => onViewDetail(item)}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 space-y-3 active:scale-[0.99] transition-transform cursor-pointer ${
                item.incumplimientoProcedimiento
                  ? 'border-rose-300 dark:border-rose-900'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-sm font-bold ${getTipoTextClass(item.tipo)}`}>
                    {item.tipo}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                    {item.edificio} · {item.nivel}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  {item.incidentCode}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>{formatDateTime(item.fechaHora)}</span>
                {item.dispositivoId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Radio className="w-3 h-3" />
                      {item.dispositivoId}
                    </span>
                  </>
                )}
                {item.imageCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                      <Paperclip className="w-3 h-3" />
                      {item.imageCount}
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                {item.observaciones}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                {item.incumplimientoProcedimiento ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Incumplimiento de protocolo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Procedimiento conforme
                  </span>
                )}

                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onViewDetail(item)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label={`Ver ficha ${item.incidentCode}`}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(item)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label={`Eliminar ${item.incidentCode}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Vista Escritorio (Tabla de Alta Densidad) */}
      {!loading && filtered.length > 0 && (
        <section className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Fecha y Código</th>
                  <th className="py-3.5 px-4">Ubicación</th>
                  <th className="py-3.5 px-4">Tipo y Equipo</th>
                  <th className="py-3.5 px-4">Causa Detectada</th>
                  <th className="py-3.5 px-4">Comunicado</th>
                  <th className="py-3.5 px-4">Procedimiento</th>
                  <th className="py-3.5 px-4 text-center">Fotos</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      item.incumplimientoProcedimiento
                        ? 'bg-rose-50/40 dark:bg-rose-950/15'
                        : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {formatDateTime(item.fechaHora)}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.incidentCode}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item.edificio}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.nivel}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className={`text-xs font-bold ${getTipoTextClass(item.tipo)}`}>
                        {item.tipo}
                      </div>
                      {item.dispositivoId && (
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.dispositivoId}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs max-w-[200px]">
                      {item.causaDetectada ? (
                        <div>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Detectada
                          </span>
                          {item.causaDetalle && (
                            <p
                              className="text-slate-500 dark:text-slate-400 truncate mt-0.5"
                              title={item.causaDetalle}
                            >
                              {item.causaDetalle}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">No detectada</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      {item.comunicadoCorrecto ? (
                        <span className="font-medium text-sky-700 dark:text-sky-400">
                          Notificado
                        </span>
                      ) : (
                        <span className="text-slate-400">No emitido</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      {item.incumplimientoProcedimiento ? (
                        <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Incumplimiento
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Conforme
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {item.imageCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onViewDetail(item)}
                          className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-medium text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{item.imageCount}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewDetail(item)}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Ver Ficha Técnica"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item)}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
