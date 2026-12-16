import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Clock,
  ImagePlus,
  Radio,
  Trash2,
  X,
} from 'lucide-react';
import { compressImageToDataUrl } from '../lib/imageUtils';
import {
  type EdificioSector,
  ESTRUCTURA_EDIFICIOS,
  type IncidentDraft,
  type PendingImage,
  type PortableDeviceRecord,
  TIPOS_ALARMA,
  type TipoAlarma,
  VALIDATION_LIMITS,
} from '../types/incidents';

interface IncidentFormModalProps {
  open: boolean;
  devices: PortableDeviceRecord[];
  initialEdificio?: EdificioSector | '';
  initialNivel?: string;
  onClose: () => void;
  onSubmit: (draft: IncidentDraft, images: PendingImage[]) => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

function getCurrentLocalDateTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export const IncidentFormModal: React.FC<IncidentFormModalProps> = ({
  open,
  devices,
  initialEdificio = '',
  initialNivel = '',
  onClose,
  onSubmit,
  onNotify,
}) => {
  const [draft, setDraft] = useState<IncidentDraft>({
    fechaHora: getCurrentLocalDateTime(),
    tipo: 'Fuego / Humo',
    edificio: initialEdificio,
    nivel: initialNivel,
    ubicacionEspecifica: '',
    dispositivoId: '',
    lecturaSensor: '',
    causaDetectada: false,
    causaDetalle: '',
    problemaSistema: false,
    problemaSistemaDetalle: '',
    comunicadoCorrecto: false,
    comunicadoDetalle: '',
    incumplimientoProcedimiento: false,
    incumplimientoDetalle: '',
    observaciones: '',
  });
  const [images, setImages] = useState<PendingImage[]>([]);
  const [processingImages, setProcessingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDraft({
        fechaHora: getCurrentLocalDateTime(),
        tipo: 'Fuego / Humo',
        edificio: initialEdificio,
        nivel: initialNivel,
        ubicacionEspecifica: '',
        dispositivoId: devices[0]?.deviceCode || '',
        lecturaSensor: '',
        causaDetectada: false,
        causaDetalle: '',
        problemaSistema: false,
        problemaSistemaDetalle: '',
        comunicadoCorrecto: false,
        comunicadoDetalle: '',
        incumplimientoProcedimiento: false,
        incumplimientoDetalle: '',
        observaciones: '',
      });
      setImages([]);
      setSubmitting(false);
    }
  }, [open, initialEdificio, initialNivel, devices]);

  if (!open) return null;

  const nivelesDisponibles = draft.edificio ? ESTRUCTURA_EDIFICIOS[draft.edificio] || [] : [];

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = VALIDATION_LIMITS.maxImagesPerIncident - images.length;
    if (remainingSlots <= 0) {
      onNotify(`Máximo ${VALIDATION_LIMITS.maxImagesPerIncident} imágenes por incidente.`, 'warning');
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setProcessingImages(true);
    try {
      const processed: PendingImage[] = [];
      for (const file of toProcess) {
        const dataUrl = await compressImageToDataUrl(file);
        processed.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name || 'evidencia.jpg',
          dataUrl,
          nota: '',
        });
      }
      setImages((prev) => [...prev, ...processed]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo adjuntar la imagen.', 'error');
    } finally {
      setProcessingImages(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.edificio || !draft.nivel || !draft.observaciones.trim()) {
      onNotify('Completa la ubicación y las observaciones antes de guardar.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(draft, images);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
              Registro de Activación de Alarma
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Cerrar formulario"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form id="incidentForm" onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Fecha / Hora y Tipo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Fecha y Hora del Incidente *
                </label>
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, fechaHora: getCurrentLocalDateTime() }))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline py-1"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Establecer Ahora</span>
                </button>
              </div>
              <input
                type="datetime-local"
                required
                value={draft.fechaHora}
                onChange={(e) => setDraft((d) => ({ ...d, fechaHora: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 pt-1">
                Tipo de Alarma / Severidad *
              </label>
              <select
                required
                value={draft.tipo}
                onChange={(e) => setDraft((d) => ({ ...d, tipo: e.target.value as TipoAlarma }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {TIPOS_ALARMA.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Localización en Centro Cívico */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Localización en Centro Cívico
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Edificio / Sector *
                </label>
                <select
                  required
                  value={draft.edificio}
                  onChange={(e) => {
                    const nextEdificio = e.target.value as EdificioSector | '';
                    setDraft((d) => ({
                      ...d,
                      edificio: nextEdificio,
                      nivel: '',
                    }));
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="">Seleccionar sector</option>
                  <option value="Torre 1">Torre 1 (23 niveles + PB)</option>
                  <option value="Torre 2">Torre 2 (24 niveles + PB)</option>
                  <option value="Cuerpo bajo A">Cuerpo bajo A (5 niveles + PB)</option>
                  <option value="Cuerpo bajo B">Cuerpo bajo B (7 niveles + PB)</option>
                  <option value="Cuerpo bajo C">Cuerpo bajo C (7 niveles + PB)</option>
                  <option value="Complejo de Sótanos">Complejo de Sótanos (5 sótanos)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nivel / Piso *
                </label>
                <select
                  required
                  disabled={!draft.edificio}
                  value={draft.nivel}
                  onChange={(e) => setDraft((d) => ({ ...d, nivel: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
                >
                  <option value="">
                    {draft.edificio ? 'Seleccionar nivel' : 'Seleccione primero un edificio'}
                  </option>
                  {nivelesDisponibles.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Ubicación específica (Opcional)
              </label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.ubicacionEspecificaMax}
                value={draft.ubicacionEspecifica}
                onChange={(e) => setDraft((d) => ({ ...d, ubicacionEspecifica: e.target.value }))}
                placeholder="Ej. Pasillo norte, cuarto de tableros, cocineta..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          {/* Dispositivo Portátil de Detección */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Radio className="w-3.5 h-3.5" />
              <span>Dispositivo Portátil de Detección (Opcional)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Equipo Detector
                </label>
                {devices.length > 0 ? (
                  <select
                    value={draft.dispositivoId}
                    onChange={(e) => setDraft((d) => ({ ...d, dispositivoId: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="">Sin equipo asignado</option>
                    {devices.map((dev) => (
                      <option key={dev.id} value={dev.deviceCode}>
                        {dev.deviceCode} · {dev.nombre}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.dispositivoIdMax}
                    value={draft.dispositivoId}
                    onChange={(e) => setDraft((d) => ({ ...d, dispositivoId: e.target.value }))}
                    placeholder="Ej. DET-PORT-01"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Lectura del Sensor / Medición
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.lecturaSensorMax}
                  value={draft.lecturaSensor}
                  onChange={(e) => setDraft((d) => ({ ...d, lecturaSensor: e.target.value }))}
                  placeholder="Ej. CO 14 ppm · Humo 8% · Temp 49°C"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Casillas de Control y Protocolo */}
          <div className="space-y-3">
            {/* Causa Detectada */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <label className="flex items-center gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={draft.causaDetectada}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      causaDetectada: e.target.checked,
                      causaDetalle: e.target.checked ? d.causaDetalle : '',
                    }))
                  }
                  className="w-5 h-5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  ¿Se detectó la causa de la activación?
                </span>
              </label>

              {draft.causaDetectada && (
                <div className="pl-0 sm:pl-8">
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.causaDetalleMax}
                    value={draft.causaDetalle}
                    onChange={(e) => setDraft((d) => ({ ...d, causaDetalle: e.target.value }))}
                    placeholder="Detalle la causa identificada (sensor averiado, conato, vapor, etc.)"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}
            </div>

            {/* Problema en el sistema */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <label className="flex items-center gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={draft.problemaSistema}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      problemaSistema: e.target.checked,
                      problemaSistemaDetalle: e.target.checked ? d.problemaSistemaDetalle : '',
                    }))
                  }
                  className="w-5 h-5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  ¿Se detectó algún problema en el sistema?
                </span>
              </label>

              {draft.problemaSistema && (
                <div className="pl-0 sm:pl-8">
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.causaDetalleMax}
                    value={draft.problemaSistemaDetalle}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, problemaSistemaDetalle: e.target.value }))
                    }
                    placeholder="Detalle la falla técnica o problema en el panel/lazo..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}
            </div>

            {/* Comunicado realizado */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={draft.comunicadoCorrecto}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, comunicadoCorrecto: e.target.checked }))
                  }
                  className="w-5 h-5 mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white block">
                    ¿Se realizó el comunicado de manera correcta?
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Notificación inmediata a personal de seguridad, brigada o bomberos.
                  </span>
                </div>
              </label>
              <div className="pl-0 sm:pl-8">
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.causaDetalleMax}
                  value={draft.comunicadoDetalle}
                  onChange={(e) => setDraft((d) => ({ ...d, comunicadoDetalle: e.target.value }))}
                  placeholder="Detalle del comunicado (opcional: hora, medio o persona notificada)..."
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>

            {/* Incumplimiento de procedimiento */}
            <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25 space-y-2.5">
              <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={draft.incumplimientoProcedimiento}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDraft((d) => ({ ...d, incumplimientoProcedimiento: checked }));
                    if (checked) {
                      onNotify('Advertencia: Ha marcado incumplimiento de protocolo.', 'warning');
                    }
                  }}
                  className="w-5 h-5 mt-0.5 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
                />
                <div>
                  <span className="text-sm font-bold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>¿NO se cumplió el procedimiento adecuadamente?</span>
                  </span>
                  <span className="block text-xs text-rose-700/80 dark:text-rose-300/80 mt-0.5">
                    Marque esta casilla si hubo retrasos, omisiones o faltas al protocolo establecido.
                  </span>
                </div>
              </label>
              {draft.incumplimientoProcedimiento && (
                <div className="pl-0 sm:pl-8">
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.causaDetalleMax}
                    value={draft.incumplimientoDetalle}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, incumplimientoDetalle: e.target.value }))
                    }
                    placeholder="Detalle del incumplimiento observado..."
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Evidencias Fotográficas */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Imágenes o Evidencias ({images.length}/{VALIDATION_LIMITS.maxImagesPerIncident})
              </label>
              {processingImages && (
                <span className="text-xs text-slate-500">Optimizando imagen...</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={processingImages || images.length >= VALIDATION_LIMITS.maxImagesPerIncident}
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 hover:bg-slate-100 dark:hover:bg-slate-800/60 flex items-center justify-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
              >
                <Camera className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Tomar Foto con Cámara</span>
              </button>

              <button
                type="button"
                disabled={processingImages || images.length >= VALIDATION_LIMITS.maxImagesPerIncident}
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 hover:bg-slate-100 dark:hover:bg-slate-800/60 flex items-center justify-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
              >
                <ImagePlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Adjuntar desde Galería</span>
              </button>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void handleFilesSelected(e)}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void handleFilesSelected(e)}
            />

            {images.length > 0 && (
              <div className="space-y-3 pt-1">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="flex flex-col sm:flex-row gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50"
                  >
                    <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                      <img
                        src={img.dataUrl}
                        alt={img.fileName}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((item) => item.id !== img.id))}
                        className="absolute top-1 right-1 w-7 h-7 rounded-lg bg-slate-950/80 text-white flex items-center justify-center hover:bg-rose-600 transition-colors"
                        aria-label="Quitar imagen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                          Foto {idx + 1} · {img.fileName}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {img.nota.length}/{VALIDATION_LIMITS.photoNotaMax}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={VALIDATION_LIMITS.photoNotaMax}
                        value={img.nota}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((item) =>
                              item.id === img.id ? { ...item, nota: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Nota u observación de esta fotografía (ej. sensor quemado, puerta abierta, lectura en pantalla)..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Observaciones */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Observaciones Detalladas *
            </label>
            <textarea
              required
              rows={3}
              maxLength={VALIDATION_LIMITS.observacionesMax}
              value={draft.observaciones}
              onChange={(e) => setDraft((d) => ({ ...d, observaciones: e.target.value }))}
              placeholder="Escriba los detalles operativos, respuesta del equipo, lecturas y condición final..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </form>

        {/* Footer Sticky Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="incidentForm"
            disabled={submitting || processingImages}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? 'Guardando...' : 'Guardar Reporte'}
          </button>
        </div>
      </div>
    </div>
  );
};
