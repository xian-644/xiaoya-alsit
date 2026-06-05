import { invokeCmd } from '../../hooks/useTauri';

interface Props {
  progress: string;
  onRetry?: () => void;
  onGoToLogin?: () => void;
}

/** 根据错误内容推断类型，给出可操作的建议 */
function getErrorHint(msg: string): { title: string; tips: string[] } {
  const lower = msg.toLowerCase();

  if (lower.includes('请先配置账号') || lower.includes('配置账号信息')) {
    return {
      title: '账号信息未配置',
      tips: [
        '容器需要阿里云盘授权才能启动',
        '请点击下方"去配置账号"按钮，完成扫码授权后重试',
      ],
    };
  }

  if (lower.includes('eof') || lower.includes('timeout') || lower.includes('connection')
      || lower.includes('reset') || lower.includes('refused') || lower.includes('dial tcp')) {
    return {
      title: '网络连接不稳定',
      tips: [
        '程序已自动尝试了多个镜像加速源，均未能成功',
        '可检查网络连接，或尝试使用科学上网工具后重试',
        '如已配置 Docker 镜像加速器，可点击“重试”再试一次',
      ],
    };
  }

  if (lower.includes('docker') && (lower.includes('not running') || lower.includes('未运行'))) {
    return {
      title: 'Docker 未就绪',
      tips: ['请先启动 Docker Desktop，等待菜单栏出现鲸鱼图标后，点击重试'],
    };
  }

  if (lower.includes('permission') || lower.includes('denied') || lower.includes('权限')) {
    return {
      title: '权限不足',
      tips: ['请以管理员身份运行本程序，或检查 Docker Desktop 是否以管理员权限运行'],
    };
  }

  if (lower.includes('manifest') || lower.includes('not found') || lower.includes('镜像不存在')) {
    return {
      title: '镜像资源异常',
      tips: ['目标镜像可能已下线或更名，请稍后重试，或联系小雅社区确认镜像地址'],
    };
  }

  return {
    title: '启动遇到问题',
    tips: [
      '可点击“重试”再试一次，程序会自动尝试多个镜像源',
      '若多次重试仍失败，请检查网络环境或查看 Docker Desktop 是否正常运行',
    ],
  };
}

export default function Launching({ progress, onRetry, onGoToLogin }: Props) {
  const steps = [
    { label: '准备运行环境', done: progress.includes('下载') || progress.includes('成功') },
    { label: '下载影视资源库', done: progress.includes('启动成功') },
    { label: '启动服务', done: progress.includes('启动成功') },
  ];

  const hasError = progress.includes('失败');
  const errorHint = hasError ? getErrorHint(progress) : null;
  const isTokenError = progress.includes('请先配置账号') || progress.includes('配置账号信息');

  return (
    <div className="wizard-page">
      <div className="step-header">
        <span className="step-badge">正在启动</span>
        <h2>{hasError ? '启动遇到问题' : '马上就好'}</h2>
        <p className="step-desc">
          {hasError
            ? '别担心，按下方提示操作即可解决'
            : '正在为你搭建影视库，首次启动需要下载一些文件，请耐心等待'}
        </p>
      </div>

      <div className="launch-progress">
        {steps.map((s, i) => (
          <div key={i} className={`progress-step ${s.done ? 'done' : ''}`}>
            <div className="progress-dot">
              {s.done ? (
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <circle cx="10" cy="10" r="9" fill="#10B981" />
                  <path d="M6 10 L9 13 L14 7" stroke="white" strokeWidth="2" fill="none" />
                </svg>
              ) : (
                <div className="dot-pending" />
              )}
            </div>
            <span className="progress-label">{s.label}</span>
          </div>
        ))}
      </div>

      <div className={`progress-message ${hasError ? 'error' : ''}`}>
        {hasError ? '✘' : <span className="spinner-sm" />}
        <span>{progress || '准备中...'}</span>
      </div>

      {/* 错误时显示建议和重试按钮 */}
      {hasError && errorHint && (
        <div className="error-hint-panel">
          <div className="error-hint-title">{errorHint.title}</div>
          <ul className="error-hint-tips">
            {errorHint.tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
          <div className="error-hint-actions">
            {isTokenError && onGoToLogin ? (
              <button className="btn btn-primary" onClick={onGoToLogin}>
                去配置账号
              </button>
            ) : (
              onRetry && (
                <button className="btn btn-primary" onClick={onRetry}>
                  重试
                </button>
              )
            )}
            <button
              className="btn btn-ghost"
              onClick={() => invokeCmd('cmd_launch_docker').catch(() => {})}
            >
              打开 Docker Desktop
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
