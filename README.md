# 小雅管家 — AList 可视化管理工具

一键搭建和管理你的私人影视库，兼容 macOS 和 Windows。

---

## 项目架构

```
xiaoya-manager/
├── src-tauri/              # Rust 后端
│   ├── src/
│   │   ├── main.rs         # 入口
│   │   ├── lib.rs          # Tauri 命令注册
│   │   ├── docker.rs       # Docker 管理（跨平台）
│   │   ├── token.rs        # Token 读写
│   │   └── monitor.rs      # 后台健康监控
│   ├── Cargo.toml
│   ├── build.rs
│   └── tauri.conf.json
├── src/                    # React 前端
│   ├── components/
│   │   ├── wizard/         # 引导向导（4步）
│   │   │   ├── Welcome.tsx      # 欢迎页
│   │   │   ├── DockerCheck.tsx  # Docker 环境检测
│   │   │   ├── LoginStep.tsx    # 阿里云盘扫码登录
│   │   │   ├── FolderStep.tsx   # 转存文件夹设置
│   │   │   └── Launching.tsx    # 启动进度
│   │   └── dashboard/      # 状态面板
│   │       ├── Dashboard.tsx    # 主面板
│   │       ├── StatusCard.tsx   # 实时状态灯
│   │       ├── QuickActions.tsx # 一键操作
│   │       └── LogViewer.tsx    # 日志查看器
│   ├── hooks/useTauri.ts   # Tauri IPC 封装 + 事件监听
│   ├── types/index.ts      # TypeScript 类型定义
│   ├── App.tsx             # 主组件（状态机）
│   ├── main.tsx            # React 入口
│   └── styles.css          # 全局样式
├── check-env.sh            # 环境检测脚本 (macOS)
├── check-env.bat           # 环境检测脚本 (Windows)
├── install-env.sh          # 环境自动安装脚本 (macOS)
├── install-env.bat         # 环境自动安装脚本 (Windows)
├── dev.bat                 # Windows 开发模式（自动配置 cargo PATH）
├── build.bat               # Windows 打包（自动配置 cargo PATH）
├── setup-nsis.bat          # NSIS 工具国内镜像安装（打包前运行）
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

---

## 快速开始

> **重要：开始之前请先运行环境检测脚本！**
> 本项目需要 Node.js、Rust 等构建环境。Tauri CLI 通过 npm 自动安装（预编译二进制，无需从源码编译）。项目自带检测和自动安装脚本，跑一个命令就能全部搞定。
> 
> **注意：** Docker Desktop 是运行时依赖（应用启动后用来运行小雅容器），打包阶段不需要。应用首次运行时会自动引导你安装和启动 Docker。

---

### 第一步：运行环境检测（必须）

打开终端（macOS）或命令提示符（Windows），进入项目目录，运行检测脚本：

**macOS：**

```bash
cd xiaoya-manager
chmod +x check-env.sh install-env.sh
./check-env.sh
```

脚本会逐项检测你的电脑是否安装了所需环境。如果一切就绪，会直接告诉你"可以开始开发了"。如果有缺失项，脚本会列出清单并问你：

```
是否自动安装缺失的环境？[Y/n]:
```

输入 `Y` 回车，脚本会自动调用 `install-env.sh`，帮你把缺的全部装好。装完后再跑一次 `./check-env.sh` 确认全部通过。

**Windows：**

```powershell
cd xiaoya-manager
check-env.bat
```

双击 `check-env.bat` 也能运行。如果检测出缺失项，需要右键 `install-env.bat` → **"以管理员身份运行"** 来自动安装。装完后再跑一次 `check-env.bat` 确认全部通过。

**检测项一览：**

| 检测项 | macOS | Windows | 说明 |
|--------|-------|---------|------|
| 操作系统 | macOS 版本 + 芯片架构 | Windows 10/11 | 确认系统兼容 |
| 包管理器 | Homebrew | winget | 后续安装依赖的基础 |
| Node.js | >= 18.0 | >= 18.0 | 前端构建 + Tauri CLI |
| Rust | >= 1.75 | >= 1.75 | Tauri 后端编译 |
| MinGW-w64 | — | dlltool 等工具 | Windows GNU 工具链编译依赖 |
| Git | 已安装 | 已安装 | 可选但推荐 |

> Tauri CLI 通过 `npm install` 自动安装（`@tauri-apps/cli` npm 包），无需单独处理。
> Docker Desktop 是应用运行时依赖，首次启动应用时会自动检测和引导安装。

> 只有当检测脚本显示 **"All checks passed"** 后，才能进行下面的步骤。

---

### 第二步：安装项目依赖

```bash
npm install
```

这会安装所有前端依赖和 Tauri CLI（`@tauri-apps/cli`），几分钟内完成。

### 第三步：开发模式运行

**macOS / Linux：**

```bash
npm run tauri dev
```

**Windows：**

```
dev.bat
```

> Windows 推荐使用 `dev.bat`，它会自动配置 cargo 路径，避免"cargo metadata: program not found"错误。

这会同时启动 Vite 开发服务器（前端热更新）和 Rust 后端。首次编译 Rust 需要几分钟。

### 第四步：构建生产版本

> **Windows 用户注意：** 首次打包前请先运行 `setup-nsis.bat`，通过国内镜像预下载 NSIS 工具包，避免从 GitHub 下载超时。

**macOS / Linux：**

```bash
npm run tauri build
```

**Windows：**

```
build.bat
```

构建完成后，安装包位置：

- **macOS**: `src-tauri/target/release/bundle/macos/小雅管家.app` 和 `.dmg`
- **Windows**: `src-tauri\target\release\bundle\msi\小雅管家_x64.msi` 和 `nsis` 安装程序

---

## 环境要求

运行 `check-env.sh`（macOS）或 `check-env.bat`（Windows）即可查看所有构建环境要求。Docker Desktop 是运行时依赖，应用首次启动时会自动检测并引导安装。

---

## 功能说明

### 引导向导（首次使用）

应用首次打开时，会引导用户完成四步配置，全程无需理解任何技术概念：

| 步骤 | 页面 | 用户操作 |
|------|------|----------|
| 欢迎页 | 产品介绍 | 点击"开始配置" |
| 第 1 步 | Docker 环境检测 | 自动检测，未安装时引导下载，未运行时提供"帮我启动"按钮 |
| 第 2 步 | 登录阿里云盘 | 打开扫码页面 → 手机扫码 → 粘贴授权码（两个子步骤） |
| 第 3 步 | 文件夹设置 | 默认使用"小雅转存"自动创建，也可选已有文件夹 |
| 启动 | 一键部署 | 自动拉取镜像 → 启动容器 → 等待就绪 → 进入面板 |

如果用户已有配置且 Docker 正在运行，应用会跳过向导直接进入状态面板。

### 状态面板（日常使用）

**实时状态灯** — 根据后台监控事件动态变化：绿色 = 服务正常运行，黄色 = 启动中或登录过期，红色 = Docker 未运行或服务已停止。状态灯带脉冲动画，一目了然。

**访问地址** — 显示本机地址（localhost）、局域网地址（自动获取 IP）、WebDAV 地址，每个地址旁有"复制"和"打开"按钮。同时显示 WebDAV 用户名和密码。

**快捷操作** — 三个大按钮：重启服务（服务异常时使用）、更新到最新版（获取最新影视资源）、重新登录（账号过期时重新授权）。每个按钮都有简短说明，用户不需要理解背后发生了什么。

**电视观看指南** — 内置 Infuse / VidHub 的配置说明，告诉用户如何在电视上连接 WebDAV 观看。

**日志查看器** — 默认折叠，展开后显示最近 80 行容器日志，每 10 秒自动刷新，供高级用户排查问题。

### 后台监控与异常提醒

程序启动后自动开启后台监控线程，每 5 秒检测一次：

- Docker Desktop 是否运行
- 小雅容器是否存活
- AList 服务是否可访问（HTTP 健康检查）
- Token 是否过期（扫描容器日志中的错误关键词）

发现异常时，顶部弹出通知条，附带对应操作按钮：

| 异常类型 | 通知内容 | 操作按钮 |
|---------|---------|---------|
| Token 过期 | "阿里云盘登录已过期，请重新登录以恢复服务" | 重新登录 |
| 容器异常退出 | "小雅服务意外退出，请点击重启按钮恢复" | 一键重启 |
| Docker 被关闭 | "Docker Desktop 已关闭，请重新启动" | 启动 Docker |

通知 8 秒后自动消失，也可以手动忽略。

---

## 跨平台兼容性

后端 Rust 代码针对 macOS 和 Windows 做了完整适配：

| 特性 | macOS | Windows |
|------|-------|---------|
| Docker 检测 | `docker info` | `docker info` |
| Docker 启动 | `open -a Docker` | 启动 `Docker Desktop.exe` |
| 数据目录 | `~/xiaoya` | `%USERPROFILE%\xiaoya` |
| 局域网 IP | `ipconfig getifaddr en0/en1` | `ipconfig` 解析 IPv4 |
| 打开浏览器 | `open <url>` | `cmd /c start <url>` |
| 环境安装 | Homebrew + curl | winget + 直接下载 |
| 打包格式 | .app / .dmg | .msi / .exe (NSIS) |

---

## 自定义配置

### 修改端口

编辑 `src-tauri/src/docker.rs`，修改 `ALIST_PORT` 常量：

```rust
const ALIST_PORT: u16 = 5678; // 改为你想要的端口
```

### 修改镜像源

同样在 `docker.rs` 中修改 `IMAGE_NAME`：

```rust
const IMAGE_NAME: &str = "xiaoyaliu/alist:latest"; // 改为其他镜像
```

### 修改应用图标

将图标文件放入 `src-tauri/icons/` 目录，支持 png / icns / ico 格式。可使用 Tauri 提供的图标生成命令：

```bash
npx tauri icon path/to/your-icon.png
```

### 修改监控间隔

编辑 `src-tauri/src/monitor.rs`，修改 `POLL_INTERVAL_SECS` 常量：

```rust
const POLL_INTERVAL_SECS: u64 = 5; // 秒，改为其他值
```

---

## 常见问题

**Q: Windows 上 cargo metadata: program not found**
这是因为 cargo 路径没有在当前终端的 PATH 中。使用 `dev.bat` 或 `build.bat` 运行即可，它们会自动配置 cargo 路径。

**Q: Windows 打包时 NSIS 下载超时**
首次打包需要从 GitHub 下载 NSIS 工具包（约 2.3MB），国内网络可能超时。解决方法：打包前先运行 `setup-nsis.bat`，它会通过国内镜像自动下载并配置好 NSIS 工具。

**Q: 编译时报 Rust 依赖错误**
确保 Rust 版本 >= 1.75，运行 `rustup update` 更新。

**Q: Windows 上找不到 WebView2**
Windows 10 1803 及以上版本已内置。旧版本从 [微软官网](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) 下载安装。

**Q: macOS 提示"无法验证开发者"**
系统设置 → 隐私与安全性 → 点击"仍然打开"。

**Q: 前端热更新不生效**
确保 1420 端口未被占用：`lsof -i :1420`（macOS）或 `netstat -ano | findstr 1420`（Windows）。

**Q: check-env.sh 报权限不足**
运行 `chmod +x check-env.sh install-env.sh` 添加执行权限。

**Q: Windows 安装脚本提示需要管理员权限**
右键 `install-env.bat`，选择"以管理员身份运行"。

**Q: Docker Desktop 安装后检测不到**
安装完成后需要手动启动一次 Docker Desktop 并完成初始化（同意协议等），之后脚本就能自动检测到了。

---

## 技术栈

- **Tauri 2.x** — 桌面应用框架，打包体积小、资源占用低
- **React 18** — 前端 UI 框架
- **TypeScript** — 类型安全
- **Vite** — 前端构建，毫秒级热更新
- **Rust** — 后端逻辑，安全高效
- **Docker** — 容器运行时

## License

MIT
