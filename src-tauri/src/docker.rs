use std::process::Command;
use serde::{Deserialize, Serialize};

const CONTAINER_NAME: &str = "xiaoya";
const IMAGE_NAME: &str = "xiaoyaliu/alist:latest";
const ALIST_PORT: u16 = 5678;
const PULL_MAX_RETRIES: u32 = 2;

/// 国内可用的 Docker 镜像加速源（用于 daemon registry-mirrors 配置）
const MIRROR_REGISTRIES: &[&str] = &[
    "https://docker.m.daocloud.io",
    "https://docker.1ms.run",
    "https://docker.xuanyuan.me",
];

/// 用于直接拉取的镜像代理前缀
const MIRROR_PREFIXES: &[&str] = &[
    "docker.m.daocloud.io",
    "docker.1ms.run",
    "docker.xuanyuan.me",
];

// ──────────────── 数据结构 ────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DockerStatus {
    pub installed: bool,
    pub running: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContainerInfo {
    pub running: bool,
    pub status: String,
    pub started_at: String,
    pub image: String,
    pub port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServiceInfo {
    pub local_url: String,
    pub lan_url: String,
    pub webdav_url: String,
    pub webdav_user: String,
    pub webdav_pass: String,
}

// ──────────────── Docker 检测 ────────────────

pub fn check_docker_installed() -> bool {
    Command::new("docker")
        .arg("--version")
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

pub fn check_docker_running() -> bool {
    Command::new("docker")
        .arg("info")
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

pub fn get_docker_status() -> DockerStatus {
    let installed = check_docker_installed();
    if !installed {
        return DockerStatus {
            installed: false,
            running: false,
            message: "未检测到 Docker，请先安装 Docker Desktop".into(),
        };
    }
    let running = check_docker_running();
    if !running {
        return DockerStatus {
            installed: true,
            running: false,
            message: "Docker 已安装但未运行，请启动 Docker Desktop".into(),
        };
    }
    DockerStatus {
        installed: true,
        running: true,
        message: "Docker 环境就绪".into(),
    }
}

// ──────────────── 镜像操作 ────────────────

fn pull_image_once(image: &str) -> Result<String, String> {
    let output = Command::new("docker")
        .args(["pull", image])
        .output()
        .map_err(|e| format!("执行 docker pull 失败: {}", e))?;

    if output.status.success() {
        Ok(format!("镜像 {} 拉取成功", image))
    } else {
        Err(format!(
            "镜像拉取失败: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        ))
    }
}

fn is_network_error(msg: &str) -> bool {
    msg.contains("EOF") || msg.contains("timeout") || msg.contains("Timeout")
        || msg.contains("connection") || msg.contains("reset")
        || msg.contains("refused") || msg.contains("i/o timeout")
        || msg.contains("TLS handshake") || msg.contains("dial tcp")
}

/// 获取 Docker daemon.json 的路径
fn get_daemon_json_path() -> std::path::PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Ok(home) = std::env::var("USERPROFILE") {
            return std::path::PathBuf::from(home).join(".docker").join("daemon.json");
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(home) = std::env::var("HOME") {
            return std::path::PathBuf::from(home).join(".docker").join("daemon.json");
        }
    }
    std::path::PathBuf::from("/etc/docker/daemon.json")
}

/// 检查 Docker daemon 是否已配置 registry-mirrors
fn has_registry_mirrors() -> bool {
    let path = get_daemon_json_path();
    if let Ok(content) = std::fs::read_to_string(&path) {
        content.contains("registry-mirrors")
    } else {
        false
    }
}

/// 配置 Docker daemon 的 registry-mirrors（写入 daemon.json）
fn configure_registry_mirrors() -> Result<(), String> {
    let path = get_daemon_json_path();

    // 读取现有配置（如果存在）
    let mut config: serde_json::Value = if path.exists() {
        let content = std::fs::read_to_string(&path)
            .map_err(|e| format!("读取 daemon.json 失败: {}", e))?;
        serde_json::from_str(&content).unwrap_or_else(|_| serde_json::json!({}))
    } else {
        serde_json::json!({})
    };

    // 设置 registry-mirrors
    let mirrors: Vec<serde_json::Value> = MIRROR_REGISTRIES
        .iter()
        .map(|m| serde_json::json!(m))
        .collect();
    config["registry-mirrors"] = serde_json::json!(mirrors);

    // 确保目录存在
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("创建目录失败: {}", e))?;
    }

    // 写入配置
    let json = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("序列化配置失败: {}", e))?;
    std::fs::write(&path, json)
        .map_err(|e| format!("写入 daemon.json 失败: {}", e))?;

    Ok(())
}

/// 重启 Docker daemon 使配置生效
fn restart_docker_daemon() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        // 通过 net stop/start 重启 Docker 服务
        let _ = Command::new("cmd")
            .args(["/c", "net", "stop", "com.docker.service"])
            .output();
        std::thread::sleep(std::time::Duration::from_secs(3));
        let output = Command::new("cmd")
            .args(["/c", "net", "start", "com.docker.service"])
            .output()
            .map_err(|e| format!("重启 Docker 服务失败: {}", e))?;
        if !output.status.success() {
            // 备用方案：尝试通过 taskkill 重启 Docker Desktop
            let _ = Command::new("cmd")
                .args(["/c", "taskkill", "/F", "/IM", "Docker Desktop.exe"])
                .output();
            std::thread::sleep(std::time::Duration::from_secs(3));
            Command::new("cmd")
                .args(["/c", "start", "", "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe"])
                .output()
                .map_err(|e| format!("重启 Docker Desktop 失败: {}", e))?;
        }
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("killall").args(["Docker Desktop"]).output();
        std::thread::sleep(std::time::Duration::from_secs(3));
        Command::new("open")
            .args(["-a", "Docker"])
            .output()
            .map_err(|e| format!("重启 Docker Desktop 失败: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("sudo")
            .args(["systemctl", "restart", "docker"])
            .output()
            .map_err(|e| format!("重启 Docker 服务失败: {}", e))?;
    }

    // 等待 Docker 恢复就绪（最多 60 秒）
    for _ in 0..30 {
        std::thread::sleep(std::time::Duration::from_secs(2));
        if check_docker_running() {
            return Ok(());
        }
    }
    Err("等待 Docker 重启超时（60秒）".into())
}

pub fn pull_image() -> Result<String, String> {
    // ── 第一步：直接拉取（可能 daemon 已配置镜像源）──
    for attempt in 1..=PULL_MAX_RETRIES {
        match pull_image_once(IMAGE_NAME) {
            Ok(msg) => return Ok(msg),
            Err(e) => {
                if !is_network_error(&e) || attempt >= PULL_MAX_RETRIES {
                    if !is_network_error(&e) {
                        return Err(e);
                    }
                    break;
                }
                std::thread::sleep(std::time::Duration::from_secs(2 * attempt as u64));
            }
        }
    }

    // ── 第二步：尝试镜像代理前缀直接拉取 ──
    let mut last_err = String::from("官方源直连失败");
    for mirror in MIRROR_PREFIXES {
        let mirror_image = format!("{}/{}", mirror, IMAGE_NAME);
        match pull_image_once(&mirror_image) {
            Ok(msg) => {
                let _ = Command::new("docker")
                    .args(["tag", &mirror_image, IMAGE_NAME])
                    .output();
                return Ok(format!("{} (通过镜像加速 {})", msg, mirror));
            }
            Err(me) => {
                last_err = format!("{}, {} 失败: {}", last_err, mirror, me);
            }
        }
    }

    // ── 第三步：配置 Docker daemon registry-mirrors 并重试 ──
    if !has_registry_mirrors() {
        // 写入镜像源配置
        if let Err(ce) = configure_registry_mirrors() {
            return Err(format!(
                "镜像拉取失败，且无法配置镜像加速: {}。原始错误: {}", ce, last_err
            ));
        }

        // 重启 Docker 使配置生效
        if let Err(re) = restart_docker_daemon() {
            return Err(format!(
                "已配置镜像加速，但重启 Docker 失败: {}。请手动重启 Docker Desktop 后重试。原始错误: {}", re, last_err
            ));
        }

        // 配置生效后再试
        match pull_image_once(IMAGE_NAME) {
            Ok(msg) => return Ok(format!("{} (通过 daemon 镜像加速)", msg)),
            Err(e) => {
                return Err(format!(
                    "已配置镜像加速并重启 Docker，但仍拉取失败: {}", e
                ));
            }
        }
    }

    Err(format!("所有方式均拉取失败。{}", last_err))
}

// ──────────────── 容器操作 ────────────────

pub fn container_exists() -> bool {
    Command::new("docker")
        .args(["ps", "-a", "--format", "{{.Names}}"])
        .output()
        .map(|o| {
            String::from_utf8_lossy(&o.stdout)
                .lines()
                .any(|l| l.trim() == CONTAINER_NAME)
        })
        .unwrap_or(false)
}

pub fn is_container_running() -> bool {
    Command::new("docker")
        .args(["ps", "--format", "{{.Names}}"])
        .output()
        .map(|o| {
            String::from_utf8_lossy(&o.stdout)
                .lines()
                .any(|l| l.trim() == CONTAINER_NAME)
        })
        .unwrap_or(false)
}

pub fn get_container_info() -> Result<ContainerInfo, String> {
    let output = Command::new("docker")
        .args([
            "inspect",
            "--format",
            "{{.State.Running}}|{{.State.Status}}|{{.State.StartedAt}}|{{.Config.Image}}",
            CONTAINER_NAME,
        ])
        .output()
        .map_err(|e| format!("获取容器信息失败: {}", e))?;

    if !output.status.success() {
        return Err("容器不存在".into());
    }

    let info = String::from_utf8_lossy(&output.stdout);
    let parts: Vec<&str> = info.trim().split('|').collect();

    if parts.len() < 4 {
        return Err("解析容器信息失败".into());
    }

    Ok(ContainerInfo {
        running: parts[0] == "true",
        status: parts[1].into(),
        started_at: parts[2].into(),
        image: parts[3].into(),
        port: ALIST_PORT,
    })
}

/// 确保数据子目录存在（用于 /www/data 挂载）
fn ensure_data_subdir(data_dir: &str) -> Result<(), String> {
    let subdir = std::path::Path::new(data_dir).join("data");
    if !subdir.exists() {
        std::fs::create_dir_all(&subdir)
            .map_err(|e| format!("创建数据子目录失败: {}", e))?;
    }
    Ok(())
}

pub fn start_container(data_dir: &str) -> Result<(), String> {
    // 先清理旧容器
    if container_exists() {
        let _ = Command::new("docker")
            .args(["rm", "-f", CONTAINER_NAME])
            .output();
    }

    // 确保 data/data 子目录存在（挂载到容器 /www/data）
    ensure_data_subdir(data_dir)?;

    let port_mapping = format!("{}:80", ALIST_PORT);
    let volume_mapping = format!("{}:/data", data_dir);
    let volume_mapping_www = format!("{}:/www/data", std::path::Path::new(data_dir).join("data").display());

    let output = Command::new("docker")
        .args([
            "run", "-d",
            &format!("--name={}", CONTAINER_NAME),
            "--restart=always",
            "-p", &port_mapping,
            "-p", "2345:2345",
            "-p", "2346:2346",
            "-p", "2347:2347",
            "-v", &volume_mapping,
            "-v", &volume_mapping_www,
            IMAGE_NAME,
        ])
        .output()
        .map_err(|e| format!("启动容器失败: {}", e))?;

    if output.status.success() {
        Ok(())
    } else {
        Err(format!(
            "启动容器失败: {}",
            String::from_utf8_lossy(&output.stderr)
        ))
    }
}

pub fn stop_container() -> Result<(), String> {
    let output = Command::new("docker")
        .args(["stop", CONTAINER_NAME])
        .output()
        .map_err(|e| format!("停止容器失败: {}", e))?;

    if output.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

pub fn restart_container() -> Result<(), String> {
    let output = Command::new("docker")
        .args(["restart", CONTAINER_NAME])
        .output()
        .map_err(|e| format!("重启容器失败: {}", e))?;

    if output.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

pub fn get_logs(lines: usize) -> Result<String, String> {
    let output = Command::new("docker")
        .args(["logs", "--tail", &lines.to_string(), CONTAINER_NAME])
        .output()
        .map_err(|e| format!("获取日志失败: {}", e))?;

    // Docker logs 输出到 stderr 和 stdout
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    let mut combined = String::new();
    if !stdout.is_empty() {
        combined.push_str(&stdout);
    }
    if !stderr.is_empty() {
        if !combined.is_empty() {
            combined.push('\n');
        }
        combined.push_str(&stderr);
    }
    Ok(combined)
}

pub fn update_container(data_dir: &str) -> Result<(), String> {
    // 确保数据子目录存在
    ensure_data_subdir(data_dir)?;

    // 拉取最新镜像
    pull_image()?;

    // 删除旧容器
    if container_exists() {
        let _ = Command::new("docker")
            .args(["rm", "-f", CONTAINER_NAME])
            .output();
    }

    // 用新镜像启动
    start_container(data_dir)
}

/// 完整重新安装小雅容器（停止 → 删除 → 拉取最新 → 重新创建）
/// 与 update_container 的区别：此函数确保数据目录完好、清理旧镜像、提供更完整的错误信息
pub fn reinstall_container(data_dir: &str) -> Result<String, String> {
    let mut steps: Vec<String> = Vec::new();

    // 1. 确保数据目录存在（token 文件所在目录）
    let data_path = std::path::Path::new(data_dir);
    if !data_path.exists() {
        std::fs::create_dir_all(data_path)
            .map_err(|e| format!("创建数据目录失败: {}", e))?;
    }
    ensure_data_subdir(data_dir)?;
    steps.push("数据目录准备完成".into());

    // 2. 停止并删除旧容器
    if container_exists() {
        let _ = Command::new("docker")
            .args(["stop", CONTAINER_NAME])
            .output();
        let _ = Command::new("docker")
            .args(["rm", "-f", CONTAINER_NAME])
            .output();
        steps.push("旧容器已清理".into());
    } else {
        steps.push("未发现旧容器，跳过清理".into());
    }

    // 3. 拉取最新镜像
    let pull_msg = pull_image()?;
    steps.push(pull_msg);

    // 4. 创建并启动新容器
    start_container(data_dir)?;
    steps.push("新容器已启动".into());

    Ok(steps.join(" → "))
}

pub fn check_service_health() -> bool {
    Command::new("curl")
        .args(["-s", "-o", "/dev/null", "-w", "%{http_code}", &format!("http://localhost:{}", ALIST_PORT)])
        .output()
        .map(|o| {
            let code = String::from_utf8_lossy(&o.stdout);
            code == "200" || code == "301" || code == "302"
        })
        .unwrap_or(false)
}

/// 检查日志中是否有 token 过期的迹象
pub fn check_token_expired() -> bool {
    if let Ok(logs) = get_logs(100) {
        let keywords = [
            "token expired",
            "token_invalid",
            "RefreshToken is invalid",
            "AccessToken is invalid",
            "invalid client_id",
            "driveId, fileId cannot be empty",
            "object not found",
            "unauthorized",
            "token已过期",
        ];
        let lower = logs.to_lowercase();
        keywords.iter().any(|kw| lower.contains(&kw.to_lowercase()))
    } else {
        false
    }
}

/// 获取数据目录路径（跨平台）
pub fn get_data_dir() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(home) = std::env::var("USERPROFILE") {
            return format!("{}\\xiaoya", home);
        }
        "C:\\xiaoya".into()
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(home) = std::env::var("HOME") {
            return format!("{}/xiaoya", home);
        }
        "/tmp/xiaoya".into()
    }
}

/// 获取局域网 IP
pub fn get_lan_ip() -> String {
    #[cfg(target_os = "windows")]
    {
        // Windows: 用 ipconfig 获取
        if let Ok(output) = Command::new("ipconfig").output() {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with("IPv4") || trimmed.contains("IPv4 地址") || trimmed.contains("IPv4 Address") {
                    if let Some(ip) = trimmed.split(':').last() {
                        let ip = ip.trim();
                        if ip.contains('.') && !ip.starts_with("127.") {
                            return ip.to_string();
                        }
                    }
                }
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        // macOS: 用 ipconfig getifaddr
        for iface in ["en0", "en1"] {
            if let Ok(output) = Command::new("ipconfig")
                .args(["getifaddr", iface])
                .output()
            {
                if output.status.success() {
                    let ip = String::from_utf8_lossy(&output.stdout).trim().to_string();
                    if !ip.is_empty() {
                        return ip;
                    }
                }
            }
        }
    }
    "127.0.0.1".into()
}

pub fn get_service_info() -> ServiceInfo {
    let lan_ip = get_lan_ip();
    ServiceInfo {
        local_url: format!("http://localhost:{}", ALIST_PORT),
        lan_url: format!("http://{}:{}", lan_ip, ALIST_PORT),
        webdav_url: format!("http://{}:{}/dav", lan_ip, ALIST_PORT),
        webdav_user: "guest".into(),
        webdav_pass: "xiaoyaliu".into(),
    }
}

/// 尝试启动 Docker Desktop
pub fn launch_docker_desktop() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-a", "Docker"])
            .output()
            .map_err(|e| format!("启动 Docker Desktop 失败: {}", e))?;
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/c", "start", "", "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe"])
            .output()
            .map_err(|e| format!("启动 Docker Desktop 失败: {}", e))?;
    }
    Ok(())
}
