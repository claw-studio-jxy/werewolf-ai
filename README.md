# AI-Werewolf (狼人杀 AI 陪玩)

> 面向重逻辑狼人杀玩家的高拟真 AI 陪玩竞技手游

## 项目概述

一款以高拟真 AI 陪玩为核心的狼人杀手机游戏，让玩家无需凑人也能随时获得接近真人竞技局的博弈体验。

### 核心卖点

- **高拟真 AI 陪玩**：AI 非全知、可犯错、有风格，能形成「像真人」的博弈对抗
- **公平可验证竞技环境**：AI 推理证据可追溯，评分与处罚可解释
- **强复盘成长闭环**：局后复盘给出关键转折点与可执行建议

### 目标用户

狼人杀老玩家（重逻辑、重竞技），核心痛点是组局成本高、难以随时获得高质量对局。

## 技术栈

| 模块 | 技术 | 说明 |
|------|------|------|
| 客户端 | Unity (C#) | 跨平台，语音与 UI 生态完善 |
| 服务端 | Node.js (TypeScript) | 实时通信与游戏逻辑 |
| 游戏逻辑 | TypeScript | 独立可测试的规则引擎 |
| AI 引擎 | Python / TypeScript | AI 决策、人格系统 |
| 通信协议 | WebSocket + Protobuf | 实时状态同步 |
| 语音 | 实时语音 SDK (TBD) | 低延迟语音通道 |

## 项目结构

```
werewolf-ai/
├── docs/design/       GDD 和设计文档
├── server/            游戏服务端 (Node.js/TypeScript)
├── game-logic/        独立游戏规则引擎
├── ai-engine/         AI 决策引擎
├── h5-prototype/      H5 原型 Demo（React + Vite + TypeScript）
├── shared/proto/      共享类型和协议定义
└── scripts/           构建和部署脚本
```

## H5 原型 Demo

仓库中新增了 `h5-prototype/`，用于承载基于 `H5_PROTOTYPE_TECHNICAL_DESIGN.md` 落地的本地可玩 Demo：

- 10 人标准板子完整闭环：昼夜、发言、投票、夜间技能、猎人反击、复盘
- 前端内置 authority engine，用于本地联调和玩法验证
- 预留 `.env.example`、WebSocket、RTC、TTS、断线恢复的接入位

单独运行方式：

```bash
cd h5-prototype
cp .env.example .env.local
npm install
npm run dev
```

## 开发路线

| 阶段 | 目标 | 预计周期 |
|------|------|----------|
| M1: 灰盒原型 | 规则状态机 + 基础匹配 + AI 可跑通 | 4-6 周 |
| M2: 垂直切片 | 完整一局体验（语音/投票/结算/复盘 v1） | 4 周 |
| M3: Alpha | 排位+快速模式、评分系统、反作弊基础 | 4 周 |
| M4: Beta | AI 人格扩展、体验打磨、稳定性优化 | 4 周 |
| M5: Release | 上线版本、监控告警、运营准备 | 2-4 周 |

## MVP 定义

- 10 人标准板子（狼人 3、预言家 1、女巫 1、猎人 1、村民 4）
- 排位与快速两种匹配模式
- AI 补位 + AI 人格池（至少 4 类）
- 三线信息轴（发言/投票/结算）
- 局后复盘 v1（3 个关键转折点 + 1 条行动建议）

## 开发

```bash
# 安装依赖
npm install

# 运行测试
npm test

# 启动开发服务器
npm run dev
```

## 许可证

MIT
