# 华翔物流 H5 · 开发备忘（DEVELOPER_NOTES）

> hx-logistics-h5 项目增量记录 / 重要设计决策 / 后端对接位置。
> 每次大版本变更或新增功能模块，更新本文件。

---

## 2026-07-22 · M2 阶段：司机订单分享链接（Web→H5 跨项目链路）

### 业务背景

司机不在钉钉环境，PC 端业务员/物流公司确认订单后需要把订单详情链接发给司机，让司机在自己手机上打开 H5 端查看订单。

### 完整流程

```
┌──────────────────────────────────────────────────────────┐
│  Web 端（hx-order-system）                                │
│  全部订单页 / 调度页                                       │
│                                                            │
│  1. 订单 confirmed 后                                       │
│     → 操作栏出现【生成链接】按钮（LinkOutlined 图标）      │
│  2. 点【生成链接】                                         │
│     → useShareLinkStore.generateLink(orderId)              │
│     → 弹窗 <GenerateLinkModal>                              │
│        · 二维码（qrcode.react）                            │
│        · 完整 URL（VITE_H5_BASE_URL + 路径）               │
│        · 复制按钮（clipboard API + execCommand 降级）      │
│        · 元信息：生成时间 / 访问次数 / 已校验手机号        │
└──────────────────────────────────────────────────────────┘
                            ↓ (司机扫码 / 复制链接)
┌──────────────────────────────────────────────────────────┐
│  H5 端（hx-logistics-h5）                                  │
│  /pages/driver/link-verify/index                           │
│                                                            │
│  1. URL: ?orderId=DCxxx&token=xxx                          │
│  2. order-detail onLoad 调 verifyToken()                  │
│     - 未通过 → redirectTo link-verify 页                  │
│  3. link-verify 输入手机号 + 验证码（演示：123456）       │
│     - 通过 → saveVerified(orderId, phone)                  │
│            → redirectTo 详情页                              │
│  4. 二次访问 → 命中本地缓存 → 直接进入详情                  │
└──────────────────────────────────────────────────────────┘
```

### Mock 数据持久化键

| 键 | 项目 | 内容 | 用途 |
|---|------|------|------|
| `hx-share-links` | Web 端 | `{ orderId: { token, createdAt, accessCount, verifiedPhones, expiredAt } }` | shareLinkStore 持久化 |
| `hx_share_verified_${orderId}` | H5 端 | `{ phone, verifiedAt }` | link-verify 校验通过后缓存 |

### 后端对接位置（真实阶段）

| 当前 | 真实阶段 |
|------|---------|
| `useShareLinkStore.generateLink(orderId)` | `POST /api/dispatch/:id/share-link` |
| `useShareLinkStore.markVerified(orderId, phone)` | `POST /api/dispatch/verify { orderId, phone }` |
| `useShareLinkStore.checkOrderCompleted(orderId)` | `GET /api/dispatch/:id` 检查 status |
| `shareLinkGuard.verifyToken(orderId, token)` | `POST /api/dispatch/verify { orderId, token }` |
| `shareLinkGuard.verifyPhoneCode(phone, code)` | `POST /api/sms/verify { phone, code }` |

### 关键文件清单

| 项目 | 文件 | 说明 |
|------|------|------|
| hx-order-system | `src/stores/shareLink.ts` | mock store（zustand + persist） |
| hx-order-system | `src/components/GenerateLinkModal.tsx` | 分享弹窗（antd Modal + qrcode.react） |
| hx-order-system | `src/features/marketing/dispatch/DispatchListPage.tsx` | 营销业务员视图接入 |
| hx-order-system | `src/features/logistics/dispatch/DispatchSchedulePage.tsx` | 物流公司调度页接入 |
| hx-order-system | `.env.development` | `VITE_H5_BASE_URL=http://localhost:5182` |
| hx-logistics-h5 | `src/utils/shareLinkGuard.ts` | token 校验 + 手机号校验工具 |
| hx-logistics-h5 | `src/pages/driver/link-verify/index.vue` | 手机号验证页 |
| hx-logistics-h5 | `src/pages/driver/order-detail/index.vue` | onLoad 接入 verifyToken |
| hx-logistics-h5 | `src/pages.json` | 加 link-verify 路由 |

### 端到端验证步骤

1. **Web 端启动**：`cd hx-order-system && npm run dev` → 访问 http://localhost:5178
2. **登录**：admin / admin（mock 鉴权）
3. **找一条 confirmed 订单** → 操作栏点【生成链接】
4. **弹窗验证**：
   - 二维码（180rpx，可扫码）
   - 完整 URL（点击复制按钮）
   - 元信息：永久有效 / 访问次数 0
5. **H5 端验证**：复制 URL → 浏览器无痕窗口打开
6. **预期行为**：
   - 第一次访问 → 跳 link-verify 页
   - 输入手机号 `13800000000` + 验证码 `123456`
   - 点击"验证并查看订单" → 跳详情页
7. **再次访问同 URL**：直接进入详情（localStorage 缓存命中）
8. **故意篡改 token**：跳 link-verify 页重新校验

### 复用技术

- Web：`qrcode.react@^4.2.0`（已装）、`zustand + persist({ name: 'hx-share-links' })`
- H5：`uni.getStorageSync/setStorageSync`（受 `cacheVersion.ts` MANAGED_KEYS 管控）
- 模式：参考 `src/stores/auth.ts` 的 zustand persist 模板 + `src/stores/driver.ts` 的 localStorage 模式

---

## 2026-07-21 · P2-1：库存功能完全对齐 Web 端（hx-order-system）

### 业务对齐
库存功能 7 个 commit 落地，30+ 字段、33 条工业品 mock、Pinia inventory store、5 段分组表单、库龄着色、状态 Tab 筛选。

### 关键文件
- `src/types/shared/inventory.ts`：30+ 字段定义
- `src/mock/inventory.ts`：33 条 mock（王晓东 28 条 + 陈丽娟 5 条演示多业务员）
- `src/stores/inventory.ts`：持久化 Pinia store
- `src/pages/salesperson/tabs/InventoryTab.vue`：列表 + 5 状态 Tab + 库龄着色
- `src/pages/salesperson/tabs/InventoryFormModal.vue`：5 段分组表单 + 重量自动算 + 客户 AutoComplete

### 缓存版本
- CACHE_VERSION: `2026-07-22.2`
- MANAGED_KEYS 增加 `inventory_state`

---

## 2026-07-22 · UI 优化批次（库存/调车单/工作台）

### P0/P1/P2 共 8 个 commit
1. AppButton sm 触摸目标 64→72rpx + danger 用 token
2. InventoryFormModal 8 处 #ff4d4f → var(--color-danger)
3. role-select 三角色背景改用 var(--role-*)
4. driver order-detail 清理硬编码色值
5. EmptyState v2 文案统一模板
6. 库存卡片密度优化
7. AppChip 通用组件
8. StatusTag v2 通用化

### 工作台扩展
- DispatchCard 通用化（司机/业务员复用）
- WorkbenchTab 加 4 块：库存概览 / 订单详情单 KPI / 最近订单 / 修复轨迹
- 调车单 / 库存两个 Tab 改用 DispatchCard 共享组件

---

## 2026-07-22 · Modal 反复被遮挡根因（避免再犯）

详见 `~/.claude/projects/-Users-roro-Vibe-coding/memory/uni-app-h5-modal-bottom-sheet-pitfalls.md`

三条踩坑链：
1. 居中 + max-height 90vh → 底部按钮被遮
2. `<scroll-view flex:1>` → 撑爆容器（uni-app H5 端不可靠）
3. `height: 100vh` → mobile 浏览器只渲染 70-80% 屏（vh 被地址栏影响）

正确模板：fixed inset:0 外层 + absolute inset:0 内层 + 普通 view + overflow-y:auto + flex:1 1 0 + min-height:0

---

## 核心项目配置

- **端口**：5181（H5 端，演示运行在 5182）
- **基础色**：`--role-driver`（蓝）/`--role-sales`（青）/`--role-company`（橙）
- **多主题 preset**：`data-theme="business"`（商务灰）/`data-theme="health"`（健康绿）
- **缓存版本管控**：`src/utils/cacheVersion.ts` 的 `ensureCacheVersion()`
- **持久化模式**：所有 store 写 action 手动 `saveToStorage`，读从 `loadFromStorage()`