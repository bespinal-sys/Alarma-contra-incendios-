import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type DeviceDraft,
  type EstadoIncidente,
  type IncidentDraft,
  type IncidentPhotoRecord,
  type IncidentRecord,
  type PendingImage,
  type PortableDeviceRecord,
  VALIDATION_LIMITS,
} from '../types/incidents';

function cleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function normalizeFechaHora(raw: string): string {
  if (VALIDATION_LIMITS.fechaHoraPattern.test(raw)) {
    return raw;
  }
  const parsed = new Date(raw);
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function timestampMillis(ts: unknown, fallbackIso: string): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  const parsed = Date.parse(fallbackIso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function subscribeIncidents(
  uid: string,
  includeAllForAdmin: boolean,
  onData: (items: IncidentRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'incidents';
  const q = includeAllForAdmin
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
    : query(collection(db, path), where('ownerId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: IncidentRecord[] = snapshot.docs.map((snap) => ({
        id: snap.id,
        ...(snap.data() as Omit<IncidentRecord, 'id'>),
      }));
      rows.sort((a, b) => {
        const diff = timestampMillis(b.createdAt, b.fechaHora) - timestampMillis(a.createdAt, a.fechaHora);
        if (diff !== 0) return diff;
        return b.fechaHora.localeCompare(a.fechaHora);
      });
      onData(rows);
    },
    (err) => {
      if (onError) {
        onError(err);
      }
      handleFirestoreError(err, OperationType.LIST, path);
    },
  );
}

export function subscribeDevices(
  uid: string,
  includeAllForAdmin: boolean,
  onData: (items: PortableDeviceRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'devices';
  const q = includeAllForAdmin
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
    : query(collection(db, path), where('ownerId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: PortableDeviceRecord[] = snapshot.docs.map((snap) => ({
        id: snap.id,
        ...(snap.data() as Omit<PortableDeviceRecord, 'id'>),
      }));
      rows.sort((a, b) => a.deviceCode.localeCompare(b.deviceCode));
      onData(rows);
    },
    (err) => {
      if (onError) {
        onError(err);
      }
      handleFirestoreError(err, OperationType.LIST, path);
    },
  );
}

export async function createIncidentWithPhotos(
  uid: string,
  ownerName: string,
  draft: IncidentDraft,
  photos: PendingImage[],
): Promise<string> {
  if (!draft.edificio) {
    throw new Error('Debe seleccionar un edificio o sector.');
  }
  const incidentId = cleanId('inc');
  const incidentCode = `ALM-${Date.now().toString().slice(-6)}`;
  const boundedPhotos = photos.slice(0, VALIDATION_LIMITS.maxImagesPerIncident);
  const path = `incidents/${incidentId}`;

  try {
    const batch = writeBatch(db);
    const incidentRef = doc(db, 'incidents', incidentId);

    const payload: Record<string, unknown> = {
      incidentCode,
      ownerId: uid,
      ownerName: clampString(ownerName || 'Operador Centro Cívico', VALIDATION_LIMITS.ownerNameMax),
      fechaHora: normalizeFechaHora(draft.fechaHora),
      tipo: draft.tipo,
      edificio: draft.edificio,
      nivel: clampString(draft.nivel, VALIDATION_LIMITS.nivelMax),
      causaDetectada: Boolean(draft.causaDetectada),
      problemaSistema: Boolean(draft.problemaSistema),
      comunicadoCorrecto: Boolean(draft.comunicadoCorrecto),
      incumplimientoProcedimiento: Boolean(draft.incumplimientoProcedimiento),
      observaciones: clampString(draft.observaciones, VALIDATION_LIMITS.observacionesMax),
      estado: 'abierto' as EstadoIncidente,
      imageCount: boundedPhotos.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const ubicEsp = clampString(draft.ubicacionEspecifica || '', VALIDATION_LIMITS.ubicacionEspecificaMax);
    if (ubicEsp) payload.ubicacionEspecifica = ubicEsp;

    const disp = clampString(draft.dispositivoId, VALIDATION_LIMITS.dispositivoIdMax);
    if (disp) payload.dispositivoId = disp;

    const lectura = clampString(draft.lecturaSensor, VALIDATION_LIMITS.lecturaSensorMax);
    if (lectura) payload.lecturaSensor = lectura;

    const causaDet = clampString(draft.causaDetalle, VALIDATION_LIMITS.causaDetalleMax);
    if (draft.causaDetectada && causaDet) {
      payload.causaDetalle = causaDet;
    }

    const probDet = clampString(draft.problemaSistemaDetalle || '', VALIDATION_LIMITS.causaDetalleMax);
    if (probDet) {
      payload.problemaSistemaDetalle = probDet;
    }

    const comDet = clampString(draft.comunicadoDetalle || '', VALIDATION_LIMITS.causaDetalleMax);
    if (comDet) {
      payload.comunicadoDetalle = comDet;
    }

    const incDet = clampString(draft.incumplimientoDetalle || '', VALIDATION_LIMITS.causaDetalleMax);
    if (incDet) {
      payload.incumplimientoDetalle = incDet;
    }

    batch.set(incidentRef, payload);

    boundedPhotos.forEach((photo, index) => {
      const photoId = cleanId(`ph${index}`);
      const photoRef = doc(db, 'incidents', incidentId, 'photos', photoId);
      const photoPayload: Record<string, unknown> = {
        ownerId: uid,
        incidentId,
        dataUrl: photo.dataUrl,
        fileName: clampString(photo.fileName || `evidencia_${index + 1}.jpg`, 140),
        createdAt: serverTimestamp(),
      };
      const cleanNota = clampString(photo.nota || '', VALIDATION_LIMITS.photoNotaMax);
      if (cleanNota) {
        photoPayload.nota = cleanNota;
      }
      batch.set(photoRef, photoPayload);
    });

    await batch.commit();
    return incidentCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchIncidentPhotos(incidentId: string): Promise<IncidentPhotoRecord[]> {
  const path = `incidents/${incidentId}/photos`;
  try {
    const q = query(collection(db, 'incidents', incidentId, 'photos'), limit(VALIDATION_LIMITS.maxImagesPerIncident));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<IncidentPhotoRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateIncidentPhotoNote(
  incidentId: string,
  photoId: string,
  nota: string,
): Promise<void> {
  const path = `incidents/${incidentId}/photos/${photoId}`;
  try {
    await updateDoc(doc(db, 'incidents', incidentId, 'photos', photoId), {
      nota: clampString(nota, VALIDATION_LIMITS.photoNotaMax),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateIncidentStatus(incidentId: string, estado: EstadoIncidente): Promise<void> {
  const path = `incidents/${incidentId}`;
  try {
    await updateDoc(doc(db, 'incidents', incidentId), {
      estado,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteIncidentWithPhotos(incidentId: string): Promise<void> {
  const path = `incidents/${incidentId}`;
  try {
    const photosSnap = await getDocs(query(collection(db, 'incidents', incidentId, 'photos'), limit(10)));
    const batch = writeBatch(db);
    photosSnap.docs.forEach((photoDoc) => {
      batch.delete(photoDoc.ref);
    });
    batch.delete(doc(db, 'incidents', incidentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPortableDevice(uid: string, draft: DeviceDraft): Promise<void> {
  const deviceId = cleanId('dev');
  const path = `devices/${deviceId}`;
  const cleanCode = draft.deviceCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-')
    .slice(0, VALIDATION_LIMITS.deviceCodeMax);

  if (cleanCode.length < 2) {
    throw new Error('El código del dispositivo debe tener al menos 2 caracteres válidos.');
  }

  try {
    const batch = writeBatch(db);
    const payload: Record<string, unknown> = {
      deviceCode: cleanCode,
      ownerId: uid,
      nombre: clampString(draft.nombre, VALIDATION_LIMITS.deviceNameMax),
      tipoSensor: draft.tipoSensor,
      sectorAsignado: draft.sectorAsignado,
      estadoEquipo: draft.estadoEquipo,
      bateriaPct: Math.min(100, Math.max(0, Math.round(draft.bateriaPct))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const cal = clampString(draft.ultimaCalibracion, 30);
    if (cal) {
      payload.ultimaCalibracion = cal;
    }

    batch.set(doc(db, 'devices', deviceId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePortableDevice(
  deviceId: string,
  updates: Partial<Pick<PortableDeviceRecord, 'nombre' | 'tipoSensor' | 'sectorAsignado' | 'estadoEquipo' | 'bateriaPct' | 'ultimaCalibracion'>>,
): Promise<void> {
  const path = `devices/${deviceId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.nombre !== undefined) payload.nombre = clampString(updates.nombre, VALIDATION_LIMITS.deviceNameMax);
    if (updates.tipoSensor !== undefined) payload.tipoSensor = updates.tipoSensor;
    if (updates.sectorAsignado !== undefined) payload.sectorAsignado = updates.sectorAsignado;
    if (updates.estadoEquipo !== undefined) payload.estadoEquipo = updates.estadoEquipo;
    if (updates.bateriaPct !== undefined) payload.bateriaPct = Math.min(100, Math.max(0, Math.round(updates.bateriaPct)));
    if (updates.ultimaCalibracion !== undefined) payload.ultimaCalibracion = clampString(updates.ultimaCalibracion, 30);

    await updateDoc(doc(db, 'devices', deviceId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePortableDevice(deviceId: string): Promise<void> {
  const path = `devices/${deviceId}`;
  try {
    await deleteDoc(doc(db, 'devices', deviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDemoData(uid: string, ownerName: string): Promise<void> {
  const now = Date.now();
  const formatLocal = (ms: number) => {
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  try {
    const batch = writeBatch(db);
    const safeOwnerName = clampString(ownerName || 'Brigada Centro Cívico', VALIDATION_LIMITS.ownerNameMax);

    const demoIncidents = [
      {
        id: cleanId('demo_inc1'),
        incidentCode: 'ALM-849102',
        fechaHora: formatLocal(now - 3600000 * 2),
        tipo: 'Fuego / Humo',
        edificio: 'Torre 1',
        nivel: 'Nivel 14',
        dispositivoId: 'DET-PORT-01',
        lecturaSensor: 'Humo 14% · Temp 38°C',
        causaDetectada: true,
        causaDetalle: 'Activación de detector óptico por vapor en cocineta de piso',
        comunicadoCorrecto: true,
        incumplimientoProcedimiento: false,
        observaciones:
          'Se verificó en sitio con dispositivo portátil y brigada de piso. No hubo fuego ni daños. Se restablece tablero central.',
        estado: 'cerrado',
      },
      {
        id: cleanId('demo_inc2'),
        incidentCode: 'ALM-621845',
        fechaHora: formatLocal(now - 86400000),
        tipo: 'Intrusión / Acceso',
        edificio: 'Complejo de Sótanos',
        nivel: 'Sótano -3',
        dispositivoId: 'CAM-TERM-02',
        lecturaSensor: 'CO 2 ppm · Temp 26°C',
        causaDetectada: true,
        causaDetalle: 'Puerta cortafuego forzada en área de transformadores',
        comunicadoCorrecto: false,
        incumplimientoProcedimiento: true,
        observaciones:
          'El operador de monitoreo no notificó a la patrulla en los primeros 5 minutos tras el primer aviso acústico.',
        estado: 'en_revision',
      },
      {
        id: cleanId('demo_inc3'),
        incidentCode: 'ALM-319082',
        fechaHora: formatLocal(now - 86400000 * 2),
        tipo: 'Técnica / Avería',
        edificio: 'Cuerpo bajo B',
        nivel: 'Nivel 6',
        dispositivoId: 'DET-OPT-03',
        lecturaSensor: 'Fallo de lazo · Zona 4',
        causaDetectada: false,
        causaDetalle: '',
        comunicadoCorrecto: true,
        incumplimientoProcedimiento: false,
        observaciones:
          'Alarma de fallo de lazo en zona 4. Enviado reporte a mantenimiento técnico para revisión de cableado.',
        estado: 'abierto',
      },
    ];

    demoIncidents.forEach((item) => {
      const payload: Record<string, unknown> = {
        incidentCode: item.incidentCode,
        ownerId: uid,
        ownerName: safeOwnerName,
        fechaHora: item.fechaHora,
        tipo: item.tipo,
        edificio: item.edificio,
        nivel: item.nivel,
        dispositivoId: item.dispositivoId,
        lecturaSensor: item.lecturaSensor,
        causaDetectada: item.causaDetectada,
        comunicadoCorrecto: item.comunicadoCorrecto,
        incumplimientoProcedimiento: item.incumplimientoProcedimiento,
        observaciones: item.observaciones,
        estado: item.estado,
        imageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (item.causaDetalle) payload.causaDetalle = item.causaDetalle;
      batch.set(doc(db, 'incidents', item.id), payload);
    });

    const demoDevices = [
      {
        id: cleanId('demo_dev1'),
        deviceCode: 'DET-PORT-01',
        nombre: 'Detector Multigas Dräger X-am 2500',
        tipoSensor: 'Multigas / CO',
        sectorAsignado: 'Torre 1',
        estadoEquipo: 'operativo',
        bateriaPct: 92,
        ultimaCalibracion: '2026-11-18',
      },
      {
        id: cleanId('demo_dev2'),
        deviceCode: 'CAM-TERM-02',
        nombre: 'Cámara Termográfica FLIR K33',
        tipoSensor: 'Térmico / IR',
        sectorAsignado: 'Complejo de Sótanos',
        estadoEquipo: 'operativo',
        bateriaPct: 78,
        ultimaCalibracion: '2026-12-01',
      },
      {
        id: cleanId('demo_dev3'),
        deviceCode: 'DET-OPT-03',
        nombre: 'Analizador Portátil de Humo Honeywell',
        tipoSensor: 'Óptico de Humo',
        sectorAsignado: 'Cuerpo bajo B',
        estadoEquipo: 'alerta_calibracion',
        bateriaPct: 41,
        ultimaCalibracion: '2026-06-10',
      },
    ];

    demoDevices.forEach((dev) => {
      batch.set(doc(db, 'devices', dev.id), {
        deviceCode: dev.deviceCode,
        ownerId: uid,
        nombre: dev.nombre,
        tipoSensor: dev.tipoSensor,
        sectorAsignado: dev.sectorAsignado,
        estadoEquipo: dev.estadoEquipo,
        bateriaPct: dev.bateriaPct,
        ultimaCalibracion: dev.ultimaCalibracion,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'incidents');
  }
}
