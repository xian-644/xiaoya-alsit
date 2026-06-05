import type { MonitorEvent, ServiceInfo } from '../../types';

interface Props {
  monitor: MonitorEvent | null;
  serviceInfo: ServiceInfo | null;
}

export default function StatusCard({ monitor, serviceInfo }: Props) {
  // 根据监控事件判断状态
  const getStatus = () => {
    if (!monitor) return { color: 'gray', text: '检测中...', icon: '⏳' };
    if (!monitor.docker_running) return { color: 'red', text: 'Docker 未运行', icon: '🔴' };
    if (!monitor.container_running) return { color: 'red', text: '服务已停止', icon: '🔴' };
    if (!monitor.service_healthy) return { color: 'yellow', text: '服务启动中...', icon: '🟡' };
    if (monitor.token_expired) return { color: 'yellow', text: '登录已过期', icon: '🟡' };
    return { color: 'green', text: '服务运行中', icon: '🟢' };
  };

  const status = getStatus();

  return (
    <div className={`status-hero status-${status.color}`}>
      <div className="status-hero-left">
        <div className={`status-indicator ${status.color}`}>
          <div className="pulse-ring" />
          <div className="status-dot-large" />
        </div>
        <div className="status-text">
          <h2>{status.text}</h2>
          <p>{monitor?.message || '正在检测服务状态...'}</p>
        </div>
      </div>
    </div>
  );
}
