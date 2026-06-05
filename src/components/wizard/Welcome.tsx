interface Props {
  onStart: () => void;
}

export default function Welcome({ onStart }: Props) {
  return (
    <div className="wizard-page">
      <div className="wizard-hero">
        <div className="logo-circle">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="32" r="30" fill="#4F46E5" opacity="0.1" />
            <circle cx="32" cy="32" r="22" fill="#4F46E5" opacity="0.2" />
            <path d="M24 22 L42 32 L24 42Z" fill="#4F46E5" />
          </svg>
        </div>
        <h1 className="hero-title">小雅管家</h1>
        <p className="hero-subtitle">一键搭建你的私人影视库</p>
        <p className="hero-desc">
          只需几步简单配置，即可将海量影视资源汇聚到你的电脑中，<br />
          支持电视、手机、平板多端观看。
        </p>
      </div>

      <div className="feature-cards">
        <div className="feature-card">
          <div className="feature-icon">🎬</div>
          <h3>海量资源</h3>
          <p>聚合多个云盘资源，一站式浏览</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">📺</div>
          <h3>多端观看</h3>
          <p>电视、手机、平板随时看</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">⚡</div>
          <h3>超低功耗</h3>
          <p>24 小时运行，电费几乎为零</p>
        </div>
      </div>

      <button className="btn btn-primary btn-lg" onClick={onStart}>
        开始配置
      </button>
    </div>
  );
}
