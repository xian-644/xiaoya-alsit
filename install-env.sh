#!/bin/bash
# ============================================================
#  小雅管家 — 环境自动安装脚本 (macOS)
#  用法: chmod +x install-env.sh && ./install-env.sh
# ============================================================

CYAN='\033[0;36m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BOLD='\033[1m'
NC='\033[0m'

echo ""
echo -e "${CYAN}${BOLD}============================================${NC}"
echo -e "${CYAN}${BOLD}     小雅管家 — 环境自动安装${NC}"
echo -e "${CYAN}${BOLD}============================================${NC}"

# ===== 扫描缺失项 =====
NEED_BREW=0
NEED_NODE=0
NEED_RUST=0
NEED_GIT=0
MISSING=()

command -v brew &>/dev/null || { NEED_BREW=1; MISSING+=("Homebrew"); }
command -v node &>/dev/null || { NEED_NODE=1; MISSING+=("Node.js"); }
command -v rustc &>/dev/null || { NEED_RUST=1; MISSING+=("Rust"); }
command -v git &>/dev/null || { NEED_GIT=1; MISSING+=("Git"); }

# ===== 全部已安装 =====
if [[ ${#MISSING[@]} -eq 0 ]]; then
    echo ""
    echo -e "  ${GREEN}${BOLD}所有环境已就绪，无需安装${NC}"
    echo ""
    # 仍然安装项目依赖（含 Tauri CLI）
    SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
    if [[ -f "${SCRIPT_DIR}/package.json" ]] && command -v npm &>/dev/null; then
        echo -e "  安装项目依赖（含 Tauri CLI）..."
        cd "$SCRIPT_DIR"
        npm install 2>/dev/null
    fi
    exit 0
fi

# ===== 只显示需要安装的 =====
echo ""
echo -e "  ${YELLOW}以下环境缺失，将自动安装：${NC}"
echo ""
for item in "${MISSING[@]}"; do
    echo -e "    - $item"
done
echo ""
echo -e "  ${CYAN}Tauri CLI 通过 npm 安装，无需单独编译${NC}"
echo ""
echo -e "  ${YELLOW}安装过程可能需要输入密码，请保持网络畅通${NC}"
echo ""
read -rp "  继续？[Y/n]: " answer
answer=${answer:-Y}
if [[ ! "$answer" =~ ^[Yy]$ ]]; then
    echo "  已取消"
    exit 0
fi

# ===== 只装缺失的 =====

if [[ $NEED_BREW -eq 1 ]]; then
    echo ""
    echo -e "  ${BOLD}--- Homebrew ---${NC}"
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    [[ "$(uname -m)" == "arm64" ]] && {
        echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> "$HOME/.zprofile"
        eval "$(/opt/homebrew/bin/brew shellenv)"
    }
fi

if [[ $NEED_NODE -eq 1 ]]; then
    echo ""
    echo -e "  ${BOLD}--- Node.js ---${NC}"
    brew install node@20
    brew link --overwrite node@20 2>/dev/null || true
fi

if [[ $NEED_RUST -eq 1 ]]; then
    echo ""
    echo -e "  ${BOLD}--- Rust ---${NC}"
    export RUSTUP_DIST_SERVER=https://rsproxy.cn
    export RUSTUP_UPDATE_ROOT=https://rsproxy.cn/rustup
    curl --proto '=https' --tlsv1.2 -sSf https://rsproxy.cn/rustup-init.sh | sh -s -- -y --default-toolchain stable
    source "$HOME/.cargo/env" 2>/dev/null || true
    export PATH="$HOME/.cargo/bin:$PATH"
fi

if [[ $NEED_GIT -eq 1 ]]; then
    echo ""
    echo -e "  ${BOLD}--- Git ---${NC}"
    brew install git
fi

# ===== npm install（含 @tauri-apps/cli）=====
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [[ -f "${SCRIPT_DIR}/package.json" ]] && command -v npm &>/dev/null; then
    echo ""
    echo -e "  ${BOLD}--- 项目依赖（含 Tauri CLI）---${NC}"
    cd "$SCRIPT_DIR"
    npm install
fi

# ===== 完成 =====
echo ""
echo -e "${BOLD}============================================${NC}"
echo -e "  安装完成！运行 ${CYAN}./check-env.sh${NC} 验证环境"
[[ $NEED_RUST -eq 1 ]] && echo -e "  提示: 刚装了 Rust，需要重新打开终端"
echo -e "${BOLD}============================================${NC}"
echo ""
