use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::docker;

const POLL_INTERVAL_SECS: u64 = 5;

#[derive(Debug, Clone, Serialize)]
pub struct MonitorEvent {
    pub docker_running: bool,
    pub container_running: bool,
    pub service_healthy: bool,
    pub token_expired: bool,
    pub message: String,
}

static MONITOR_STARTED: AtomicBool = AtomicBool::new(false);

/// 启动后台监控线程
pub fn start_monitor(app: AppHandle, _data_dir: String) {
    // 防止重复启动
    if MONITOR_STARTED
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }

    std::thread::spawn(move || {
        // 告警去重状态
        let mut last_alert_type: Option<String> = None;

        loop {
            let docker_running = docker::check_docker_running();
            let container_running = if docker_running {
                docker::is_container_running()
            } else {
                false
            };
            let service_healthy = if container_running {
                docker::check_service_health()
            } else {
                false
            };
            let token_expired = if container_running {
                docker::check_token_expired()
            } else {
                false
            };

            let message = if !docker_running {
                "Docker 未运行，请启动 Docker Desktop".into()
            } else if !container_running {
                "小雅容器未运行".into()
            } else if !service_healthy {
                "容器运行中，服务正在启动...".into()
            } else if token_expired {
                "检测到账号授权已过期，请重新登录".into()
            } else {
                "一切正常，服务运行中".into()
            };

            let event = MonitorEvent {
                docker_running,
                container_running,
                service_healthy,
                token_expired,
                message,
            };

            let _ = app.emit("monitor-update", &event);

            // 告警去重：只有告警类型变化时才发射 alert 事件
            let current_alert = if token_expired {
                Some("token_expired".to_string())
            } else if !docker_running {
                Some("docker_down".to_string())
            } else if docker_running && !container_running {
                Some("container_exited".to_string())
            } else {
                None
            };

            if current_alert != last_alert_type {
                match current_alert.as_deref() {
                    Some("token_expired") => {
                        let _ = app.emit("alert", serde_json::json!({
                            "type": "token_expired",
                            "message": "阿里云盘登录已过期，请重新登录以恢复服务"
                        }));
                    }
                    Some("docker_down") => {
                        let _ = app.emit("alert", serde_json::json!({
                            "type": "docker_down",
                            "message": "Docker Desktop 已关闭，请重新启动"
                        }));
                    }
                    Some("container_exited") => {
                        let _ = app.emit("alert", serde_json::json!({
                            "type": "container_exited",
                            "message": "小雅服务意外退出，请点击重启按钮恢复"
                        }));
                    }
                    _ => {}
                }
                last_alert_type = current_alert;
            }

            std::thread::sleep(Duration::from_secs(POLL_INTERVAL_SECS));
        }
    });
}
