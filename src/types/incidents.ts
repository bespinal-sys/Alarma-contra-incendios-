export type EdificioSector =
  | 'Torre 1'
  | 'Torre 2'
  | 'Cuerpo bajo A'
  | 'Cuerpo bajo B'
  | 'Cuerpo bajo C'
  | 'Complejo de Sótanos';

export type TipoAlarma =
  | 'Fuego / Humo'
  | 'Intrusión / Acceso'
  | 'Técnica / Avería'
  | 'Médica / Evacuación'
  | 'Falsa Alarma';

export type EstadoIncidente = 'abierto' | 'en_revision' | 'cerrado';

export type TipoSensorPortatil =
  | 'Multigas / CO'
  | 'Óptico de Humo'
  | 'Térmico / IR'
  | 'Detector de Llama'
  | 'Estación Manual Portátil';

export type SectorEquipo = EdificioSector | 'Ronda General';

export type EstadoEquipo = 'operativo' | 'mantenimiento' | 'alerta_calibracion';

export const ESTRUCTURA_EDIFICIOS: Record<EdificioSector, string[]> = {
  'Torre 1': [
    'Planta Baja (PB)',
    ...Array.from({ length: 23 }, (_, i) => `Nivel ${i + 1}`),
  ],
  'Torre 2': [
    'Planta Baja (PB)',
    ...Array.from({ length: 24 }, (_, i) => `Nivel ${i + 1}`),
  ],
  'Cuerpo bajo A': [
    'Planta Baja (PB)',
    ...Array.from({ length: 5 }, (_, i) => `Nivel ${i + 1}`),
  ],
  'Cuerpo bajo B': [
    'Planta Baja (PB)',
    ...Array.from({ length: 7 }, (_, i) => `Nivel ${i + 1}`),
  ],
  'Cuerpo bajo C': [
    'Planta Baja (PB)',
    ...Array.from({ length: 7 }, (_, i) => `Nivel ${i + 1}`),
  ],
  'Complejo de Sótanos': [
    'Sótano 00',
    'Sótano -1',
    'Sótano -2',
    'Sótano -3',
    'Sótano -4',
  ],
};

export const EDIFICIOS_META: {
  id: EdificioSector;
  resumen: string;
  nivelesCount: number;
}[] = [
  { id: 'Torre 1', resumen: '23 Niveles + Planta Baja', nivelesCount: 24 },
  { id: 'Torre 2', resumen: '24 Niveles + Planta Baja', nivelesCount: 25 },
  { id: 'Cuerpo bajo A', resumen: '5 Niveles + Planta Baja', nivelesCount: 6 },
  { id: 'Cuerpo bajo B', resumen: '7 Niveles + Planta Baja', nivelesCount: 8 },
  { id: 'Cuerpo bajo C', resumen: '7 Niveles + Planta Baja', nivelesCount: 8 },
  { id: 'Complejo de Sótanos', resumen: '5 Niveles Subterráneos', nivelesCount: 5 },
];

export const TIPOS_ALARMA: TipoAlarma[] = [
  'Fuego / Humo',
  'Intrusión / Acceso',
  'Técnica / Avería',
  'Médica / Evacuación',
  'Falsa Alarma',
];

export const TIPOS_SENSOR: TipoSensorPortatil[] = [
  'Multigas / CO',
  'Óptico de Humo',
  'Térmico / IR',
  'Detector de Llama',
  'Estación Manual Portátil',
];

export const SECTORES_EQUIPO: SectorEquipo[] = [
  'Torre 1',
  'Torre 2',
  'Cuerpo bajo A',
  'Cuerpo bajo B',
  'Cuerpo bajo C',
  'Complejo de Sótanos',
  'Ronda General',
];

// Sincronizado con firebase-blueprint.json
export const VALIDATION_LIMITS = {
  incidentCodeMax: 32,
  ownerNameMax: 120,
  nivelMax: 40,
  ubicacionEspecificaMax: 160,
  dispositivoIdMax: 64,
  lecturaSensorMax: 120,
  causaDetalleMax: 500,
  observacionesMax: 2000,
  maxImagesPerIncident: 6,
  photoDataUrlMax: 180000,
  photoNotaMax: 500,
  deviceCodeMax: 40,
  deviceNameMax: 100,
  fechaHoraPattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface IncidentRecord {
  id: string;
  incidentCode: string;
  ownerId: string;
  ownerName: string;
  fechaHora: string;
  tipo: TipoAlarma;
  edificio: EdificioSector;
  nivel: string;
  ubicacionEspecifica?: string;
  dispositivoId?: string;
  lecturaSensor?: string;
  causaDetectada: boolean;
  causaDetalle?: string;
  problemaSistema?: boolean;
  problemaSistemaDetalle?: string;
  comunicadoCorrecto: boolean;
  comunicadoDetalle?: string;
  incumplimientoProcedimiento: boolean;
  incumplimientoDetalle?: string;
  observaciones: string;
  estado: EstadoIncidente;
  imageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IncidentPhotoRecord {
  id: string;
  ownerId: string;
  incidentId: string;
  dataUrl: string;
  fileName: string;
  nota?: string;
  createdAt?: unknown;
}

export interface PortableDeviceRecord {
  id: string;
  deviceCode: string;
  ownerId: string;
  nombre: string;
  tipoSensor: TipoSensorPortatil;
  sectorAsignado: SectorEquipo;
  estadoEquipo: EstadoEquipo;
  bateriaPct: number;
  ultimaCalibracion?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IncidentDraft {
  fechaHora: string;
  tipo: TipoAlarma;
  edificio: EdificioSector | '';
  nivel: string;
  ubicacionEspecifica: string;
  dispositivoId: string;
  lecturaSensor: string;
  causaDetectada: boolean;
  causaDetalle: string;
  problemaSistema: boolean;
  problemaSistemaDetalle: string;
  comunicadoCorrecto: boolean;
  comunicadoDetalle: string;
  incumplimientoProcedimiento: boolean;
  incumplimientoDetalle: string;
  observaciones: string;
}

export interface PendingImage {
  id: string;
  fileName: string;
  dataUrl: string;
  nota: string;
}

export interface DeviceDraft {
  deviceCode: string;
  nombre: string;
  tipoSensor: TipoSensorPortatil;
  sectorAsignado: SectorEquipo;
  estadoEquipo: EstadoEquipo;
  bateriaPct: number;
  ultimaCalibracion: string;
}
