// ──────── 与 Rust 后端对应的类型定义 ────────

export interface DockerStatus {
  installed: boolean;
  running: boolean;
  message: string;
}

export interface ContainerInfo {
  running: boolean;
  status: string;
  started_at: string;
  image: string;
  port: number;
}

export interface ServiceInfo {
  local_url: string;
  lan_url: string;
  webdav_url: string;
  webdav_user: string;
  webdav_pass: string;
}

export interface TokenStatus {
  has_tokens: boolean;
  refresh_token_preview: string;
  open_token_preview: string;
  folder_id: string;
  folder_name: string;
}

export interface MonitorEvent {
  docker_running: boolean;
  container_running: boolean;
  service_healthy: boolean;
  token_expired: boolean;
  message: string;
}

export interface AlertEvent {
  type: 'token_expired' | 'container_exited' | 'docker_down';
  message: string;
}

// ──────── 前端应用状态 ────────

export type AppStep =
  | 'welcome'
  | 'docker-check'
  | 'login'
  | 'folder'
  | 'launching'
  | 'dashboard';

export interface AppState {
  step: AppStep;
  dockerStatus: DockerStatus | null;
  serviceInfo: ServiceInfo | null;
  monitorEvent: MonitorEvent | null;
  alert: AlertEvent | null;
  isProcessing: boolean;
  launchProgress: string;
  logs: string;
}
