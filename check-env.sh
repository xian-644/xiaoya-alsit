#!/bin/bash
# ============================================================
#  小雅管家 — 开发环境检测脚本 (macOS)
#  用法: chmod +x check-env.sh && ./check-env.sh
# ============================================================

# 不用 set -e，检测脚本需要容忍命令失败

# 颜色
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# 计数
TOTAL=0
PASSED=0
WARNED=0
FAILED=0

# 检测结果收集
MISSING_ITEMS=()

# ── 工具函数 ──
print_header() {
    echo ""
    echo -e "${CYAN}${BOLD}╔══════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}${BOLD}║     小雅管家 — 开发环境检测              ║${NC}"
    echo -e "${CYAN}${BOLD}╚══════════════════════════════════════════╝${NC}"
    echo ""
}

check_pass() {
    TOTAL=$((TOTAL + 1))
    PASSED=$((PASSED + 1))
    echo -e "  ${GREEN}✔${NC} ${BOLD}$1${NC}  $2"
}

check_warn() {
    TOTAL=$((TOTAL + 1))
    WARNED=$((WARNED + 1))
    echo -e "  ${YELLOW}⚠${NC} ${BOLD}$1${NC}  $2"
    MISSING_ITEMS+=("$1")
}

check_fail() {
    TOTAL=$((TOTAL + 1))
    FAILED=$((FAILED + 1))
    echo -e "  ${RED}✘${NC} ${BOLD}$1${NC}  $2"
    MISSING_ITEMS+=("$1")
}

version_gte() {
    # 比较两个版本号: version_gte "actual" "required"
    # 返回 0 如果 actual >= required
    # 兼容 macOS（不用 sort -V）
    local actual="$1"
    local required="$2"
    local IFS='.'
    local i a r
    read -ra a <<< "$actual"
    read -ra r <<< "$required"
    for i in 0 1 2; do
        local av=${a[$i]:-0}
        local rv=${r[$i]:-0}
        if (( av > rv )); then return 0; fi
        if (( av < rv )); then return 1; fi
    done
    return 0
}

# ── 开始检测 ──
print_header

# ─── 1. 操作系统 ───
echo -e "  ${BOLD}[1/4] 操作系统${NC}"
OS_NAME=$(uname -s)
OS_ARCH=$(uname -m)
OS_VERSION=$(sw_vers -productVersion 2>/dev/null || echo "unknown")
if [[ "$OS_NAME" == "Darwin" ]]; then
    check_pass "macOS ${OS_VERSION}" "(${OS_ARCH})"
else
    check_fail "操作系统" "当前系统: ${OS_NAME}，需要 macOS"
fi
echo ""

# ─── 2. Homebrew ───
echo -e "  ${BOLD}[2/4] 包管理器 (Homebrew)${NC}"
if command -v brew &>/dev/null; then
    BREW_VER=$(brew --version 2>/dev/null | head -1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' || echo "unknown")
    check_pass "Homebrew" "v${BREW_VER}"
else
    check_fail "Homebrew" "未安装 — 后续安装依赖需要它"
fi
echo ""

# ─── 3. Node.js ───
echo -e "  ${BOLD}[3/4] Node.js${NC}"
if command -v node &>/dev/null; then
    NODE_VER=$(node --version 2>/dev/null | sed 's/v//')
    if version_gte "$NODE_VER" "18.0.0"; then
        check_pass "Node.js" "v${NODE_VER}"
    else
        check_warn "Node.js" "v${NODE_VER} (需要 >= 18.0)"
    fi
else
    check_fail "Node.js" "未安装 (需要 >= 18.0)"
fi

if command -v npm &>/dev/null; then
    NPM_VER=$(npm --version 2>/dev/null)
    check_pass "npm" "v${NPM_VER}"
else
    if command -v node &>/dev/null; then
        check_warn "npm" "未找到 (通常随 Node.js 一起安装)"
    else
        check_fail "npm" "未安装"
    fi
fi
echo ""

# ─── 4. Rust ───
echo -e "  ${BOLD}[4/4] Rust${NC}"
if command -v rustc &>/dev/null; then
    RUST_VER=$(rustc --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' || echo "unknown")
    if version_gte "$RUST_VER" "1.75.0"; then
        check_pass "Rust" "v${RUST_VER}"
    else
        check_warn "Rust" "v${RUST_VER} (需要 >= 1.75)"
    fi
else
    check_fail "Rust" "未安装 (需要 >= 1.75)"
fi

if command -v cargo &>/dev/null; then
    CARGO_VER=$(cargo --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' || echo "unknown")
    check_pass "Cargo" "v${CARGO_VER}"
else
    if ! command -v rustc &>/dev/null; then
        check_fail "Cargo" "未安装 (随 Rust 一起安装)"
    fi
fi

# 检查 Tauri CLI（通过 npm）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [[ -f "${SCRIPT_DIR}/node_modules/.bin/tauri" ]]; then
    TAURI_VER=$("${SCRIPT_DIR}/node_modules/.bin/tauri" --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || echo "unknown")
    check_pass "Tauri CLI (npm)" "v${TAURI_VER}"
elif [[ -f "${SCRIPT_DIR}/package.json" ]]; then
    check_warn "Tauri CLI" "未安装 — 运行 npm install 即可"
fi
echo ""

# ─── 辅助工具 ───
echo -e "  ${BOLD}辅助工具${NC}"
if command -v git &>/dev/null; then
    GIT_VER=$(git --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || echo "unknown")
    check_pass "Git" "v${GIT_VER}"
else
    check_warn "Git" "未安装 (可选但推荐)"
fi

if command -v curl &>/dev/null; then
    check_pass "curl" "已安装"
else
    check_warn "curl" "未安装"
fi
echo ""

# ── 汇总 ──
echo -e "  ${BOLD}══════════════════════════════════════════${NC}"
echo -ne "  检测完成:  "
echo -ne "${GREEN}${PASSED} 通过${NC}  "
[[ $WARNED -gt 0 ]] && echo -ne "${YELLOW}${WARNED} 警告${NC}  "
[[ $FAILED -gt 0 ]] && echo -ne "${RED}${FAILED} 缺失${NC}  "
echo ""
echo ""

if [[ $FAILED -gt 0 ]] || [[ $WARNED -gt 0 ]]; then
    echo -e "  ${YELLOW}${BOLD}发现缺失或不满足要求的环境${NC}"
    echo ""
    echo -e "  缺失项目:"
    for item in "${MISSING_ITEMS[@]}"; do
        echo -e "    ${RED}•${NC} $item"
    done
    echo ""
    echo -e "  ${BOLD}是否自动安装缺失的环境？${NC}"
    echo ""

    # 查找 install-env.sh
    SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
    INSTALL_SCRIPT="${SCRIPT_DIR}/install-env.sh"

    if [[ -f "$INSTALL_SCRIPT" ]]; then
        read -rp "  输入 Y 执行自动安装，N 退出 [Y/n]: " answer
        answer=${answer:-Y}
        if [[ "$answer" =~ ^[Yy]$ ]]; then
            echo ""
            chmod +x "$INSTALL_SCRIPT"
            exec bash "$INSTALL_SCRIPT"
        else
            echo ""
            echo -e "  ${BLUE}ℹ${NC}  你也可以稍后手动运行: ./install-env.sh"
            echo ""
        fi
    else
        echo -e "  ${BLUE}ℹ${NC}  未找到 install-env.sh 脚本"
        echo -e "  请从项目目录获取后运行: ${CYAN}./install-env.sh${NC}"
        echo ""
    fi
else
    echo -e "  ${GREEN}${BOLD}✔ 所有环境检测通过！可以开始开发了${NC}"
    echo ""
    echo -e "  运行以下命令开始开发:"
    echo -e "    ${CYAN}npm install${NC}              # 安装项目依赖（含 Tauri CLI）"
    echo -e "    ${CYAN}npm run tauri dev${NC}        # 启动开发模式"
    echo ""
fi
