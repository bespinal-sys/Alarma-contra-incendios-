import writeXlsxFile, {
  type Image,
  type Row,
  type Sheet,
} from 'write-excel-file/browser';
import {
  type IncidentPhotoRecord,
  type IncidentRecord,
} from '../types/incidents';
import { type ReportHeaderConfig } from '../types/reportConfig';

const FONT = 'Plus Jakarta Sans';
const CRIMSON = '#e11d48';
const SECTION_BG = '#f1f5f9';
const ROSE_BG = '#fff1f2';
const ROSE_TEXT = '#be123c';
const BORDER_COLOR = '#cbd5e1';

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

function dataUrlToBlobAndDimensions(
  dataUrl: string,
): Promise<{ blob: Blob; contentType: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) {
      reject(new Error('Formato de imagen inválido.'));
      return;
    }
    const contentType = match[1];
    const base64 = match[2];
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: contentType });

    const img = new Image();
    img.onload = () => {
      resolve({
        blob,
        contentType,
        width: img.naturalWidth || 400,
        height: img.naturalHeight || 300,
      });
    };
    img.onerror = () => {
      resolve({ blob, contentType, width: 400, height: 300 });
    };
    img.src = dataUrl;
  });
}

function fitDimensions(
  naturalW: number,
  naturalH: number,
  maxW: number,
  maxH: number,
): { width: number; height: number } {
  const ratio = Math.min(maxW / naturalW, maxH / naturalH);
  return {
    width: Math.max(40, Math.round(naturalW * ratio)),
    height: Math.max(40, Math.round(naturalH * ratio)),
  };
}

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, '-').slice(0, 28) || 'Reporte';
  let candidate = cleaned;
  let counter = 2;
  while (usedNames.has(candidate)) {
    const suffix = `_${counter}`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    counter++;
  }
  usedNames.add(candidate);
  return candidate;
}

async function buildIncidentSheet(
  incident: IncidentRecord,
  photos: IncidentPhotoRecord[],
  config: ReportHeaderConfig,
  sheetName: string,
): Promise<Sheet<File | Blob | ArrayBuffer>> {
  const { fecha, hora } = splitFechaHora(incident.fechaHora);

  const sectionHeader = (title: string): Row => [
    {
      value: title,
      type: String,
      fontWeight: 'bold',
      fontSize: 10,
      textColor: '#334155',
      backgroundColor: SECTION_BG,
      bottomBorderColor: CRIMSON,
      bottomBorderStyle: 'medium',
      columnSpan: 6,
      height: 22,
      alignVertical: 'center',
    },
    null,
    null,
    null,
    null,
    null,
  ];

  const labelCell = (label: string, span = 2): Row[number] => ({
    value: label,
    type: String,
    fontWeight: 'bold',
    fontSize: 9,
    textColor: '#334155',
    leftBorderColor: BORDER_COLOR,
    leftBorderStyle: 'thin',
    rightBorderColor: BORDER_COLOR,
    rightBorderStyle: 'thin',
    topBorderColor: BORDER_COLOR,
    topBorderStyle: 'thin',
    columnSpan: span,
    height: 18,
    alignVertical: 'center',
  });

  const valueCell = (val: string, span = 2): Row[number] => ({
    value: val || '—',
    type: String,
    fontSize: 10,
    textColor: '#0f172a',
    leftBorderColor: BORDER_COLOR,
    leftBorderStyle: 'thin',
    rightBorderColor: BORDER_COLOR,
    rightBorderStyle: 'thin',
    bottomBorderColor: BORDER_COLOR,
    bottomBorderStyle: 'thin',
    columnSpan: span,
    wrap: true,
    height: 22,
    alignVertical: 'center',
  });

  const rows: Row[] = [];
  const sheetImages: Image[] = [];

  const hasAnyLogo = Boolean(
    config.logoIzquierdo || config.logoCentro || config.logoDerecho,
  );
  if (hasAnyLogo) {
    const logoRowNumber = rows.length + 1;
    rows.push([
      {
        value: '',
        type: String,
        columnSpan: 6,
        height: 54,
      },
      null,
      null,
      null,
      null,
      null,
    ]);

    const logoSlots: Array<{ url: string; column: number; title: string }> = [
      { url: config.logoIzquierdo, column: 1, title: 'Logo izquierdo' },
      { url: config.logoCentro, column: 3, title: 'Logo central' },
      { url: config.logoDerecho, column: 5, title: 'Logo derecho' },
    ];

    for (const slot of logoSlots) {
      if (!slot.url) continue;
      try {
        const meta = await dataUrlToBlobAndDimensions(slot.url);
        const dims = fitDimensions(meta.width, meta.height, 140, 56);
        sheetImages.push({
          content: meta.blob,
          contentType: meta.contentType,
          width: dims.width,
          height: dims.height,
          dpi: 96,
          anchor: { row: logoRowNumber, column: slot.column },
          offsetX: 6,
          offsetY: 6,
          title: slot.title,
        });
      } catch {
        // Ignorar logo inválido
      }
    }
  }

  // Título
  rows.push([
    {
      value: '⚠ Registro de Activación de Alarma',
      type: String,
      fontWeight: 'bold',
      fontSize: 15,
      textColor: '#0f172a',
      align: 'center',
      alignVertical: 'center',
      bottomBorderColor: CRIMSON,
      bottomBorderStyle: 'medium',
      columnSpan: 6,
      height: 30,
    },
    null,
    null,
    null,
    null,
    null,
  ]);

  // No. de reporte (Row 2)
  rows.push([
    {
      value: `No. de reporte: ${incident.incidentCode}`,
      type: String,
      fontSize: 10,
      textColor: '#475569',
      align: 'center',
      alignVertical: 'center',
      columnSpan: 6,
      height: 20,
    },
    null,
    null,
    null,
    null,
    null,
  ]);

  // Supervisión de Operación
  rows.push(sectionHeader('DATOS DE LA SUPERVISIÓN DE OPERACIÓN - GRUPO PROMOTOR ARIES'));
  rows.push([
    labelCell('Supervisor', 2),
    null,
    labelCell('Correo', 2),
    null,
    labelCell('No. celular', 2),
    null,
  ]);
  rows.push([
    valueCell(config.supervisionNombre || incident.ownerName || '—', 2),
    null,
    valueCell(config.supervisionCorreo || '—', 2),
    null,
    valueCell(config.supervisionCelular || '—', 2),
    null,
  ]);

  // Operador Privado DOIH
  rows.push(sectionHeader('DATOS DEL INVERSIONISTA OPERADOR PRIVADO - DOIH'));
  rows.push([
    labelCell('Supervisor infraestructura', 2),
    null,
    labelCell('Correo', 2),
    null,
    labelCell('No. celular', 2),
    null,
  ]);
  rows.push([
    valueCell(config.doihNombre || '—', 2),
    null,
    valueCell(config.doihCorreo || '—', 2),
    null,
    valueCell(config.doihCelular || '—', 2),
    null,
  ]);

  // Datos de la activación
  rows.push(sectionHeader('DATOS DE LA ACTIVACIÓN'));
  rows.push([
    labelCell('Fecha', 2),
    null,
    labelCell('Hora', 2),
    null,
    labelCell('Tipo de alarma / severidad', 2),
    null,
  ]);
  rows.push([
    valueCell(fecha, 2),
    null,
    valueCell(hora, 2),
    null,
    valueCell(incident.tipo, 2),
    null,
  ]);
  rows.push([
    labelCell('Edificio / sector', 2),
    null,
    labelCell('Nivel / piso', 2),
    null,
    labelCell('Ubicación específica', 2),
    null,
  ]);
  rows.push([
    valueCell(incident.edificio, 2),
    null,
    valueCell(incident.nivel, 2),
    null,
    valueCell(incident.ubicacionEspecifica || '—', 2),
    null,
  ]);
  rows.push([
    labelCell('Equipo detector', 3),
    null,
    null,
    labelCell('Lectura del sensor / medición', 3),
    null,
    null,
  ]);
  rows.push([
    valueCell(incident.dispositivoId || '—', 3),
    null,
    null,
    valueCell(incident.lecturaSensor || '—', 3),
    null,
    null,
  ]);

  // Verificación del procedimiento
  rows.push(sectionHeader('VERIFICACIÓN DEL PROCEDIMIENTO'));
  rows.push([
    {
      value: 'PREGUNTA',
      type: String,
      fontWeight: 'bold',
      fontSize: 9,
      align: 'center',
      alignVertical: 'center',
      borderColor: BORDER_COLOR,
      borderStyle: 'thin',
      columnSpan: 3,
      height: 20,
    },
    null,
    null,
    {
      value: 'SÍ / NO',
      type: String,
      fontWeight: 'bold',
      fontSize: 9,
      align: 'center',
      alignVertical: 'center',
      borderColor: BORDER_COLOR,
      borderStyle: 'thin',
      columnSpan: 1,
      height: 20,
    },
    {
      value: 'DETALLE',
      type: String,
      fontWeight: 'bold',
      fontSize: 9,
      align: 'center',
      alignVertical: 'center',
      borderColor: BORDER_COLOR,
      borderStyle: 'thin',
      columnSpan: 2,
      height: 20,
    },
    null,
  ]);

  const checklistRow = (
    pregunta: string,
    respuesta: string,
    detalle: string,
    isRose = false,
  ): Row => [
    {
      value: pregunta,
      type: String,
      fontSize: 9,
      fontWeight: isRose ? 'bold' : undefined,
      textColor: isRose ? ROSE_TEXT : '#0f172a',
      backgroundColor: isRose ? ROSE_BG : undefined,
      borderColor: isRose ? '#fecdd3' : BORDER_COLOR,
      borderStyle: 'thin',
      align: 'center',
      alignVertical: 'center',
      wrap: true,
      columnSpan: 3,
      height: 26,
    },
    null,
    null,
    {
      value: respuesta,
      type: String,
      fontSize: 10,
      fontWeight: 'bold',
      textColor: isRose ? ROSE_TEXT : '#0f172a',
      backgroundColor: isRose ? ROSE_BG : undefined,
      borderColor: isRose ? '#fecdd3' : BORDER_COLOR,
      borderStyle: 'thin',
      align: 'center',
      alignVertical: 'center',
      columnSpan: 1,
      height: 26,
    },
    {
      value: detalle || '—',
      type: String,
      fontSize: 9,
      textColor: isRose ? ROSE_TEXT : '#0f172a',
      backgroundColor: isRose ? ROSE_BG : undefined,
      borderColor: isRose ? '#fecdd3' : BORDER_COLOR,
      borderStyle: 'thin',
      align: 'left',
      alignVertical: 'center',
      wrap: true,
      columnSpan: 2,
      height: 26,
    },
    null,
  ];

  rows.push(
    checklistRow(
      '¿Se detectó la causa de la activación?',
      incident.causaDetectada ? 'SÍ' : 'NO',
      incident.causaDetalle || (incident.causaDetectada ? 'Confirmada en sitio' : '—'),
    ),
  );
  rows.push(
    checklistRow(
      '¿Se detectó algún problema en el sistema?',
      incident.problemaSistema ? 'SÍ' : 'NO',
      incident.problemaSistemaDetalle || '—',
    ),
  );
  rows.push(
    checklistRow(
      '¿Se realizó el comunicado de manera correcta?',
      incident.comunicadoCorrecto ? 'SÍ' : 'NO',
      incident.comunicadoDetalle || '—',
    ),
  );
  rows.push(
    checklistRow(
      '⚠ ¿NO se cumplió el procedimiento adecuadamente?',
      incident.incumplimientoProcedimiento ? 'SÍ' : 'NO',
      incident.incumplimientoDetalle ||
        (incident.incumplimientoProcedimiento ? 'Se registró incumplimiento' : '—'),
      true,
    ),
  );

  // Observaciones Detalladas
  rows.push(sectionHeader('OBSERVACIONES DETALLADAS'));
  rows.push([
    {
      value: incident.observaciones,
      type: String,
      fontSize: 10,
      textColor: '#0f172a',
      borderColor: BORDER_COLOR,
      borderStyle: 'thin',
      align: 'left',
      alignVertical: 'top',
      wrap: true,
      columnSpan: 6,
      height: 60,
    },
    null,
    null,
    null,
    null,
    null,
  ]);

  // Registro Fotográfico
  rows.push(sectionHeader('REGISTRO FOTOGRÁFICO'));
  const totalSlots = Math.max(4, photos.length);

  for (let i = 0; i < totalSlots; i += 2) {
    const leftPhoto = photos[i] || null;
    const rightPhoto = photos[i + 1] || null;

    rows.push([
      {
        value: `FOTO ${i + 1}`,
        type: String,
        fontWeight: 'bold',
        fontSize: 9,
        align: 'center',
        alignVertical: 'center',
        backgroundColor: '#f8fafc',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        columnSpan: 3,
        height: 18,
      },
      null,
      null,
      {
        value: `FOTO ${i + 2}`,
        type: String,
        fontWeight: 'bold',
        fontSize: 9,
        align: 'center',
        alignVertical: 'center',
        backgroundColor: '#f8fafc',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        columnSpan: 3,
        height: 18,
      },
      null,
      null,
    ]);

    const photoRowNumber = rows.length + 1; // 1-indexed row for image anchor
    rows.push([
      {
        value: leftPhoto ? '' : 'Sin fotografía',
        type: String,
        fontSize: 9,
        textColor: '#94a3b8',
        align: 'center',
        alignVertical: 'center',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        columnSpan: 3,
        height: 145,
      },
      null,
      null,
      {
        value: rightPhoto ? '' : 'Sin fotografía',
        type: String,
        fontSize: 9,
        textColor: '#94a3b8',
        align: 'center',
        alignVertical: 'center',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        columnSpan: 3,
        height: 145,
      },
      null,
      null,
    ]);

    if (leftPhoto) {
      try {
        const meta = await dataUrlToBlobAndDimensions(leftPhoto.dataUrl);
        const dims = fitDimensions(meta.width, meta.height, 260, 170);
        sheetImages.push({
          content: meta.blob,
          contentType: meta.contentType,
          width: dims.width,
          height: dims.height,
          dpi: 96,
          anchor: { row: photoRowNumber, column: 1 },
          offsetX: 8,
          offsetY: 8,
          title: `FOTO ${i + 1}`,
        });
      } catch {
        // Ignorar si la imagen falla
      }
    }

    if (rightPhoto) {
      try {
        const meta = await dataUrlToBlobAndDimensions(rightPhoto.dataUrl);
        const dims = fitDimensions(meta.width, meta.height, 260, 170);
        sheetImages.push({
          content: meta.blob,
          contentType: meta.contentType,
          width: dims.width,
          height: dims.height,
          dpi: 96,
          anchor: { row: photoRowNumber, column: 4 },
          offsetX: 8,
          offsetY: 8,
          title: `FOTO ${i + 2}`,
        });
      } catch {
        // Ignorar si la imagen falla
      }
    }

    rows.push([
      {
        value: `Nota (si se requiere): ${leftPhoto?.nota || ''}`,
        type: String,
        fontSize: 9,
        fontStyle: leftPhoto?.nota ? undefined : 'italic',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        wrap: true,
        alignVertical: 'top',
        columnSpan: 3,
        height: 28,
      },
      null,
      null,
      {
        value: `Nota (si se requiere): ${rightPhoto?.nota || ''}`,
        type: String,
        fontSize: 9,
        fontStyle: rightPhoto?.nota ? undefined : 'italic',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        wrap: true,
        alignVertical: 'top',
        columnSpan: 3,
        height: 28,
      },
      null,
      null,
    ]);
  }

  return {
    sheet: sheetName,
    data: rows,
    images: sheetImages.length > 0 ? sheetImages : undefined,
    showGridLines: false,
    columns: [
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 16 },
      { width: 22 },
      { width: 22 },
    ],
  };
}

function buildSummarySheet(
  incidents: IncidentRecord[],
  title: string,
  sheetName: string,
): Sheet<File | Blob | ArrayBuffer> {
  const rows: Row[] = [];
  rows.push([
    {
      value: title,
      type: String,
      fontWeight: 'bold',
      fontSize: 14,
      textColor: '#0f172a',
      bottomBorderColor: CRIMSON,
      bottomBorderStyle: 'medium',
      columnSpan: 9,
      height: 28,
      alignVertical: 'center',
    },
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);

  rows.push([
    {
      value: `Generado el ${new Date().toLocaleDateString('es-ES')} · Total de activaciones: ${incidents.length}`,
      type: String,
      fontSize: 10,
      textColor: '#475569',
      columnSpan: 9,
      height: 20,
    },
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);

  const headers = [
    'No. Reporte',
    'Fecha y Hora',
    'Edificio / Sector',
    'Nivel / Piso',
    'Tipo de Alarma',
    'Causa Detectada',
    'Comunicado',
    'Incumplimiento',
    'Observaciones',
  ];

  rows.push(
    headers.map((h) => ({
      value: h,
      type: String,
      fontWeight: 'bold',
      fontSize: 9,
      textColor: '#334155',
      backgroundColor: SECTION_BG,
      bottomBorderColor: CRIMSON,
      bottomBorderStyle: 'medium',
      borderColor: BORDER_COLOR,
      borderStyle: 'thin',
      align: 'center',
      alignVertical: 'center',
      height: 22,
    })),
  );

  incidents.forEach((inc) => {
    const { fecha, hora } = splitFechaHora(inc.fechaHora);
    const isInc = inc.incumplimientoProcedimiento;
    rows.push([
      { value: inc.incidentCode, type: String, fontSize: 9, borderColor: BORDER_COLOR, borderStyle: 'thin' },
      { value: `${fecha} ${hora}`, type: String, fontSize: 9, borderColor: BORDER_COLOR, borderStyle: 'thin' },
      { value: inc.edificio, type: String, fontSize: 9, borderColor: BORDER_COLOR, borderStyle: 'thin' },
      { value: inc.nivel, type: String, fontSize: 9, borderColor: BORDER_COLOR, borderStyle: 'thin' },
      { value: inc.tipo, type: String, fontSize: 9, borderColor: BORDER_COLOR, borderStyle: 'thin' },
      { value: inc.causaDetectada ? 'SÍ' : 'NO', type: String, fontSize: 9, align: 'center', borderColor: BORDER_COLOR, borderStyle: 'thin' },
      { value: inc.comunicadoCorrecto ? 'SÍ' : 'NO', type: String, fontSize: 9, align: 'center', borderColor: BORDER_COLOR, borderStyle: 'thin' },
      {
        value: isInc ? 'SÍ' : 'NO',
        type: String,
        fontSize: 9,
        fontWeight: isInc ? 'bold' : undefined,
        textColor: isInc ? ROSE_TEXT : '#0f172a',
        backgroundColor: isInc ? ROSE_BG : undefined,
        align: 'center',
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
      },
      { value: inc.observaciones, type: String, fontSize: 9, wrap: true, borderColor: BORDER_COLOR, borderStyle: 'thin' },
    ]);
  });

  return {
    sheet: sheetName,
    data: rows,
    columns: [
      { width: 14 },
      { width: 18 },
      { width: 20 },
      { width: 16 },
      { width: 20 },
      { width: 15 },
      { width: 14 },
      { width: 15 },
      { width: 42 },
    ],
  };
}

export async function exportSingleIncidentExcel(
  incident: IncidentRecord,
  photos: IncidentPhotoRecord[],
  config: ReportHeaderConfig,
): Promise<void> {
  const used = new Set<string>();
  const sheet = await buildIncidentSheet(
    incident,
    photos,
    config,
    sanitizeSheetName(incident.incidentCode, used),
  );
  await writeXlsxFile([sheet], {
    fontFamily: FONT,
    fontSize: 10,
  }).toFile(`Reporte_${incident.incidentCode}.xlsx`);
}

export async function exportBatchIncidentsExcel(
  incidents: IncidentRecord[],
  photosByIncidentId: Record<string, IncidentPhotoRecord[]>,
  config: ReportHeaderConfig,
  titleLabel: string,
  fileName: string,
): Promise<void> {
  const used = new Set<string>();
  const sheets: Sheet<File | Blob | ArrayBuffer>[] = [
    buildSummarySheet(
      incidents,
      titleLabel,
      sanitizeSheetName('Resumen', used),
    ),
  ];

  for (const inc of incidents) {
    const sheet = await buildIncidentSheet(
      inc,
      photosByIncidentId[inc.id] || [],
      config,
      sanitizeSheetName(inc.incidentCode, used),
    );
    sheets.push(sheet);
  }

  await writeXlsxFile(sheets, {
    fontFamily: FONT,
    fontSize: 10,
  }).toFile(fileName);
}
