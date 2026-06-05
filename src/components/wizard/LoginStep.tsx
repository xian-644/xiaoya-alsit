import { useState, useMemo } from 'react';
import { invokeCmd } from '../../hooks/useTauri';

interface Props {
  onComplete: (refreshToken: string, openToken: string) => void;
}

/**
 * 阿里云盘 refresh_token 获取地址
 * 32 位字母数字混合字符串，非 JWT 格式
 */
const REFRESH_TOKEN_URL = 'https://aliyuntoken.vercel.app/';

/**
 * 阿里云盘 Open API Token 获取地址
 */
const OPEN_TOKEN_URL = 'https://opentoken.xiaoya.pro/';

/** 小雅官方安装脚本（备用方案） */
const INSTALL_SCRIPT =
  'bash -c "$(curl --insecure -fsSL https://ddsrem.com/xiaoya_install.sh)"';

// ──────────────── Token 校验 ────────────────

interface TokenValidation {
  valid: boolean;
  error: string;
}

/** 校验 refresh_token：必须是 32 位字母数字，不能是 JWT */
function validateRefreshToken(token: string): TokenValidation {
  const t = token.trim();
  if (!t) return { valid: false, error: '' };

  if (t.startsWith('eyJ')) {
    return {
      valid: false,
      error: '这是 JWT 格式的 access_token，不是 refresh_token。请点击「获取授权码」按钮重新扫码获取 32 位字符串。',
    };
  }

  if (t.length !== 32) {
    return {
      valid: false,
      error: `长度不正确（当前 ${t.length} 位，需要 32 位）。请确认复制了完整内容，不要漏掉或多余字符。`,
    };
  }

  if (!/^[a-zA-Z0-9]+$/.test(t)) {
    return {
      valid: false,
      error: '包含非法字符。refresh_token 只能由字母和数字组成，请检查是否混入了空格或特殊符号。',
    };
  }

  return { valid: true, error: '' };
}

/** 校验 open_token：从 alist 页面获取，通常是 JWT 格式（eyJ 开头），长度至少 32 位 */
function validateOpenToken(token: string): TokenValidation {
  const t = token.trim();
  if (!t) return { valid: false, error: '' };

  if (t.length < 32) {
    return {
      valid: false,
      error: `长度太短（当前 ${t.length} 位，至少需要 32 位）。请确认复制了完整的 Open Token，不要漏掉字符。`,
    };
  }

  return { valid: true, error: '' };
}

// ──────────────── 组件 ────────────────

export default function LoginStep({ onComplete }: Props) {
  const [refreshToken, setRefreshToken] = useState('');
  const [openToken, setOpenToken] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);

  // 实时校验
  const refreshValidation = useMemo(
    () => validateRefreshToken(refreshToken),
    [refreshToken],
  );
  const openValidation = useMemo(
    () => validateOpenToken(openToken),
    [openToken],
  );

  const bothValid =
    refreshValidation.valid && openValidation.valid;

  const openUrl = (url: string) => {
    invokeCmd('cmd_open_url', { url }).catch(() => {
      window.open(url, '_blank');
    });
  };

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_SCRIPT);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = INSTALL_SCRIPT;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    }
  };

  const handleSave = async () => {
    if (!bothValid) return;
    setSaving(true);
    setSaveError('');
    try {
      await invokeCmd('cmd_save_tokens', {
        refreshToken: refreshToken.trim(),
        openToken: openToken.trim(),
        folderId: '',
      });
      onComplete(refreshToken.trim(), openToken.trim());
    } catch (err: any) {
      setSaveError(String(err));
    }
    setSaving(false);
  };

  return (
    <div className="wizard-page">
      <div className="step-header">
        <span className="step-badge">第 2 步</span>
        <h2>登录你的阿里云盘</h2>
        <p className="step-desc">
          需要两个不同的授权码，请分别获取后粘贴到下方
        </p>
      </div>

      {/* ══════ 重要提示 ══════ */}
      <div className="auth-warning">
        <span className="warning-icon">!</span>
        <div>
          <strong>Token 格式说明（非常重要）</strong>
          <p>
            refresh_token 是 <strong>32 位字母数字</strong>字符串，不是 JWT（不以 <code>eyJ</code> 开头）。
            如果之前配置后出现「failed to refresh token」错误，说明粘贴了错误的 token 格式。
          </p>
        </div>
      </div>

      <div className="auth-steps">
        {/* ══════ 步骤 1：Refresh Token ══════ */}
        <div className={`auth-step-card ${refreshValidation.valid ? 'completed' : ''}`}>
          <div className="step-card-header">
            <span className="step-card-num">
              {refreshValidation.valid ? '\u2713' : '1'}
            </span>
            <div>
              <h3>Refresh Token（32位）</h3>
              <p>写入 mytoken.txt — 阿里云盘基础访问权限</p>
            </div>
          </div>

          <div className="step-card-body">
            <div className="auth-action-row">
              <button
                className="btn btn-outline"
                onClick={() => openUrl(REFRESH_TOKEN_URL)}
              >
                打开授权页面获取
              </button>
              <span className="auth-url-label">{REFRESH_TOKEN_URL}</span>
            </div>

            <ol className="auth-instructions">
              <li>点击上方按钮，在浏览器中打开授权页面</li>
              <li>用<strong>阿里云盘手机 App</strong>扫描页面上的二维码</li>
              <li>确认授权后，页面会显示一串 <strong>32 位</strong>字符串</li>
              <li>将完整字符串复制粘贴到下方输入框</li>
            </ol>

            <div className="token-input-wrapper">
              <textarea
                className={`input-textarea ${refreshToken && !refreshValidation.valid ? 'input-error' : ''}`}
                placeholder="在此粘贴 32 位 refresh_token..."
                value={refreshToken}
                onChange={e => setRefreshToken(e.target.value)}
                rows={2}
              />
              {refreshToken && refreshValidation.valid && (
                <span className="token-ok">格式正确</span>
              )}
              {refreshToken && !refreshValidation.valid && (
                <span className="token-err">{refreshValidation.error}</span>
              )}
              <div className="field-hint">
                当前 {refreshToken.trim().length} 位 / 需要 32 位
              </div>
            </div>

            <div className="token-example-hint">
              正确格式示例（仅供参考）：<code>5b9d2a8e7f1c4a3d6b9e0f2c8a5d7e3f</code>
            </div>
          </div>
        </div>

        {/* ══════ 步骤 2：Open Token ══════ */}
        <div className={`auth-step-card ${openValidation.valid ? 'completed' : ''}`}>
          <div className="step-card-header">
            <span className="step-card-num">
              {openValidation.valid ? '\u2713' : '2'}
            </span>
            <div>
              <h3>Open Token（开放平台授权码）</h3>
              <p>写入 myopentoken.txt — 阿里云盘 Open API 文件转存</p>
            </div>
          </div>

          <div className="step-card-body">
            <div className="auth-action-row">
              <button
                className="btn btn-outline"
                onClick={() => openUrl(OPEN_TOKEN_URL)}
              >
                打开授权页面获取
              </button>
              <span className="auth-url-label">{OPEN_TOKEN_URL}</span>
            </div>

            <ol className="auth-instructions">
              <li>点击上方按钮，在浏览器中打开开放平台授权页面</li>
              <li>扫码或登录你的阿里云盘账号，完成授权</li>
              <li>页面会显示 Open Token（通常以 eyJ 开头的 JWT 格式），复制全部内容粘贴到下方输入框</li>
            </ol>

            <textarea
              className={`input-textarea ${openToken && !openValidation.valid ? 'input-error' : ''}`}
              placeholder="在此粘贴 Open Token..."
              value={openToken}
              onChange={e => setOpenToken(e.target.value)}
              rows={2}
            />
            {openToken && openValidation.valid && (
              <span className="token-ok">格式正确</span>
            )}
            {openToken && !openValidation.valid && (
              <span className="token-err">{openValidation.error}</span>
            )}

            {/* ── 安装脚本备用方案 ── */}
            <div className="script-fallback-box">
              <div className="script-fallback-title">
                备用方式：通过安装脚本获取两个 Token
              </div>
              <p className="script-fallback-desc">
                终端中运行下方命令，选 <strong>1</strong> <strong>5</strong> <strong>4</strong>，扫码后同时获取两个 token：
              </p>
              <div className="script-cmd-row">
                <code className="script-cmd-text">{INSTALL_SCRIPT}</code>
                <button
                  className={`btn btn-sm ${copiedScript ? 'btn-success' : 'btn-outline'}`}
                  onClick={copyScript}
                >
                  {copiedScript ? '已复制' : '复制'}
                </button>
              </div>
              <p className="script-fallback-hint">
                仅支持 Linux/macOS 终端。Windows 用户请在 WSL 中运行，或使用上方网页方式。
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ══════ 保存错误 ══════ */}
      {saveError && (
        <div className="error-hint-panel">
          <div className="error-hint-title">保存失败</div>
          <ul className="error-hint-tips">
            <li>{saveError}</li>
          </ul>
        </div>
      )}

      {/* ══════ FAQ ══════ */}
      <details className="auth-faq">
        <summary>遇到问题？点击查看解决方案</summary>
        <div className="faq-content">
          <div className="faq-item">
            <strong>提示 "failed to refresh token"</strong>
            <p>
              mytoken.txt 中 token 格式不对或已过期。refresh_token 必须是 <strong>32 位字母数字</strong>，
              不能是 JWT（eyJ 开头）。请删除旧 token 并重新获取。
            </p>
          </div>
          <div className="faq-item">
            <strong>如何区分 refresh_token 和 access_token？</strong>
            <p>
              <strong>refresh_token</strong>：32 位纯字母数字，如 <code>5b9d2a8e7f1c...</code>，
              有效期约 14 天，用于自动续期。<br />
              <strong>access_token</strong>：JWT 格式（eyJ 开头），很长，有效期仅 2 小时，
              不需要手动填写，系统自动管理。
            </p>
          </div>
          <div className="faq-item">
            <strong>两个网页都打不开怎么办？</strong>
            <p>
              使用「备用方式」中的安装脚本，或尝试更换网络环境（部分网页可能需要 IPv6）。
            </p>
          </div>
        </div>
      </details>

      <button
        className="btn btn-primary btn-lg"
        onClick={handleSave}
        disabled={!bothValid || saving}
      >
        {saving ? '保存中...' : '下一步'}
      </button>
    </div>
  );
}
