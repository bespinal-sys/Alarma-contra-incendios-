import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  Pencil,
  Printer,
  Radio,
  ShieldCheck,
  X,
} from 'lucide-react';
import { exportSingleIncidentExcel } from '../lib/excelExport';
import { fetchIncidentPhotos, updateIncidentPhotoNote } from '../services/localStoreService';
import {
  type EstadoIncidente,
  type IncidentPhotoRecord,
  type IncidentRecord,
  VALIDATION_LIMITS,
} from '../types/incidents';
import { loadReportConfig } from '../types/reportConfig';
import { FormalAlarmReport } from './FormalAlarmReport';

interface IncidentDetailModalProps {
  incident: IncidentRecord | null;
  isAdmin: boolean;
  onClose: () => void;
  onUpdateStatus: (incidentId: string, estado: EstadoIncidente) => Promise<void>;
  onNotify?: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

const ESTADO_LABELS: Record<EstadoIncidente, string> = {
  abierto: 'Abierto',
  en_revision: 'En Revisión',
  cerrado: 'Cerrado',
};

export const IncidentDetailModal: React.FC<IncidentDetailModalProps> = ({
  incident,
  isAdmin,
  onClose,
  onUpdateStatus,
  onNotify,
}) => {
  const [photos, setPhotos] = useState<IncidentPhotoRecord[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<IncidentPhotoRecord | null>(null);
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [viewMode, setViewMode] = useState<'ficha' | 'reporte'>('ficha');
  const [exportingExcel, setExportingExcel] = useState(false);

  useEffect(() => {
    let active = true;
    setEditingPhotoId(null);
    setEditingNoteText('');
    setViewMode('ficha');

    if (!incident || incident.imageCount === 0) {
      setPhotos([]);
      return;
    }
    setLoadingPhotos(true);
    fetchIncidentPhotos(incident.id)
      .then((list) => {
        if (active) setPhotos(list);
      })
      .finally(() => {
        if (active) setLoadingPhotos(false);
      });
    return () => {
      active = false;
    };
  }, [incident]);

  if (!incident) return null;

  const parsedDate = new Date(incident.fechaHora);
  const fechaStr = Number.isNaN(parsedDate.getTime())
    ? incident.fechaHora
    : `${parsedDate.toLocaleDateString('es-ES')} · ${parsedDate.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      })}`;

  const lockedForUser = incident.estado === 'cerrado' && !isAdmin;

  async function handleStatusChange(nextEstado: EstadoIncidente) {
    if (!incident || updatingStatus || nextEstado === incident.estado) return;
    setUpdatingStatus(true);
    try {
      await onUpdateStatus(incident.id, nextEstado);
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSavePhotoNote(photoId: string) {
    if (!incident || savingNote) return;
    setSavingNote(true);
    try {
      const cleanNota = editingNoteText.trim().slice(0, VALIDATION_LIMITS.photoNotaMax);
      await updateIncidentPhotoNote(incident.id, photoId, cleanNota);
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, nota: cleanNota } : p)),
      );
      setEditingPhotoId(null);
      setEditingNoteText('');
      onNotify?.('Nota de fotografía actualizada.');
    } catch {
      onNotify?.('No se pudo guardar la nota de la fotografía.', 'error');
    } finally {
      setSavingNote(false);
    }
  }

  async function handleExportExcel() {
    if (!incident || exportingExcel) return;
    setExportingExcel(true);
    try {
      const config = loadReportConfig();
      await exportSingleIncidentExcel(incident, photos, config);
      onNotify?.(`Reporte Excel de ${incident.incidentCode} descargado.`);
    } catch {
      onNotify?.('No se pudo generar el archivo Excel.', 'error');
    } finally {
      setExportingExcel(false);
    }
  }

  function handlePrintReport() {
    if (viewMode !== 'reporte') {
      setViewMode('reporte');
      window.setTimeout(() => window.print(), 120);
      return;
    }
    window.print();
  }

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 print-overlay-root">
        <div
          id="printModalArea"
          className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl w-full ${
            viewMode === 'reporte' ? 'sm:max-w-4xl' : 'sm:max-w-2xl'
          } max-h-[92vh] flex flex-col overflow-hidden transition-all`}
        >
          {/* Header */}
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print shrink-0">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {viewMode === 'reporte'
                  ? 'Vista Previa · Formato Reporte Formal'
                  : 'Ficha Técnica del Incidente'}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode('ficha')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    viewMode === 'ficha'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Ficha Técnica
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('reporte')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    viewMode === 'reporte'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Formato Reporte</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Cerrar ficha"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {viewMode === 'reporte' ? (
              loadingPhotos ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Cargando fotografías del reporte...
                </div>
              ) : (
                <FormalAlarmReport
                  incident={incident}
                  photos={photos}
                  config={loadReportConfig()}
                />
              )
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      Reporte {incident.incidentCode}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                      {fechaStr} · Operador: {incident.ownerName}
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {incident.tipo} · {ESTADO_LABELS[incident.estado]}
                  </div>
                </div>

                {/* Ubicación y Dispositivo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-sm">
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      Sector / Edificio
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {incident.edificio}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      Piso o Nivel
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {incident.nivel}
                    </span>
                  </div>
                  {incident.ubicacionEspecifica && (
                    <div className="sm:col-span-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">
                        Ubicación Específica
                      </span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {incident.ubicacionEspecifica}
                      </span>
                    </div>
                  )}
                  {(incident.dispositivoId || incident.lecturaSensor) && (
                    <>
                      <div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Radio className="w-3.5 h-3.5" />
                          Dispositivo Portátil
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                          {incident.dispositivoId || 'No especificado'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 block">
                          Lectura Registrada
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                          {incident.lecturaSensor || 'Sin lectura'}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Checklist Operativo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                      Causa Detectada
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {incident.causaDetectada
                        ? incident.causaDetalle || 'Sí (sin detalle adicional)'
                        : 'No identificada'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                      Problema en el Sistema
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {incident.problemaSistema
                        ? incident.problemaSistemaDetalle || 'Sí (problema detectado)'
                        : incident.problemaSistemaDetalle || 'No detectado'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                      Comunicado
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {incident.comunicadoCorrecto
                        ? incident.comunicadoDetalle || 'Realizado correctamente'
                        : incident.comunicadoDetalle || 'No emitido o fuera de tiempo'}
                    </span>
                  </div>

                  <div
                    className={`p-3.5 rounded-xl border ${
                      incident.incumplimientoProcedimiento
                        ? 'border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    <span className="font-semibold block mb-1">Procedimiento</span>
                    <span className="font-semibold inline-flex items-center gap-1">
                      {incident.incumplimientoProcedimiento ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {incident.incumplimientoDetalle || 'Incumplimiento registrado'}
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Conforme a protocolo</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Observaciones */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Observaciones del Incidente
                  </h4>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {incident.observaciones}
                  </div>
                </div>

                {/* Control de Estado Operativo */}
                <div className="no-print p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    {lockedForUser && <Lock className="w-4 h-4 text-slate-400" />}
                    <span>
                      {lockedForUser
                        ? 'Incidente cerrado. Solo un administrador puede reabrirlo.'
                        : 'Estado operativo del reporte:'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    {(['abierto', 'en_revision', 'cerrado'] as EstadoIncidente[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={lockedForUser || updatingStatus}
                        onClick={() => void handleStatusChange(st)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                          incident.estado === st
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        } disabled:opacity-50`}
                      >
                        {ESTADO_LABELS[st]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Evidencias Fotográficas */}
                {incident.imageCount > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      Evidencias Fotográficas ({incident.imageCount})
                    </h4>
                    {loadingPhotos ? (
                      <div className="flex gap-2">
                        {Array.from({ length: incident.imageCount }).map((_, idx) => (
                          <div
                            key={idx}
                            className="w-24 h-24 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {photos.map((photo, idx) => {
                          const isEditing = editingPhotoId === photo.id;
                          return (
                            <div
                              key={photo.id}
                              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex flex-col gap-2.5"
                            >
                              <div className="flex items-start gap-3">
                                <button
                                  type="button"
                                  onClick={() => setLightboxPhoto(photo)}
                                  className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:opacity-90 transition-opacity shrink-0"
                                >
                                  <img
                                    src={photo.dataUrl}
                                    alt={photo.fileName}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                      Foto {idx + 1} · {photo.fileName}
                                    </span>
                                    {!lockedForUser && !isEditing && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingPhotoId(photo.id);
                                          setEditingNoteText(photo.nota || '');
                                        }}
                                        className="no-print min-h-[32px] px-2 py-1 rounded-lg text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>{photo.nota ? 'Editar' : 'Nota'}</span>
                                      </button>
                                    )}
                                  </div>

                                  {!isEditing && (
                                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-wrap leading-relaxed">
                                      {photo.nota ? photo.nota : 'Sin nota registrada.'}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {isEditing && (
                                <div className="no-print space-y-2">
                                  <textarea
                                    rows={2}
                                    maxLength={VALIDATION_LIMITS.photoNotaMax}
                                    value={editingNoteText}
                                    onChange={(e) => setEditingNoteText(e.target.value)}
                                    placeholder="Escribe la observación de esta foto..."
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPhotoId(null);
                                        setEditingNoteText('');
                                      }}
                                      className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingNote}
                                      onClick={() => void handleSavePhotoNote(photo.id)}
                                      className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                                    >
                                      {savingNote ? 'Guardando...' : 'Guardar nota'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-end gap-2.5 no-print shrink-0">
            <button
              type="button"
              disabled={exportingExcel || loadingPhotos}
              onClick={() => void handleExportExcel()}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-emerald-600/30 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{exportingExcel ? 'Generando...' : 'Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintReport}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4 gap-3"
          onClick={() => setLightboxPhoto(null)}
        >
          <img
            src={lightboxPhoto.dataUrl}
            alt={lightboxPhoto.fileName}
            className="max-w-full max-h-[82vh] rounded-xl object-contain"
          />
          {lightboxPhoto.nota && (
            <p className="max-w-xl text-center text-sm text-white bg-slate-900/80 px-4 py-2 rounded-xl border border-slate-700">
              {lightboxPhoto.nota}
            </p>
          )}
        </div>
      )}
    </>
  );
};
