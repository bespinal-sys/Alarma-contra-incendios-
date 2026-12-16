import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  type IncidentPhotoRecord,
  type IncidentRecord,
} from '../types/incidents';
import { type ReportHeaderConfig } from '../types/reportConfig';

interface FormalAlarmReportProps {
  incident: IncidentRecord;
  photos: IncidentPhotoRecord[];
  config: ReportHeaderConfig;
  pageBreakAfter?: boolean;
}

function splitFechaHora(raw: string): { fecha: string; hora: string } {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    const [f, h] = raw.split('T');
    return { fecha: f || raw, hora: h || '' };
  }
  return {
    fecha: d.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }),
    hora: d.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export const FormalAlarmReport: React.FC<FormalAlarmReportProps> = ({
  incident,
  photos,
  config,
  pageBreakAfter = false,
}) => {
  const { fecha, hora } = splitFechaHora(incident.fechaHora);
  const hasAnyLogo = Boolean(
    config.logoIzquierdo || config.logoCentro || config.logoDerecho,
  );

  const photoSlots = Math.max(4, photos.length);
  const displaySlots = Array.from({ length: photoSlots }, (_, i) => photos[i] || null);

  return (
    <article
      className={`bg-white text-slate-900 p-6 sm:p-8 border border-slate-200 rounded-xl shadow-sm font-sans text-xs ${
        pageBreakAfter ? 'print-page-break' : ''
      }`}
    >
      {/* Encabezado de Logos Institucionales */}
      {hasAnyLogo && (
        <div className="grid grid-cols-3 items-center gap-4 pb-4">
          <div className="flex justify-start items-center min-h-[56px]">
            {config.logoIzquierdo && (
              <img
                src={config.logoIzquierdo}
                alt="Logo izquierdo"
                className="max-h-14 w-auto object-contain"
              />
            )}
          </div>
          <div className="flex justify-center items-center min-h-[56px]">
            {config.logoCentro && (
              <img
                src={config.logoCentro}
                alt="Logo central"
                className="max-h-14 w-auto object-contain"
              />
            )}
          </div>
          <div className="flex justify-end items-center min-h-[56px]">
            {config.logoDerecho && (
              <img
                src={config.logoDerecho}
                alt="Logo derecho"
                className="max-h-14 w-auto object-contain"
              />
            )}
          </div>
        </div>
      )}

      {/* Título Principal con línea roja */}
      <div className="text-center border-b-2 border-rose-600 pb-2">
        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 inline-flex items-center justify-center gap-2">
          <AlertTriangle className="w-5 h-5 text-slate-900 shrink-0" />
          <span>Registro de Activación de Alarma</span>
        </h2>
      </div>
      <div className="text-center text-xs text-slate-600 py-1.5 font-mono tabular-nums">
        No. de reporte: <span className="font-semibold text-slate-900">{incident.incidentCode}</span>
      </div>

      {/* Sección 1: Datos de la Supervisión de Operación */}
      <section className="mt-3">
        <div className="bg-slate-100 border-b-2 border-rose-600 px-2.5 py-1.5 font-bold uppercase tracking-wide text-[11px] text-slate-700">
          DATOS DE LA SUPERVISIÓN DE OPERACIÓN - GRUPO PROMOTOR ARIES
        </div>
        <div className="grid grid-cols-3 border-x border-b border-slate-300">
          <div className="border-r border-slate-300 p-2">
            <div className="font-semibold text-[11px] text-slate-700">Supervisor</div>
            <div className="mt-1 min-h-[18px] text-slate-900">
              {config.supervisionNombre || incident.ownerName || '—'}
            </div>
          </div>
          <div className="border-r border-slate-300 p-2">
            <div className="font-semibold text-[11px] text-slate-700">Correo</div>
            <div className="mt-1 min-h-[18px] text-slate-900 break-all">
              {config.supervisionCorreo || '—'}
            </div>
          </div>
          <div className="p-2">
            <div className="font-semibold text-[11px] text-slate-700">No. celular</div>
            <div className="mt-1 min-h-[18px] font-mono tabular-nums text-slate-900">
              {config.supervisionCelular || '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Sección 2: Datos del Inversionista Operador Privado - DOIH */}
      <section className="mt-3">
        <div className="bg-slate-100 border-b-2 border-rose-600 px-2.5 py-1.5 font-bold uppercase tracking-wide text-[11px] text-slate-700">
          DATOS DEL INVERSIONISTA OPERADOR PRIVADO - DOIH
        </div>
        <div className="grid grid-cols-3 border-x border-b border-slate-300">
          <div className="border-r border-slate-300 p-2">
            <div className="font-semibold text-[11px] text-slate-700">Supervisor infraestructura</div>
            <div className="mt-1 min-h-[18px] text-slate-900">
              {config.doihNombre || '—'}
            </div>
          </div>
          <div className="border-r border-slate-300 p-2">
            <div className="font-semibold text-[11px] text-slate-700">Correo</div>
            <div className="mt-1 min-h-[18px] text-slate-900 break-all">
              {config.doihCorreo || '—'}
            </div>
          </div>
          <div className="p-2">
            <div className="font-semibold text-[11px] text-slate-700">No. celular</div>
            <div className="mt-1 min-h-[18px] font-mono tabular-nums text-slate-900">
              {config.doihCelular || '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Sección 3: Datos de la Activación */}
      <section className="mt-3">
        <div className="bg-slate-100 border-b-2 border-rose-600 px-2.5 py-1.5 font-bold uppercase tracking-wide text-[11px] text-slate-700">
          DATOS DE LA ACTIVACIÓN
        </div>
        <div className="border-x border-b border-slate-300">
          <div className="grid grid-cols-3 border-b border-slate-300">
            <div className="border-r border-slate-300 p-2">
              <div className="font-semibold text-[11px] text-slate-700">Fecha</div>
              <div className="mt-1 font-mono tabular-nums text-slate-900">{fecha}</div>
            </div>
            <div className="border-r border-slate-300 p-2">
              <div className="font-semibold text-[11px] text-slate-700">Hora</div>
              <div className="mt-1 font-mono tabular-nums text-slate-900">{hora}</div>
            </div>
            <div className="p-2">
              <div className="font-semibold text-[11px] text-slate-700">Tipo de alarma / severidad</div>
              <div className="mt-1 font-semibold text-slate-900">{incident.tipo}</div>
            </div>
          </div>

          <div className="grid grid-cols-3 border-b border-slate-300">
            <div className="border-r border-slate-300 p-2">
              <div className="font-semibold text-[11px] text-slate-700">Edificio / sector</div>
              <div className="mt-1 font-semibold text-slate-900">{incident.edificio}</div>
            </div>
            <div className="border-r border-slate-300 p-2">
              <div className="font-semibold text-[11px] text-slate-700">Nivel / piso</div>
              <div className="mt-1 font-semibold text-slate-900">{incident.nivel}</div>
            </div>
            <div className="p-2">
              <div className="font-semibold text-[11px] text-slate-700">Ubicación específica</div>
              <div className="mt-1 text-slate-900">{incident.ubicacionEspecifica || '—'}</div>
            </div>
          </div>

          <div className="grid grid-cols-2">
            <div className="border-r border-slate-300 p-2">
              <div className="font-semibold text-[11px] text-slate-700">Equipo detector</div>
              <div className="mt-1 font-mono text-slate-900">{incident.dispositivoId || '—'}</div>
            </div>
            <div className="p-2">
              <div className="font-semibold text-[11px] text-slate-700">Lectura del sensor / medición</div>
              <div className="mt-1 font-mono text-slate-900">{incident.lecturaSensor || '—'}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Sección 4: Verificación del Procedimiento */}
      <section className="mt-3">
        <div className="bg-slate-100 border-b-2 border-rose-600 px-2.5 py-1.5 font-bold uppercase tracking-wide text-[11px] text-slate-700">
          VERIFICACIÓN DEL PROCEDIMIENTO
        </div>
        <table className="w-full border-collapse border-x border-b border-slate-300 text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-50 text-slate-900 font-bold">
              <th className="py-1.5 px-2.5 text-center border-r border-slate-300 w-[44%]">
                PREGUNTA
              </th>
              <th className="py-1.5 px-2.5 text-center border-r border-slate-300 w-[14%]">
                SÍ / NO
              </th>
              <th className="py-1.5 px-2.5 text-center w-[42%]">DETALLE</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-300">
              <td className="py-2 px-2.5 text-center border-r border-slate-300">
                ¿Se detectó la causa de la activación?
              </td>
              <td className="py-2 px-2.5 text-center font-semibold border-r border-slate-300">
                {incident.causaDetectada ? 'SÍ' : 'NO'}
              </td>
              <td className="py-2 px-2.5 text-left">
                {incident.causaDetalle || (incident.causaDetectada ? 'Confirmada en sitio' : '—')}
              </td>
            </tr>

            <tr className="border-b border-slate-300">
              <td className="py-2 px-2.5 text-center border-r border-slate-300">
                ¿Se detectó algún problema en el sistema?
              </td>
              <td className="py-2 px-2.5 text-center font-semibold border-r border-slate-300">
                {incident.problemaSistema ? 'SÍ' : 'NO'}
              </td>
              <td className="py-2 px-2.5 text-left">
                {incident.problemaSistemaDetalle || '—'}
              </td>
            </tr>

            <tr className="border-b border-slate-300">
              <td className="py-2 px-2.5 text-center border-r border-slate-300">
                ¿Se realizó el comunicado de manera correcta?
              </td>
              <td className="py-2 px-2.5 text-center font-semibold border-r border-slate-300">
                {incident.comunicadoCorrecto ? 'SÍ' : 'NO'}
              </td>
              <td className="py-2 px-2.5 text-left">
                {incident.comunicadoDetalle || '—'}
              </td>
            </tr>

            <tr className="bg-rose-50 text-rose-700">
              <td className="py-2 px-2.5 text-center font-bold border-r border-rose-200">
                <span className="inline-flex items-center justify-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>¿NO se cumplió el procedimiento adecuadamente?</span>
                </span>
              </td>
              <td className="py-2 px-2.5 text-center font-bold border-r border-rose-200">
                {incident.incumplimientoProcedimiento ? 'SÍ' : 'NO'}
              </td>
              <td className="py-2 px-2.5 text-left font-medium">
                {incident.incumplimientoDetalle ||
                  (incident.incumplimientoProcedimiento ? 'Se registró incumplimiento' : '—')}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Sección 5: Observaciones Detalladas */}
      <section className="mt-3">
        <div className="bg-slate-100 border-b-2 border-rose-600 px-2.5 py-1.5 font-bold uppercase tracking-wide text-[11px] text-slate-700">
          OBSERVACIONES DETALLADAS
        </div>
        <div className="border-x border-b border-slate-300 p-3 min-h-[72px] whitespace-pre-wrap leading-relaxed text-slate-900">
          {incident.observaciones}
        </div>
      </section>

      {/* Sección 6: Registro Fotográfico */}
      <section className="mt-4">
        <div className="bg-slate-100 border-b-2 border-rose-600 px-2.5 py-1.5 font-bold uppercase tracking-wide text-[11px] text-slate-700">
          REGISTRO FOTOGRÁFICO
        </div>
        <div className="grid grid-cols-2 border-x border-b border-slate-300">
          {displaySlots.map((photo, idx) => (
            <div
              key={photo ? photo.id : `empty_${idx}`}
              className={`border-b border-slate-300 ${
                idx % 2 === 0 ? 'border-r border-slate-300' : ''
              } flex flex-col`}
            >
              <div className="py-1 text-center font-bold text-[11px] border-b border-slate-200 bg-slate-50 text-slate-800">
                FOTO {idx + 1}
              </div>
              <div className="h-44 p-2 flex items-center justify-center bg-white">
                {photo ? (
                  <img
                    src={photo.dataUrl}
                    alt={photo.fileName}
                    className="max-h-full max-w-full object-contain rounded"
                  />
                ) : (
                  <span className="text-[11px] text-slate-300">Sin fotografía</span>
                )}
              </div>
              <div className="border-t border-slate-200 px-2 py-1.5 min-h-[38px] text-[11px]">
                <span className="italic font-semibold text-slate-700">Nota (si se requiere): </span>
                <span className="text-slate-900">{photo?.nota || ''}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
};
