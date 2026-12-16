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

const DB_NAME = 'centinela_centro_civico_db';
const DB_VERSION = 1;
const STORE_INCIDENTS = 'incidents';
const STORE_PHOTOS = 'photos';
const STORE_DEVICES = 'devices';
const LOCAL_OWNER_ID = 'dispositivo_local';

type Listener<T> = (items: T[]) => void;

const incidentListeners = new Set<Listener<IncidentRecord>>();
const deviceListeners = new Set<Listener<PortableDeviceRecord>>();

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
  if (typeof ts === 'number') return ts;
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  const parsed = Date.parse(fallbackIso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible en este dispositivo.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_INCIDENTS)) {
        db.createObjectStore(STORE_INCIDENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        const photosStore = db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
        photosStore.createIndex('incidentId', 'incidentId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DEVICES)) {
        db.createObjectStore(STORE_DEVICES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir la base de datos local.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error || new Error('Error al leer datos locales.'));
  });
}

async function getSortedIncidents(): Promise<IncidentRecord[]> {
  const rows = await getAllFromStore<IncidentRecord>(STORE_INCIDENTS);
  rows.sort((a, b) => {
    const diff = timestampMillis(b.createdAt, b.fechaHora) - timestampMillis(a.createdAt, a.fechaHora);
    if (diff !== 0) return diff;
    return b.fechaHora.localeCompare(a.fechaHora);
  });
  return rows;
}

async function getSortedDevices(): Promise<PortableDeviceRecord[]> {
  const rows = await getAllFromStore<PortableDeviceRecord>(STORE_DEVICES);
  rows.sort((a, b) => a.deviceCode.localeCompare(b.deviceCode));
  return rows;
}

async function notifyIncidents(): Promise<void> {
  const rows = await getSortedIncidents();
  incidentListeners.forEach((cb) => cb(rows));
}

async function notifyDevices(): Promise<void> {
  const rows = await getSortedDevices();
  deviceListeners.forEach((cb) => cb(rows));
}

export function subscribeIncidents(
  onData: (items: IncidentRecord[]) => void,
  onError?: (err: Error) => void,
): () => void {
  incidentListeners.add(onData);
  getSortedIncidents()
    .then((rows) => {
      if (incidentListeners.has(onData)) onData(rows);
    })
    .catch((err) => {
      if (onError) onError(err instanceof Error ? err : new Error(String(err)));
    });
  return () => {
    incidentListeners.delete(onData);
  };
}

export function subscribeDevices(
  onData: (items: PortableDeviceRecord[]) => void,
  onError?: (err: Error) => void,
): () => void {
  deviceListeners.add(onData);
  getSortedDevices()
    .then((rows) => {
      if (deviceListeners.has(onData)) onData(rows);
    })
    .catch((err) => {
      if (onError) onError(err instanceof Error ? err : new Error(String(err)));
    });
  return () => {
    deviceListeners.delete(onData);
  };
}

export async function createIncidentWithPhotos(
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
  const now = Date.now();

  const payload: IncidentRecord = {
    id: incidentId,
    incidentCode,
    ownerId: LOCAL_OWNER_ID,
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
    estado: 'abierto',
    imageCount: boundedPhotos.length,
    createdAt: now,
    updatedAt: now,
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
  if (probDet) payload.problemaSistemaDetalle = probDet;

  const comDet = clampString(draft.comunicadoDetalle || '', VALIDATION_LIMITS.causaDetalleMax);
  if (comDet) payload.comunicadoDetalle = comDet;

  const incDet = clampString(draft.incumplimientoDetalle || '', VALIDATION_LIMITS.causaDetalleMax);
  if (incDet) payload.incumplimientoDetalle = incDet;

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_INCIDENTS, STORE_PHOTOS], 'readwrite');
    tx.objectStore(STORE_INCIDENTS).put(payload);

    const photoStore = tx.objectStore(STORE_PHOTOS);
    boundedPhotos.forEach((photo, index) => {
      const photoId = cleanId(`ph${index}`);
      const photoPayload: IncidentPhotoRecord = {
        id: photoId,
        ownerId: LOCAL_OWNER_ID,
        incidentId,
        dataUrl: photo.dataUrl,
        fileName: clampString(photo.fileName || `evidencia_${index + 1}.jpg`, 140),
        createdAt: now + index,
      };
      const cleanNota = clampString(photo.nota || '', VALIDATION_LIMITS.photoNotaMax);
      if (cleanNota) photoPayload.nota = cleanNota;
      photoStore.put(photoPayload);
    });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo guardar el incidente.'));
  });

  await notifyIncidents();
  return incidentCode;
}

export async function fetchIncidentPhotos(incidentId: string): Promise<IncidentPhotoRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const index = tx.objectStore(STORE_PHOTOS).index('incidentId');
    const req = index.getAll(IDBKeyRange.only(incidentId));
    req.onsuccess = () => {
      const list = (req.result || []) as IncidentPhotoRecord[];
      list.sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
      resolve(list.slice(0, VALIDATION_LIMITS.maxImagesPerIncident));
    };
    req.onerror = () => reject(req.error || new Error('No se pudieron cargar las fotografías.'));
  });
}

export async function updateIncidentPhotoNote(
  _incidentId: string,
  photoId: string,
  nota: string,
): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    const req = store.get(photoId);
    req.onsuccess = () => {
      const item = req.result as IncidentPhotoRecord | undefined;
      if (item) {
        item.nota = clampString(nota, VALIDATION_LIMITS.photoNotaMax);
        store.put(item);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo actualizar la nota.'));
  });
}

export async function updateIncidentStatus(incidentId: string, estado: EstadoIncidente): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_INCIDENTS, 'readwrite');
    const store = tx.objectStore(STORE_INCIDENTS);
    const req = store.get(incidentId);
    req.onsuccess = () => {
      const item = req.result as IncidentRecord | undefined;
      if (item) {
        item.estado = estado;
        item.updatedAt = Date.now();
        store.put(item);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo actualizar el estado.'));
  });
  await notifyIncidents();
}

export async function deleteIncidentWithPhotos(incidentId: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_INCIDENTS, STORE_PHOTOS], 'readwrite');
    tx.objectStore(STORE_INCIDENTS).delete(incidentId);

    const photoStore = tx.objectStore(STORE_PHOTOS);
    const index = photoStore.index('incidentId');
    const req = index.getAllKeys(IDBKeyRange.only(incidentId));
    req.onsuccess = () => {
      const keys = req.result || [];
      keys.forEach((k) => photoStore.delete(k));
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo eliminar el incidente.'));
  });
  await notifyIncidents();
}

export async function createPortableDevice(draft: DeviceDraft): Promise<void> {
  const deviceId = cleanId('dev');
  const cleanCode = draft.deviceCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-')
    .slice(0, VALIDATION_LIMITS.deviceCodeMax);

  if (cleanCode.length < 2) {
    throw new Error('El código del dispositivo debe tener al menos 2 caracteres válidos.');
  }

  const now = Date.now();
  const payload: PortableDeviceRecord = {
    id: deviceId,
    deviceCode: cleanCode,
    ownerId: LOCAL_OWNER_ID,
    nombre: clampString(draft.nombre, VALIDATION_LIMITS.deviceNameMax),
    tipoSensor: draft.tipoSensor,
    sectorAsignado: draft.sectorAsignado,
    estadoEquipo: draft.estadoEquipo,
    bateriaPct: Math.min(100, Math.max(0, Math.round(draft.bateriaPct))),
    createdAt: now,
    updatedAt: now,
  };

  const cal = clampString(draft.ultimaCalibracion, 30);
  if (cal) payload.ultimaCalibracion = cal;

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DEVICES, 'readwrite');
    tx.objectStore(STORE_DEVICES).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo guardar el dispositivo.'));
  });
  await notifyDevices();
}

export async function updatePortableDevice(
  deviceId: string,
  updates: Partial<Pick<PortableDeviceRecord, 'nombre' | 'tipoSensor' | 'sectorAsignado' | 'estadoEquipo' | 'bateriaPct' | 'ultimaCalibracion'>>,
): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DEVICES, 'readwrite');
    const store = tx.objectStore(STORE_DEVICES);
    const req = store.get(deviceId);
    req.onsuccess = () => {
      const item = req.result as PortableDeviceRecord | undefined;
      if (item) {
        if (updates.nombre !== undefined) item.nombre = clampString(updates.nombre, VALIDATION_LIMITS.deviceNameMax);
        if (updates.tipoSensor !== undefined) item.tipoSensor = updates.tipoSensor;
        if (updates.sectorAsignado !== undefined) item.sectorAsignado = updates.sectorAsignado;
        if (updates.estadoEquipo !== undefined) item.estadoEquipo = updates.estadoEquipo;
        if (updates.bateriaPct !== undefined) item.bateriaPct = Math.min(100, Math.max(0, Math.round(updates.bateriaPct)));
        if (updates.ultimaCalibracion !== undefined) item.ultimaCalibracion = clampString(updates.ultimaCalibracion, 30);
        item.updatedAt = Date.now();
        store.put(item);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo actualizar el dispositivo.'));
  });
  await notifyDevices();
}

export async function deletePortableDevice(deviceId: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DEVICES, 'readwrite');
    tx.objectStore(STORE_DEVICES).delete(deviceId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo eliminar el dispositivo.'));
  });
  await notifyDevices();
}

export async function seedDemoData(ownerName: string): Promise<void> {
  const now = Date.now();
  const formatLocal = (ms: number) => {
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const safeOwnerName = clampString(ownerName || 'Brigada Centro Cívico', VALIDATION_LIMITS.ownerNameMax);

  const demoIncidents: IncidentRecord[] = [
    {
      id: cleanId('demo_inc1'),
      incidentCode: 'ALM-849102',
      ownerId: LOCAL_OWNER_ID,
      ownerName: safeOwnerName,
      fechaHora: formatLocal(now - 3600000 * 2),
      tipo: 'Fuego / Humo',
      edificio: 'Torre 1',
      nivel: 'Nivel 14',
      dispositivoId: 'DET-PORT-01',
      lecturaSensor: 'Humo 14% · Temp 38°C',
      causaDetectada: true,
      causaDetalle: 'Activación de detector óptico por vapor en cocineta de piso',
      problemaSistema: false,
      comunicadoCorrecto: true,
      incumplimientoProcedimiento: false,
      observaciones:
        'Se verificó en sitio con dispositivo portátil y brigada de piso. No hubo fuego ni daños. Se restablece tablero central.',
      estado: 'cerrado',
      imageCount: 0,
      createdAt: now - 3600000 * 2,
      updatedAt: now - 3600000 * 2,
    },
    {
      id: cleanId('demo_inc2'),
      incidentCode: 'ALM-621845',
      ownerId: LOCAL_OWNER_ID,
      ownerName: safeOwnerName,
      fechaHora: formatLocal(now - 86400000),
      tipo: 'Intrusión / Acceso',
      edificio: 'Complejo de Sótanos',
      nivel: 'Sótano -3',
      dispositivoId: 'CAM-TERM-02',
      lecturaSensor: 'CO 2 ppm · Temp 26°C',
      causaDetectada: true,
      causaDetalle: 'Puerta cortafuego forzada en área de transformadores',
      problemaSistema: false,
      comunicadoCorrecto: false,
      incumplimientoProcedimiento: true,
      observaciones:
        'El operador de monitoreo no notificó a la patrulla en los primeros 5 minutos tras el primer aviso acústico.',
      estado: 'en_revision',
      imageCount: 0,
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    },
    {
      id: cleanId('demo_inc3'),
      incidentCode: 'ALM-319082',
      ownerId: LOCAL_OWNER_ID,
      ownerName: safeOwnerName,
      fechaHora: formatLocal(now - 86400000 * 2),
      tipo: 'Técnica / Avería',
      edificio: 'Cuerpo bajo B',
      nivel: 'Nivel 6',
      dispositivoId: 'DET-OPT-03',
      lecturaSensor: 'Fallo de lazo · Zona 4',
      causaDetectada: false,
      problemaSistema: true,
      problemaSistemaDetalle: 'Fallo de lazo en zona 4',
      comunicadoCorrecto: true,
      incumplimientoProcedimiento: false,
      observaciones:
        'Alarma de fallo de lazo en zona 4. Enviado reporte a mantenimiento técnico para revisión de cableado.',
      estado: 'abierto',
      imageCount: 0,
      createdAt: now - 86400000 * 2,
      updatedAt: now - 86400000 * 2,
    },
  ];

  const demoDevices: PortableDeviceRecord[] = [
    {
      id: cleanId('demo_dev1'),
      ownerId: LOCAL_OWNER_ID,
      deviceCode: 'DET-PORT-01',
      nombre: 'Detector Multigas Dräger X-am 2500',
      tipoSensor: 'Multigas / CO',
      sectorAsignado: 'Torre 1',
      estadoEquipo: 'operativo',
      bateriaPct: 92,
      ultimaCalibracion: '2026-11-18',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: cleanId('demo_dev2'),
      ownerId: LOCAL_OWNER_ID,
      deviceCode: 'CAM-TERM-02',
      nombre: 'Cámara Termográfica FLIR K33',
      tipoSensor: 'Térmico / IR',
      sectorAsignado: 'Complejo de Sótanos',
      estadoEquipo: 'operativo',
      bateriaPct: 78,
      ultimaCalibracion: '2026-12-01',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: cleanId('demo_dev3'),
      ownerId: LOCAL_OWNER_ID,
      deviceCode: 'DET-OPT-03',
      nombre: 'Analizador Portátil de Humo Honeywell',
      tipoSensor: 'Óptico de Humo',
      sectorAsignado: 'Cuerpo bajo B',
      estadoEquipo: 'alerta_calibracion',
      bateriaPct: 41,
      ultimaCalibracion: '2026-06-10',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_INCIDENTS, STORE_DEVICES], 'readwrite');
    const incStore = tx.objectStore(STORE_INCIDENTS);
    const devStore = tx.objectStore(STORE_DEVICES);
    demoIncidents.forEach((inc) => incStore.put(inc));
    demoDevices.forEach((dev) => devStore.put(dev));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudieron cargar los datos de demostración.'));
  });

  await Promise.all([notifyIncidents(), notifyDevices()]);
}
