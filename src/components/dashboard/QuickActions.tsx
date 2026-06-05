import { useState } from 'react';

interface Props {
  onRestart: () => void;
  onUpdate: () => void;
  onRelogin: () => void;
  onReinstall: () => void;
}

export default function QuickActions({ onRestart, onUpdate, onRelogin, onReinstall }: Props) {
  const [restarting, setRestarting] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [reinstalling, setReinstalling] = useState(false);

  const handleRestart = async () => {
    setRestarting(true);
    try {
      await onRestart();
    } finally {
      setRestarting(false);
    }
  };

  const handleUpdate = async () => {
    setUpdating(true);
    try {
      await onUpdate();
    } finally {
      setUpdating(false);
    }
  };

  const handleReinstall = async () => {
    const confirmed = window.confirm(
      '确定要重新安装小雅容器吗？\n\n' +
      '此操作会：\n' +
      '1. 停止并删除当前容器\n' +
      '2. 拉取最新镜像\n' +
      '3. 使用正确参数重新创建容器\n\n' +
      '你的账号配置（Token）不会丢失。'
    );
    if (!confirmed) return;

    setReinstalling(true);
    try {
      await onReinstall();
    } finally {
      setReinstalling(false);
    }
  };

  return (
    <div className="section-card">
      <h3 className="section-title">快捷操作</h3>
      <div className="action-grid">
        <button
          className="action-btn"
          onClick={handleRestart}
          disabled={restarting}
        >
          <div className="action-icon">🔄</div>
          <div className="action-text">
            <strong>{restarting ? '重启中...' : '重启服务'}</strong>
            <p>服务异常时使用</p>
          </div>
        </button>

        <button
          className="action-btn"
          onClick={handleUpdate}
          disabled={updating}
        >
          <div className="action-icon">⬆️</div>
          <div className="action-text">
            <strong>{updating ? '更新中...' : '更新到最新版'}</strong>
            <p>获取最新的影视资源</p>
          </div>
        </button>

        <button
          className="action-btn"
          onClick={onRelogin}
        >
          <div className="action-icon">🔑</div>
          <div className="action-text">
            <strong>重新登录</strong>
            <p>账号过期时重新授权</p>
          </div>
        </button>

        <button
          className="action-btn"
          onClick={handleReinstall}
          disabled={reinstalling}
        >
          <div className="action-icon">🔧</div>
          <div className="action-text">
            <strong>{reinstalling ? '重新安装中...' : '重新安装容器'}</strong>
            <p>容器异常时完整重装</p>
          </div>
        </button>
      </div>
    </div>
  );
}
