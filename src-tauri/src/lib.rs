use std::sync::Mutex;
use serde::{Deserialize, Serialize};

mod docker;
mod token;
mod monitor;

// ──────────────── 应用状态 ────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppState {
    pub data_dir: String,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            data_dir: docker::get_data_dir(),
        }
    }
}

// ──────────────── Tauri Commands ────────────────

/// 检查 Docker 状态
#[tauri::command]
fn cmd_check_docker() -> docker::DockerStatus {
    docker::get_docker_status()
}

/// 尝试启动 Docker Desktop
#[tauri::command]
fn cmd_launch_docker() -> Result<(), String> {
    docker::launch_docker_desktop()
}

/// 获取数据目录路径
#[tauri::command]
fn cmd_get_data_dir(state: tauri::State<'_, Mutex<AppState>>) -> String {
    state.lock().unwrap().data_dir.clone()
}

/// 保存 Token 配置
#[tauri::command]
fn cmd_save_tokens(
    state: tauri::State<'_, Mutex<AppState>>,
    refresh_token: String,
    open_token: String,
    folder_id: String,
) -> Result<(), String> {
    let data_dir = state.lock().unwrap().data_dir.clone();
    let tokens = token::TokenData {
        refresh_token,
        open_token,
        folder_id,
        folder_name: token::get_default_folder_name(),
    };
    token::save_tokens(&data_dir, &tokens)
}

/// 获取 Token 状态（脱敏显示）
#[tauri::command]
fn cmd_get_token_status(state: tauri::State<'_, Mutex<AppState>>) -> token::TokenStatus {
    let data_dir = state.lock().unwrap().data_dir.clone();
    token::get_token_status(&data_dir)
}

/// 获取默认文件夹名
#[tauri::command]
fn cmd_get_default_folder_name() -> String {
    token::get_default_folder_name()
}

/// 拉取镜像并启动容器
#[tauri::command]
async fn cmd_start_service(state: tauri::State<'_, Mutex<AppState>>) -> Result<docker::ServiceInfo, String> {
    let data_dir = state.lock().unwrap().data_dir.clone();

    // 检查所有必需配置（refresh_token、open_token、folder_id）
    if let Err(e) = token::has_all_config(&data_dir) {
        return Err(format!("配置不完整: {}", e));
    }

    // 确保数据目录存在
    let data_path = std::path::Path::new(&data_dir);
    if !data_path.exists() {
        std::fs::create_dir_all(data_path)
            .map_err(|e| format!("创建数据目录失败: {}", e))?;
    }

    // 拉取镜像
    docker::pull_image()?;

    // 启动容器
    docker::start_container(&data_dir)?;

    // 等待服务就绪（最多 30 秒）
    for _ in 0..15 {
        tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;
        if docker::check_service_health() {
            break;
        }
    }

    Ok(docker::get_service_info())
}

/// 停止服务
#[tauri::command]
fn cmd_stop_service() -> Result<(), String> {
    docker::stop_container()
}

/// 重启服务
#[tauri::command]
async fn cmd_restart_service() -> Result<docker::ServiceInfo, String> {
    docker::restart_container()?;

    // 等待服务就绪
    for _ in 0..10 {
        tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;
        if docker::check_service_health() {
            break;
        }
    }

    Ok(docker::get_service_info())
}

/// 更新到最新版本
#[tauri::command]
async fn cmd_update_service(state: tauri::State<'_, Mutex<AppState>>) -> Result<docker::ServiceInfo, String> {
    let data_dir = state.lock().unwrap().data_dir.clone();
    docker::update_container(&data_dir)?;

    // 等待服务就绪
    for _ in 0..15 {
        tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;
        if docker::check_service_health() {
            break;
        }
    }

    Ok(docker::get_service_info())
}

/// 完整重新安装小雅容器（清理旧容器 → 拉取最新镜像 → 使用正确参数重新创建）
#[tauri::command]
async fn cmd_reinstall_service(state: tauri::State<'_, Mutex<AppState>>) -> Result<docker::ServiceInfo, String> {
    let data_dir = state.lock().unwrap().data_dir.clone();

    // 检查所有必需配置（refresh_token、open_token、folder_id）
    if let Err(e) = token::has_all_config(&data_dir) {
        return Err(format!("配置不完整: {}", e));
    }

    // 执行完整重新安装
    docker::reinstall_container(&data_dir)?;

    // 等待服务就绪（最多 60 秒，首次安装下载数据库可能需要更长时间）
    for _ in 0..30 {
        tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;
        if docker::check_service_health() {
            break;
        }
    }

    Ok(docker::get_service_info())
}

/// 获取容器信息
#[tauri::command]
fn cmd_get_container_info() -> Result<docker::ContainerInfo, String> {
    docker::get_container_info()
}

/// 获取服务访问信息
#[tauri::command]
fn cmd_get_service_info() -> docker::ServiceInfo {
    docker::get_service_info()
}

/// 获取日志
#[tauri::command]
fn cmd_get_logs(lines: Option<usize>) -> Result<String, String> {
    docker::get_logs(lines.unwrap_or(50))
}

/// 启动后台监控
#[tauri::command]
fn cmd_start_monitor(app: tauri::AppHandle, state: tauri::State<'_, Mutex<AppState>>) {
    let data_dir = state.lock().unwrap().data_dir.clone();
    monitor::start_monitor(app, data_dir);
}

/// 获取局域网 IP
#[tauri::command]
fn cmd_get_lan_ip() -> String {
    docker::get_lan_ip()
}

/// 在系统浏览器中打开 URL
#[tauri::command]
fn cmd_open_url(url: String) -> Result<(), String> {
    open::that(&url).map_err(|e| format!("打开链接失败: {}", e))
}

// ──────────────── 应用入口 ────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(AppState::default()))
        .invoke_handler(tauri::generate_handler![
            cmd_check_docker,
            cmd_launch_docker,
            cmd_get_data_dir,
            cmd_save_tokens,
            cmd_get_token_status,
            cmd_get_default_folder_name,
            cmd_start_service,
            cmd_stop_service,
            cmd_restart_service,
            cmd_update_service,
            cmd_reinstall_service,
            cmd_get_container_info,
            cmd_get_service_info,
            cmd_get_logs,
            cmd_start_monitor,
            cmd_get_lan_ip,
            cmd_open_url,
        ])
        .run(tauri::generate_context!())
        .expect("启动小雅管家失败");
}
