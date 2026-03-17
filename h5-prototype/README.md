# AI-Werewolf H5 Demo

基于 `H5_PROTOTYPE_TECHNICAL_DESIGN.md` 与 `GDD.md` 落地的本地可玩 Demo。

## 当前实现

- `React + Vite + TypeScript` 前端工程
- 本地 `DemoAuthorityEngine`，模拟服务端权威规则裁定
- 10 人标准板子：狼人 3、预言家 1、女巫 1、猎人 1、村民 4
- 登录 / 大厅 / 匹配 / 身份揭示 / 局内 / 复盘完整闭环
- AI 补位、顺序发言、白天投票、夜间技能、猎人反击、胜负结算
- 局后复盘：3 个关键转折点 + 1 条建议
- 麦克风预检测、浏览器 TTS、断线恢复 UI、环境变量预留

## 本地运行

1. 复制环境文件：

```bash
cp .env.example .env.local
```

2. 安装依赖：

```bash
npm install
```

3. 启动开发环境：

```bash
npm run dev
```

4. 构建验证：

```bash
npm run build
```

## 环境变量

关键配置在 `.env.example`：

- `VITE_API_BASE_URL`：未来 API 网关地址
- `VITE_WS_URL`：未来房间同步 WebSocket 地址
- `VITE_RTC_PROVIDER`：RTC 供应商标识，当前默认 `mock`
- `VITE_RTC_APP_ID`：预留 RTC App ID
- `VITE_ENABLE_MIC_PRECHECK`：是否启用大厅麦克风检测
- `VITE_ENABLE_BROWSER_TTS`：是否启用浏览器 TTS
- `VITE_ENABLE_DEBUG_PANEL`：是否显示局内调试透视
- `VITE_DEMO_SPEED`：Demo 节奏倍率，值越大流程越快

## 说明

- 当前是浏览器本地 mock 版，不依赖真实后端和 RTC。
- 规则真相保留在 `src/domain/engine.ts`，页面只消费 `player-scoped` 快照。
- 后续如果接正式服务端，优先替换 store 里的 engine 接入层，而不是直接改页面。
