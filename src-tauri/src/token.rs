use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

const TOKEN_FILE: &str = "mytoken.txt";
const OPEN_TOKEN_FILE: &str = "myopentoken.txt";
const FOLDER_ID_FILE: &str = "temp_transfer_folder_id.txt";
const DEFAULT_FOLDER_NAME: &str = "小雅转存";

// ──────────────── 数据结构 ────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenData {
    pub refresh_token: String,
    pub open_token: String,
    pub folder_id: String,
    pub folder_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenStatus {
    pub has_tokens: bool,
    pub refresh_token_preview: String,
    pub open_token_preview: String,
    pub folder_id: String,
    pub folder_name: String,
}

// ──────────────── Token 操作 ────────────────

fn data_dir_path(data_dir: &str) -> PathBuf {
    PathBuf::from(data_dir)
}

/// 校验 refresh_token 格式：必须是 32 位字母数字混合字符串
/// 阿里云盘移动端 refresh_token 固定为 32 位，不是 JWT 格式
fn validate_refresh_token(token: &str) -> Result<(), String> {
    let token = token.trim();

    if token.is_empty() {
        return Ok(()); // 空字符串允许（保留已有值）
    }

    // 拒绝 JWT 格式（以 eyJ 开头）
    if token.starts_with("eyJ") {
        return Err(
            "当前输入的是 JWT 格式的 access_token，不是 refresh_token。\n\
            refresh_token 是 32 位字母数字字符串，请通过阿里云盘 App 扫码重新获取。\n\
            获取地址：https://aliyuntoken.vercel.app/"
                .into(),
        );
    }

    // 校验长度：必须是 32 位
    if token.len() != 32 {
        return Err(format!(
            "Refresh Token 长度不正确（当前 {} 位，需要 32 位）。\n\
            请确认你复制的是完整的 32 位 refresh_token，不是其他类型的 token。\n\
            获取地址：https://aliyuntoken.vercel.app/",
            token.len()
        ));
    }

    // 校验字符：只允许字母和数字
    if !token.chars().all(|c| c.is_ascii_alphanumeric()) {
        return Err(
            "Refresh Token 包含非法字符，应为纯字母和数字组成。\n\
            请检查是否复制了多余的空格或特殊字符。".into(),
        );
    }

    Ok(())
}

/// 校验 open_token 格式
fn validate_open_token(token: &str) -> Result<(), String> {
    let token = token.trim();

    if token.is_empty() {
        return Ok(());
    }

    // Open Token 从 alist 页面获取，通常是 JWT 格式（eyJ 开头），长度 200+
    // 但也可能是较短的其他格式，因此只做最小长度校验
    if token.len() < 32 {
        return Err(format!(
            "Open Token 太短（当前 {} 位，至少需要 32 位）。\n\
            请确认复制了完整的 Open Token，不要漏掉字符。", token.len()
        ));
    }

    Ok(())
}

/// 校验文件夹 ID 格式：必须是十六进制字符串（阿里云盘文件夹 ID 为 40 位 hex）
fn validate_folder_id(id: &str) -> Result<(), String> {
    let id = id.trim();

    if id.is_empty() {
        return Ok(()); // 空字符串允许（保留已有值）
    }

    if !id.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(
            "文件夹 ID 只能包含数字和字母 a-f（十六进制格式）。\n\
            请从阿里云盘网页版地址栏获取：进入目标文件夹 → 地址栏 /folder/ 后面的字符串即为 ID".into(),
        );
    }

    if id.len() < 20 {
        return Err(format!(
            "文件夹 ID 太短（当前 {} 位），通常为 40 位十六进制字符串。\n\
            请确认复制了完整内容。", id.len()
        ));
    }

    Ok(())
}

pub fn save_tokens(data_dir: &str, tokens: &TokenData) -> Result<(), String> {
    let dir = data_dir_path(data_dir);

    // 创建目录
    fs::create_dir_all(&dir)
        .map_err(|e| format!("创建数据目录失败: {}", e))?;

    // 校验并写入 Refresh Token
    if !tokens.refresh_token.is_empty() {
        validate_refresh_token(&tokens.refresh_token)?;
        fs::write(dir.join(TOKEN_FILE), tokens.refresh_token.trim())
            .map_err(|e| format!("保存 Refresh Token 失败: {}", e))?;
    }

    // 校验并写入 Open Token
    if !tokens.open_token.is_empty() {
        validate_open_token(&tokens.open_token)?;
        fs::write(dir.join(OPEN_TOKEN_FILE), tokens.open_token.trim())
            .map_err(|e| format!("保存 Open Token 失败: {}", e))?;
    }

    // 校验并写入文件夹 ID
    let folder_path = dir.join(FOLDER_ID_FILE);
    if !tokens.folder_id.is_empty() {
        validate_folder_id(&tokens.folder_id)?;
        fs::write(&folder_path, tokens.folder_id.trim())
            .map_err(|e| format!("保存文件夹 ID 失败: {}", e))?;
    }

    Ok(())
}

pub fn read_tokens(data_dir: &str) -> Result<TokenData, String> {
    let dir = data_dir_path(data_dir);

    let refresh_token = fs::read_to_string(dir.join(TOKEN_FILE))
        .map_err(|_| "未找到 Refresh Token 文件".to_string())?
        .trim()
        .to_string();

    let open_token = fs::read_to_string(dir.join(OPEN_TOKEN_FILE))
        .unwrap_or_default()
        .trim()
        .to_string();

    let folder_id = fs::read_to_string(dir.join(FOLDER_ID_FILE))
        .unwrap_or_default()
        .trim()
        .to_string();

    Ok(TokenData {
        refresh_token,
        open_token,
        folder_id,
        folder_name: DEFAULT_FOLDER_NAME.into(),
    })
}

/// 检查三个必需配置文件是否全部存在且非空
/// （mytoken.txt、myopentoken.txt、temp_transfer_folder_id.txt）
pub fn has_all_config(data_dir: &str) -> Result<(), String> {
    let dir = data_dir_path(data_dir);

    // 检查 refresh_token
    let token_path = dir.join(TOKEN_FILE);
    if !token_path.exists() {
        return Err("缺少 Refresh Token 文件（mytoken.txt），请先完成登录步骤".into());
    }
    let token_content = fs::read_to_string(&token_path)
        .map_err(|e| format!("读取 Refresh Token 文件失败: {}", e))?;
    if token_content.trim().is_empty() {
        return Err("Refresh Token 文件为空，请重新登录获取".into());
    }

    // 检查 open_token
    let open_token_path = dir.join(OPEN_TOKEN_FILE);
    if !open_token_path.exists() {
        return Err("缺少 Open Token 文件（myopentoken.txt），请先完成登录步骤".into());
    }
    let open_token_content = fs::read_to_string(&open_token_path)
        .map_err(|e| format!("读取 Open Token 文件失败: {}", e))?;
    if open_token_content.trim().is_empty() {
        return Err("Open Token 文件为空，请重新登录获取".into());
    }

    // 检查 folder_id
    let folder_path = dir.join(FOLDER_ID_FILE);
    if !folder_path.exists() {
        return Err("缺少文件夹 ID 文件（temp_transfer_folder_id.txt），请先设置转存文件夹".into());
    }
    let folder_content = fs::read_to_string(&folder_path)
        .map_err(|e| format!("读取文件夹 ID 文件失败: {}", e))?;
    if folder_content.trim().is_empty() {
        return Err("文件夹 ID 文件为空，请先设置转存文件夹".into());
    }

    Ok(())
}

pub fn get_token_status(data_dir: &str) -> TokenStatus {
    match read_tokens(data_dir) {
        Ok(tokens) => {
            let refresh_preview = mask_token(&tokens.refresh_token);
            let open_preview = mask_token(&tokens.open_token);
            TokenStatus {
                has_tokens: !tokens.refresh_token.is_empty(),
                refresh_token_preview: refresh_preview,
                open_token_preview: open_preview,
                folder_id: tokens.folder_id,
                folder_name: tokens.folder_name,
            }
        }
        Err(_) => TokenStatus {
            has_tokens: false,
            refresh_token_preview: String::new(),
            open_token_preview: String::new(),
            folder_id: String::new(),
            folder_name: DEFAULT_FOLDER_NAME.into(),
        },
    }
}

pub fn get_default_folder_name() -> String {
    DEFAULT_FOLDER_NAME.into()
}

/// 脱敏显示 Token
fn mask_token(token: &str) -> String {
    let chars: Vec<char> = token.chars().collect();
    if chars.len() <= 8 {
        return "******".into();
    }
    let prefix: String = chars[..4].iter().collect();
    let suffix: String = chars[chars.len() - 4..].iter().collect();
    format!("{}******{}", prefix, suffix)
}
