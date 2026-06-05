import { useState, useEffect } from 'react';
import { invokeCmd } from '../../hooks/useTauri';

export default function LogViewer() {
  const [logs, setLogs] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const result = await invokeCmd<string>('cmd_get_logs', { lines: 80 });
      setLogs(result);
    } catch (err: any) {
      setLogs(`获取日志失败: ${err}`);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLogs();
    // 每 10 秒自动刷新
    const timer = setInterval(fetchLogs, 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="log-viewer">
      <div className="log-header">
        <span>运行日志（最近 80 行）</span>
        <button className="btn-sm btn-ghost" onClick={fetchLogs}>
          {loading ? '刷新中...' : '刷新'}
        </button>
      </div>
      <pre className="log-content">
        {loading && !logs ? '加载中...' : logs || '暂无日志'}
      </pre>
    </div>
  );
}
