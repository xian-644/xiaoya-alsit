import { useState } from 'react';
import { invokeCmd } from '../../hooks/useTauri';
import type { ServiceInfo, MonitorEvent } from '../../types';
import StatusCard from './StatusCard';
import QuickActions from './QuickActions';
import LogViewer from './LogViewer';

interface Props {
  serviceInfo: ServiceInfo | null;
  monitor: MonitorEvent | null;
  onRestart: () => void;
  onUpdate: () => void;
  onRelogin: () => void;
  onReinstall: () => void;
}

export default function Dashboard({ serviceInfo, monitor, onRestart, onUpdate, onRelogin, onReinstall }: Props) {
  const [showLogs, setShowLogs] = useState(false);

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url).catch(() => {});
  };

  const handleOpenBrowser = (url: string) => {
    invokeCmd('cmd_open_url', { url }).catch(() => {
      window.open(url, '_blank');
    });
  };

  return (
    <div className="dashboard">
      {/* 状态卡片 */}
      <StatusCard monitor={monitor} serviceInfo={serviceInfo} />

      {/* 访问地址区域 */}
      {serviceInfo && (
        <div className="section-card">
          <h3 className="section-title">访问地址</h3>
          <div className="url-list">
            <div className="url-row">
              <span className="url-label">本机访问</span>
              <code className="url-value">{serviceInfo.local_url}</code>
              <button className="btn-icon" title="复制" onClick={() => handleCopyUrl(serviceInfo.local_url)}>
                📋
              </button>
              <button className="btn-icon" title="打开" onClick={() => handleOpenBrowser(serviceInfo.local_url)}>
                🔗
              </button>
            </div>
            <div className="url-row">
              <span className="url-label">局域网访问</span>
              <code className="url-value">{serviceInfo.lan_url}</code>
              <button className="btn-icon" title="复制" onClick={() => handleCopyUrl(serviceInfo.lan_url)}>
                📋
              </button>
            </div>
            <div className="url-row">
              <span className="url-label">WebDAV</span>
              <code className="url-value">{serviceInfo.webdav_url}</code>
              <button className="btn-icon" title="复制" onClick={() => handleCopyUrl(serviceInfo.webdav_url)}>
                📋
              </button>
            </div>
          </div>
          <div className="webdav-info">
            <span>WebDAV 用户名：<code>{serviceInfo.webdav_user}</code></span>
            <span>密码：<code>{serviceInfo.webdav_pass}</code></span>
          </div>
        </div>
      )}

      {/* 快捷操作 */}
      <QuickActions onRestart={onRestart} onUpdate={onUpdate} onRelogin={onRelogin} onReinstall={onReinstall} />

      {/* 电视观看指南 */}
      <div className="section-card tv-guide">
        <h3 className="section-title">📺 在电视上观看</h3>
        <p>在电视上安装 <strong>Infuse</strong> 或 <strong>VidHub</strong>，添加 WebDAV 服务器：</p>
        <ol>
          <li>地址填写上方的 WebDAV 地址</li>
          <li>用户名和密码填写上方信息</li>
          <li>连接后即可看到海报墙影视库</li>
        </ol>
      </div>

      {/* 日志查看器 */}
      <div className="section-card">
        <button className="btn btn-ghost btn-full" onClick={() => setShowLogs(!showLogs)}>
          {showLogs ? '收起日志 ▲' : '查看运行日志 ▼'}
        </button>
        {showLogs && <LogViewer />}
      </div>
    </div>
  );
}
