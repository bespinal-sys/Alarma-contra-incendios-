import React, { useState } from 'react';
import {
  Battery,
  Plus,
  Radio,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  type DeviceDraft,
  type EstadoEquipo,
  type PortableDeviceRecord,
  SECTORES_EQUIPO,
  type SectorEquipo,
  TIPOS_SENSOR,
  type TipoSensorPortatil,
  VALIDATION_LIMITS,
} from '../types/incidents';

interface DevicesViewProps {
  devices: PortableDeviceRecord[];
  onCreateDevice: (draft: DeviceDraft) => Promise<void>;
  onUpdateDeviceState: (deviceId: string, estado: EstadoEquipo) => Promise<void>;
  onDeleteDevice: (deviceId: string) => Promise<void>;
}

const ESTADO_EQUIPO_LABEL: Record<EstadoEquipo, string> = {
  operativo: 'Operativo',
  mantenimiento: 'En Mantenimiento',
  alerta_calibracion: 'Requiere Calibración',
};

export const DevicesView: React.FC<DevicesViewProps> = ({
  devices,
  onCreateDevice,
  onUpdateDeviceState,
  onDeleteDevice,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<DeviceDraft>({
    deviceCode: '',
    nombre: '',
    tipoSensor: 'Multigas / CO',
    sectorAsignado: 'Ronda General',
    estadoEquipo: 'operativo',
    bateriaPct: 100,
    ultimaCalibracion: new Date().toISOString().slice(0, 10),
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onCreateDevice(draft);
      setModalOpen(false);
      setDraft({
        deviceCode: '',
        nombre: '',
        tipoSensor: 'Multigas / CO',
        sectorAsignado: 'Ronda General',
        estadoEquipo: 'operativo',
        bateriaPct: 100,
        ultimaCalibracion: new Date().toISOString().slice(0, 10),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Dispositivos Portátiles de Detección
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Inventario operativo de detectores multigas, cámaras termográficas y sensores portátiles asignados a brigadas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          <span>Agregar Equipo</span>
        </button>
      </div>

      {devices.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <Radio className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Sin dispositivos portátiles registrados
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Registra tus detectores portátiles de humo, gas o temperatura para vincular sus lecturas al crear un incidente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices.map((dev) => (
            <article
              key={dev.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {dev.deviceCode}
                    </span>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-0.5">
                      {dev.nombre}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteDevice(dev.id)}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label={`Eliminar ${dev.deviceCode}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-x-1.5">
                  <span>{dev.tipoSensor}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dev.sectorAsignado}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Battery className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Batería {dev.bateriaPct}%
                  </span>
                  {dev.ultimaCalibracion && (
                    <span className="text-slate-500 dark:text-slate-400">
                      Cal: {dev.ultimaCalibracion}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Wrench className="w-3.5 h-3.5 text-slate-400" />
                    {ESTADO_EQUIPO_LABEL[dev.estadoEquipo]}
                  </span>
                  <select
                    value={dev.estadoEquipo}
                    onChange={(e) =>
                      void onUpdateDeviceState(dev.id, e.target.value as EstadoEquipo)
                    }
                    aria-label={`Estado de ${dev.deviceCode}`}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="operativo">Operativo</option>
                    <option value="mantenimiento">Mantenimiento</option>
                    <option value="alerta_calibracion">Calibración</option>
                  </select>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Agregar Dispositivo Portátil */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Registrar Dispositivo Portátil
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Código del Equipo *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.deviceCodeMax}
                    value={draft.deviceCode}
                    onChange={(e) => setDraft((d) => ({ ...d, deviceCode: e.target.value }))}
                    placeholder="DET-PORT-04"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Batería (%) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100}
                    value={draft.bateriaPct}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, bateriaPct: Number(e.target.value) || 0 }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Modelo / Descripción *
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.deviceNameMax}
                  value={draft.nombre}
                  onChange={(e) => setDraft((d) => ({ ...d, nombre: e.target.value }))}
                  placeholder="Ej. Detector Multigas MSA Altair 4XR"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de Sensor *
                  </label>
                  <select
                    value={draft.tipoSensor}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, tipoSensor: e.target.value as TipoSensorPortatil }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {TIPOS_SENSOR.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Sector Asignado *
                  </label>
                  <select
                    value={draft.sectorAsignado}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, sectorAsignado: e.target.value as SectorEquipo }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {SECTORES_EQUIPO.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Última Calibración
                </label>
                <input
                  type="date"
                  value={draft.ultimaCalibracion}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, ultimaCalibracion: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar Equipo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
