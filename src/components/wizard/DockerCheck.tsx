import { useState, useEffect } from 'react';
import { invokeCmd } from '../../hooks/useTauri';
import type { DockerStatus } from '../../types';

interface Props {
  onReady: (status: DockerStatus) => void;
}

export default function DockerCheck({ onReady }: Props) {
  const [status, setStatus] = useState<DockerStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [launching, setLaunching] = useState(false);

  const checkStatus = async () => {
    setChecking(true);
    try {
      const st = await invokeCmd<DockerStatus>('cmd_check_docker');
      setStatus(st);
      if (st.running) {
        onReady(st);
      }
    } catch (err: any) {
      setStatus({ installed: false, running: false, message: `检查失败: ${err}` });
    }
    setChecking(false);
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleLaunchDocker = async () => {
    setLaunching(true);
    try {
      await invokeCmd('cmd_launch_docker');
      // 等待 Docker Desktop 启动（轮询检测）
      const checkInterval = setInterval(async () => {
        try {
          const st = await invokeCmd<DockerStatus>('cmd_check_docker');
          setStatus(st);
          if (st.running) {
            clearInterval(checkInterval);
            setLaunching(false);
            onReady(st);
          }
        } catch { /* 继续等待 */ }
      }, 3000);
      // 60 秒超时
      setTimeout(() => {
        clearInterval(checkInterval);
        setLaunching(false);
      }, 60000);
    } catch {
      setLaunching(false);
    }
  };

  const getDockerDownloadUrl = () => {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('mac')) {
      return 'https://desktop.docker.com/mac/main/arm64/Docker.dmg';
    }
    return 'https://desktop.docker.com/win/main/amd64/Docker%20Desktop%20Installer.exe';
  };

  return (
    <div className="wizard-page">
      <div className="step-header">
        <span className="step-badge">第 1 步</span>
        <h2>准备运行环境</h2>
        <p className="step-desc">小雅管家需要一个运行环境来工作，我们来帮你准备好它</p>
      </div>

      {checking ? (
        <div className="status-check">
          <div className="spinner" />
          <p>正在检查运行环境...</p>
        </div>
      ) : status?.running ? (
        <div className="status-card status-ok">
          <span className="status-dot green" />
          <span>运行环境已就绪</span>
        </div>
      ) : status?.installed && !status?.running ? (
        <div className="docker-section">
          <div className="status-card status-warn">
            <span className="status-dot yellow" />
            <span>运行环境已安装，但尚未启动</span>
          </div>
          <button
            className="btn btn-primary"
            onClick={handleLaunchDocker}
            disabled={launching}
          >
            {launching ? (
              <><span className="spinner-sm" /> 正在启动，请稍候...</>
            ) : (
              '帮我启动'
            )}
          </button>
          <button className="btn btn-ghost" onClick={checkStatus}>
            我已手动启动，重新检测
          </button>
        </div>
      ) : (
        <div className="docker-section">
          <div className="status-card status-err">
            <span className="status-dot red" />
            <span>未检测到运行环境</span>
          </div>
          <div className="install-guide">
            <p>请按以下步骤安装 Docker Desktop：</p>
            <ol>
              <li>点击下方按钮下载安装包</li>
              <li>下载完成后，双击安装文件，按提示完成安装</li>
              <li>安装完成后，在启动台中打开 <strong>Docker Desktop</strong></li>
              <li>等待顶部菜单栏出现 🐳 鲸鱼图标</li>
              <li>回到本页面，点击"重新检测"</li>
            </ol>
          </div>
          <div className="btn-group">
            <button
              className="btn btn-primary"
              onClick={() => invokeCmd('cmd_open_url', { url: getDockerDownloadUrl() })}
            >
              下载安装包
            </button>
            <button className="btn btn-ghost" onClick={checkStatus}>
              重新检测
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
