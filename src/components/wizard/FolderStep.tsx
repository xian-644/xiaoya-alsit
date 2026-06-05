import { useState, useEffect, useMemo } from 'react';
import { invokeCmd } from '../../hooks/useTauri';

interface Props {
  onComplete: (folderId: string) => void;
}

function validateFolderId(id: string): { valid: boolean; error: string } {
  const t = id.trim();
  if (!t) return { valid: false, error: '' };
  if (!/^[a-fA-F0-9]+$/.test(t)) {
    return { valid: false, error: '文件夹 ID 只能包含数字和字母 a-f（十六进制）。请从阿里云盘网页版地址栏中 /folder/ 后面复制。' };
  }
  if (t.length < 20) {
    return { valid: false, error: `文件夹 ID 太短（当前 ${t.length} 位），通常为 40 位十六进制字符串。请确认复制了完整内容。` };
  }
  return { valid: true, error: '' };
}

export default function FolderStep({ onComplete }: Props) {
  const [folderName, setFolderName] = useState('小雅转存');
  const [folderId, setFolderId] = useState('');

  useEffect(() => {
    invokeCmd<string>('cmd_get_default_folder_name')
      .then(name => setFolderName(name))
      .catch(() => {});
  }, []);

  const folderIdValidation = useMemo(
    () => validateFolderId(folderId),
    [folderId],
  );

  const canProceed = folderIdValidation.valid;

  const handleComplete = () => {
    onComplete(folderId.trim());
  };

  return (
    <div className="wizard-page">
      <div className="step-header">
        <span className="step-badge">第 3 步</span>
        <h2>设置转存文件夹</h2>
        <p className="step-desc">影视资源会存放在你的云盘文件夹中</p>
      </div>

      <div className="folder-section">
        <div className="folder-input-section">
          <p className="folder-intro">
            请在阿里云盘中创建一个名为「<strong>{folderName}</strong>」的文件夹，然后将其 ID 填入下方。
          </p>

          <div className="manual-input">
            <label>文件夹 ID：</label>
            <input
              className={`input-text ${folderId && !folderIdValidation.valid ? 'input-error' : ''}`}
              placeholder="如 6a2143933171933a04ea43cfbf4ad073dbc7306a"
              value={folderId}
              onChange={e => setFolderId(e.target.value)}
            />
            {folderId && !folderIdValidation.valid && (
              <span className="token-err">{folderIdValidation.error}</span>
            )}
            {folderId && folderIdValidation.valid && (
              <span className="token-ok">格式正确</span>
            )}
            <p className="field-hint">
              打开 <a href="https://www.alipan.com" target="_blank">阿里云盘网页版</a>，
              进入目标文件夹，浏览器地址栏 <code>/folder/</code> 后面的 <strong>十六进制字符串</strong>即为 ID
            </p>
          </div>

          <div className="folder-howto">
            <details>
              <summary>如何获取文件夹 ID？</summary>
              <ol className="folder-howto-steps">
                <li>打开 <a href="https://www.alipan.com" target="_blank">阿里云盘网页版</a> 并登录</li>
                <li>创建一个新文件夹（建议命名为「{folderName}」）</li>
                <li>点击进入该文件夹</li>
                <li>复制浏览器地址栏中 <code>/folder/</code> 后面的那一串字符（通常是 40 位，包含数字和字母 a-f）</li>
                <li>粘贴到上方输入框</li>
              </ol>
            </details>
          </div>
        </div>
      </div>

      <button
        className="btn btn-primary btn-lg"
        onClick={handleComplete}
        disabled={!canProceed}
      >
        下一步
      </button>
    </div>
  );
}
