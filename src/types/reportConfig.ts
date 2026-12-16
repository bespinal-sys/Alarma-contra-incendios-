export interface ReportHeaderConfig {
  supervisionNombre: string;
  supervisionCorreo: string;
  supervisionCelular: string;
  doihNombre: string;
  doihCorreo: string;
  doihCelular: string;
  logoIzquierdo: string;
  logoCentro: string;
  logoDerecho: string;
}

const STORAGE_KEY = 'centroCivico_reportConfig_v1';

export const DEFAULT_REPORT_CONFIG: ReportHeaderConfig = {
  supervisionNombre: '',
  supervisionCorreo: '',
  supervisionCelular: '',
  doihNombre: '',
  doihCorreo: '',
  doihCelular: '',
  logoIzquierdo: '',
  logoCentro: '',
  logoDerecho: '',
};

export function loadReportConfig(): ReportHeaderConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_REPORT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ReportHeaderConfig>;
    return { ...DEFAULT_REPORT_CONFIG, ...parsed };
  } catch {
    return { ...DEFAULT_REPORT_CONFIG };
  }
}

export function saveReportConfig(config: ReportHeaderConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignorar error si supera cuota de localStorage
  }
}
