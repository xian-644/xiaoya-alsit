import { useState, useEffect } from 'react';
import { invokeCmd, useMonitorEvent, useAlertEvent } from './hooks/useTauri';
import type { AppStep, MonitorEvent, AlertEvent, ServiceInfo, DockerStatus } from './types';

import Welcome from './components/wizard/Welcome';
import DockerCheck from './components/wizard/DockerCheck';
import LoginStep from './components/wizard/LoginStep';
import FolderStep from './components/wizard/FolderStep';
import Launching from './components/wizard/Launching';
import Dashboard from './components/dashboard/Dashboard';

export default function App() {
  const [step, setStep] = useState<AppStep>('welcome');
  const [dockerStatus, setDockerStatus] = useState<DockerStatus | null>(null);
  const [serviceInfo, setServiceInfo] = useState<ServiceInfo | null>(null);
  const [monitor, setMonitor] = useState<MonitorEvent | null>(null);
  const [alert, setAlert] = useState<AlertEvent | null>(null);
  const [launchProgress, setLaunchProgress] = useState('');

  // ── 应用启动时检查是否已有配置 ──
  useEffect(() => {
    (async () => {
      try {
        const tokenStatus = await invokeCmd<any>('cmd_get_token_status');
        const dockerSt = await invokeCmd<DockerStatus>('cmd_check_docker');
        setDockerStatus(dockerSt);

        if (tokenStatus.has_tokens && dockerSt.running) {
          // 已有配置且 Docker 运行中，直接进面板
          try {
            const svcInfo = await invokeCmd<ServiceInfo>('cmd_get_service_info');
            setServiceInfo(svcInfo);
          } catch { /* 服务可能未启动 */ }
          setStep('dashboard');
          invokeCmd('cmd_start_monitor').catch(() => {});
        } else if (tokenStatus.has_tokens) {
          // 有配置但 Docker 未运行
          setStep('docker-check');
        } else {
          // 全新安装
          setStep('welcome');
        }
      } catch {
        // Tauri 环境不可用（开发模式下），默认走欢迎页
        setStep('welcome');
      }
    })();
  }, []);

  // ── 后台监控事件 ──
  useMonitorEvent((event: MonitorEvent) => {
    setMonitor(event);
  });

  useAlertEvent((event: AlertEvent) => {
    setAlert(event);
    // 8 秒后自动消失
    setTimeout(() => setAlert(null), 8000);
  });

  // ── 各步骤的处理函数 ──
  const handleStartSetup = () => setStep('docker-check');

  const handleDockerReady = async (status: DockerStatus) => {
    setDockerStatus(status);
    if (status.running) {
      setStep('login');
    }
  };

  const handleLoginComplete = async (refreshToken: string, openToken: string) => {
    await invokeCmd('cmd_save_tokens', {
      refreshToken,
      openToken,
      folderId: '',
    });
    setStep('folder');
  };

  const handleFolderComplete = async (folderId: string) => {
    await invokeCmd('cmd_save_tokens', {
      refreshToken: '', // 保留已有的
      openToken: '',
      folderId,
    });
    setStep('launching');
    await handleLaunch();
  };

  const handleLaunch = async () => {
    setLaunchProgress('正在下载镜像（首次可能需要几分钟）...');
    try {
      const info = await invokeCmd<ServiceInfo>('cmd_start_service');
      setServiceInfo(info);
      setLaunchProgress('服务启动成功！');
      // 启动后台监控
      invokeCmd('cmd_start_monitor').catch(() => {});
      setTimeout(() => setStep('dashboard'), 1500);
    } catch (err: any) {
      const msg = String(err);
      // 如果是因为缺少 token，自动跳回登录步骤
      if (msg.includes('请先完成登录') || msg.includes('Refresh Token') || msg.includes('Open Token')) {
        setStep('login');
        return;
      }
      // 如果缺少文件夹 ID，自动跳回文件夹设置步骤
      if (msg.includes('文件夹 ID') || msg.includes('转存文件夹')) {
        setStep('folder');
        return;
      }
      setLaunchProgress(`启动失败: ${err}`);
    }
  };

  const handleRestart = async () => {
    setAlert(null);
    try {
      const info = await invokeCmd<ServiceInfo>('cmd_restart_service');
      setServiceInfo(info);
    } catch (err: any) {
      setAlert({ type: 'container_exited', message: `重启失败: ${err}` });
    }
  };

  const handleUpdate = async () => {
    setAlert(null);
    try {
      const info = await invokeCmd<ServiceInfo>('cmd_update_service');
      setServiceInfo(info);
    } catch (err: any) {
      setAlert({ type: 'container_exited', message: `更新失败: ${err}` });
    }
  };

  const handleReinstall = async () => {
    setAlert(null);
    setStep('launching');
    setLaunchProgress('正在重新安装小雅容器（清理旧容器 → 拉取镜像 → 重建容器）...');
    try {
      const info = await invokeCmd<ServiceInfo>('cmd_reinstall_service');
      setServiceInfo(info);
      setLaunchProgress('重新安装成功！');
      invokeCmd('cmd_start_monitor').catch(() => {});
      setTimeout(() => setStep('dashboard'), 1500);
    } catch (err: any) {
      setLaunchProgress(`重新安装失败: ${err}`);
    }
  };

  const handleRelogin = () => {
    setAlert(null);
    setStep('login');
  };

  const handleDismissAlert = () => setAlert(null);

  // ── 渲染当前步骤 ──
  return (
    <div className="app">
      {/* 顶部通知条 */}
      {alert && (
        <div className={`alert-bar alert-${alert.type}`}>
          <span className="alert-icon">⚠</span>
          <span className="alert-text">{alert.message}</span>
          <div className="alert-actions">
            {alert.type === 'token_expired' && (
              <button className="btn-sm btn-primary" onClick={handleRelogin}>重新登录</button>
            )}
            {alert.type === 'container_exited' && (
              <button className="btn-sm btn-primary" onClick={handleRestart}>一键重启</button>
            )}
            {alert.type === 'docker_down' && (
              <button className="btn-sm btn-primary" onClick={() => invokeCmd('cmd_launch_docker')}>
                启动 Docker
              </button>
            )}
            <button className="btn-sm btn-ghost" onClick={handleDismissAlert}>忽略</button>
          </div>
        </div>
      )}

      {/* 主内容区 */}
      <div className="main-content">
        {step === 'welcome' && (
          <Welcome onStart={handleStartSetup} />
        )}
        {step === 'docker-check' && (
          <DockerCheck onReady={handleDockerReady} />
        )}
        {step === 'login' && (
          <LoginStep onComplete={handleLoginComplete} />
        )}
        {step === 'folder' && (
          <FolderStep onComplete={handleFolderComplete} />
        )}
        {step === 'launching' && (
          <Launching progress={launchProgress} onRetry={handleLaunch} onGoToLogin={() => setStep('login')} />
        )}
        {step === 'dashboard' && (
          <Dashboard
            serviceInfo={serviceInfo}
            monitor={monitor}
            onRestart={handleRestart}
            onUpdate={handleUpdate}
            onRelogin={handleRelogin}
            onReinstall={handleReinstall}
          />
        )}
      </div>
    </div>
  );
}
