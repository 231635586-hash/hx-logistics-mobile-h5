<script setup lang="ts">
/**
 * 派车单卡 — 列表/工作台通用 (v3.0 · 通用化扩展)
 * --------------------------------------------------------------
 * 用途：
 *   - 司机端：MyDispatchesTab（mode=list） / GpsTab（mode=compact）
 *   - 业务员端：WorkbenchTab 最近订单（mode=compact）/ MyDispatchesTab 完整版
 *
 * 用法：
 *   <!-- 司机端（保持 v2.0 行为） -->
 *   <DispatchCard :item="d" @tap="..." @queue="..." />
 *
 *   <!-- 业务员端 完整模式（含 timeline + 详情/取消按钮） -->
 *   <DispatchCard
 *     :item="d"
 *     mode="list"
 *     show-flow-timeline
 *     show-actions
 *     @view-detail="..." @cancel="..."
 *   />
 *
 *   <!-- 工作台 最近订单 紧凑模式 -->
 *   <DispatchCard :item="d" mode="compact" show-actions @view-detail="..." />
 *
 * v3.0 改进：
 *   - 增加 showFlowTimeline / showActions props（默认 false，向后兼容司机端）
 *   - 增加 viewDetail / cancel 事件（业务员端用）
 *   - tap 事件触发时同时 emit viewDetail（保持司机端 @tap 不变行为）
 *   - 5 节点状态流转 timeline 内聚在卡片内（业务员端用）
 *   - 取消按钮自动按状态权限判断（仅 draft/pending_confirm/confirmed 可点）
 */

import { computed } from 'vue'
import StatusTag from './StatusTag.vue'
import { DISPATCH_STATUS_MAP } from '@/constants/dispatchStatus'
import type { DispatchMock, DispatchStatus } from '@/mock/dispatches'

interface Props {
  item: DispatchMock
  /** 显示模式：list = 完整信息 / compact = 工作台紧凑 */
  mode?: 'list' | 'compact'
  /** 是否显示 5 节点状态流转 timeline（业务员端用，默认 false） */
  showFlowTimeline?: boolean
  /** 是否显示【详情 / 取消】操作按钮（默认 false） */
  showActions?: boolean
  /** 是否允许显示取消按钮（仅 showActions=true 时生效，默认 true） */
  showCancel?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  mode: 'list',
  showFlowTimeline: false,
  showActions: false,
  showCancel: true,
})

const emit = defineEmits<{
  (e: 'tap', item: DispatchMock): void
  /** D-Fix-10：司机点 [扫码排队] → 触发 markYardQueuedByScan */
  (e: 'queue', item: DispatchMock): void
  /** 业务员端：点详情时触发（与 tap 等价，语义化命名） */
  (e: 'viewDetail', item: DispatchMock): void
  /** 业务员端：点取消时触发（仅状态可取消时按钮显示） */
  (e: 'cancel', item: DispatchMock): void
}>()

/** 当前订单对应业务 cssClass（pending / entering / loading / leaving / transit / completed / cancelled） */
const cssClass = computed(() => DISPATCH_STATUS_MAP[props.item.status].cssClass)
const edgeClass = computed(() => `edge-${cssClass.value}`)

/** 5 节点状态流转（业务员端 timeline 用） */
const flowNodes = [
  { key: 'pending_confirm', label: '已创建' },
  { key: 'confirmed', label: '已确认' },
  { key: 'dispatched', label: '已派车' },
  { key: 'entering', label: '司机入场' },
  { key: 'driver_confirmed', label: '已确认完成' },
] as const

function getFlowIndex(status: DispatchStatus): number {
  const idx = flowNodes.findIndex((n) => n.key === status)
  if (idx >= 0) return idx
  if (['loading', 'leaving', 'in_transit', 'driver_confirmed', 'completed'].includes(status)) {
    return 3 // 已派车之后
  }
  return -1
}

/** 取消按钮权限：草稿/待确认/已确认 状态可取消 */
function canCancel(status: DispatchStatus): boolean {
  return ['draft', 'pending_confirm', 'confirmed'].includes(status)
}

/** 日期格式化（业务员端时间线用） */
function formatDate(iso?: string): string {
  if (!iso) return '-'
  const d = new Date(iso.replace(' ', 'T'))
  if (isNaN(d.getTime())) return '-'
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/** 司机端时间格式化（今天 HH:mm / 昨天 / N 天前 / M月D日） */
function formatTime(iso: string): string {
  if (!iso) return '-'
  const d = new Date(iso.replace(' ', 'T'))
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const day = 86400000
  if (diff < day) {
    return `今天 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  }
  if (diff < day * 2) return '昨天'
  if (diff < day * 7) return `${Math.floor(diff / day)}天前`
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

const flowIndex = computed(() => getFlowIndex(props.item.status))
const showCancelBtn = computed(() => props.showCancel && canCancel(props.item.status))

/** 整卡点击触发 tap，同时 emit viewDetail（语义化别名） */
function onCardTap() {
  emit('tap', props.item)
  emit('viewDetail', props.item)
}
</script>

<template>
  <view
    :class="['dispatch-card', edgeClass]"
    @click="onCardTap"
    role="article"
  >
    <!-- 头部：单号 + 状态 -->
    <view class="card-header">
      <text class="dispatch-no">{{ item.dispatchNo }}</text>
      <StatusTag :status="item.status" size="sm" />
    </view>

    <!-- 主体：3 类信息 -->
    <view class="card-body">
      <view v-if="mode === 'list'" class="info-row">
        <image class="info-icon" src="/static/icons/yard.svg" mode="aspectFit" />
        <text class="info-label">园区</text>
        <text class="info-value">{{ item.yardNames.join('、') }}</text>
      </view>
      <view class="info-row">
        <image class="info-icon" src="/static/icons/customer.svg" mode="aspectFit" />
        <text class="info-label">客户</text>
        <text class="info-value ellipsis">{{ item.customerName }}</text>
      </view>
      <view v-if="mode === 'list' && item.goodsSummary" class="info-row">
        <image class="info-icon" src="/static/icons/goods.svg" mode="aspectFit" />
        <text class="info-label">货物</text>
        <text class="info-value ellipsis">{{ item.goodsSummary }}</text>
      </view>
    </view>

    <!-- v3.0：业务员端 5 节点状态流转 timeline -->
    <view v-if="showFlowTimeline && mode === 'list'" class="flow">
      <view
        v-for="(node, idx) in flowNodes"
        :key="node.key"
        class="flow-node"
        :class="{
          active: idx === flowIndex,
          done: idx < flowIndex,
        }"
      >
        <view class="flow-dot"></view>
        <text class="flow-label">{{ node.label }}</text>
        <view v-if="idx !== flowNodes.length - 1" class="flow-line"></view>
      </view>
    </view>

    <!-- 底部：时间 + 方向 + chevron（司机端 compact 模式） -->
    <view v-if="!showActions && mode !== 'list'" class="card-footer">
      <view class="footer-left">
        <text class="time-text">{{ formatTime(item.expectedLoadTime) }}</text>
        <text class="direction-text">{{ item.direction }}</text>
      </view>
      <view class="arrow-icon" aria-hidden="true">›</view>
    </view>

    <!-- v3.0：业务员端【详情/取消】操作按钮（showActions=true） -->
    <view v-if="showActions" class="card-actions card-actions-buttons" @click.stop>
      <button class="btn-detail" @click="emit('viewDetail', item)">
        <image class="btn-icon" src="/static/icons/list.svg" mode="aspectFit" />
        详情
      </button>
      <button
        v-if="showCancelBtn"
        class="btn-cancel"
        @click="emit('cancel', item)"
      >取消</button>
    </view>

    <!-- D-Fix-10：司机端不需要导航按钮，只保留【扫码排队】 -->
    <view v-else-if="item.status === 'dispatched'" class="card-actions card-actions-single" @click.stop>
      <button class="btn-scan btn-scan-full" @click="emit('queue', item)">
        <text class="btn-scan-emoji" aria-hidden="true">📱</text>
        扫码排队
      </button>
    </view>

    <!-- 排队中：提示横幅 -->
    <view v-else-if="item.status === 'queued'" class="card-actions card-actions-queued" @click.stop>
      <text class="queued-tip">🚧 排队中 · 等待库房员开闸</text>
    </view>

    <!-- v0.3.0-M2.2 + P0-3：arrived 引导横幅（GPS 已到货，待司机手动拍照确认完单） -->
    <view v-else-if="item.status === 'arrived'" class="card-actions card-actions-arrived" @click.stop>
      <text class="arrived-tip">📍 已到达客户 · 待拍照确认到货</text>
    </view>
  </view>
</template>

<style scoped>
/* ============ Base ============ */
.dispatch-card {
  position: relative;
  background: var(--color-card);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  padding-left: calc(var(--space-md) + 12rpx);
  margin-bottom: var(--space-md);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  transition:
    transform var(--motion-fast) var(--ease-out-quart),
    box-shadow var(--motion-fast) var(--ease-out-quart);
}
.dispatch-card:active {
  transform: scale(0.985);
  box-shadow: var(--shadow-md);
}

/* ============ v2.0 业务状态左边框色（按 status 自动） ============ */
/* Pre-Flight §5 一致性原则：所有视觉属性都走业务 token，无硬编码 */
.dispatch-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: var(--space-sm);
  bottom: var(--space-sm);
  width: 8rpx;
  border-radius: var(--radius-sm);
  background: var(--color-divider);
}
.edge-pending::before   { background: var(--color-status-pending-text); }
.edge-entering::before  { background: var(--color-status-entering-text); }
.edge-loading::before   { background: var(--color-status-loading-text); }
.edge-leaving::before   { background: var(--color-status-leaving-text); }
.edge-transit::before   { background: var(--color-status-entering-text); }
.edge-completed::before { background: var(--color-status-completed-text); }
.edge-cancelled::before { background: var(--color-status-cancelled-text); }

/* ============ Header ============ */
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: var(--space-sm);
  border-bottom: 1rpx solid var(--color-divider);
  margin-bottom: var(--space-sm);
}
.dispatch-no {
  font-size: var(--font-size-card-title);
  font-weight: var(--fw-semibold);
  color: var(--color-text-primary);
  font-family: var(--font-family-mono);     /* 等宽，数字防抖 */
}

/* ============ Body ============ */
.card-body { margin-bottom: var(--space-sm); }
.info-row {
  display: flex;
  align-items: center;
  margin-bottom: 12rpx;
}
.info-row:last-child { margin-bottom: 0; }
.info-icon {
  width: 36rpx;
  height: 36rpx;
  color: var(--color-brand);
  flex-shrink: 0;
}
.info-label {
  font-size: var(--font-size-sub);
  color: var(--color-text-secondary);
  width: 80rpx;
  margin-left: var(--space-xs);
}
.info-value {
  flex: 1;
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  margin-left: var(--space-xs);
  min-width: 0;     /* 让 ellipsis 生效 */
}
.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ============ Footer ============ */
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: var(--space-sm);
  border-top: 1rpx dashed var(--color-divider);
}
.footer-left {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.time-text {
  font-size: var(--font-size-caption);
  color: var(--color-text-regular);
  font-family: var(--font-family-mono);     /* 等宽，数字防抖 */
}
.direction-text {
  font-size: var(--font-size-caption);
  color: var(--color-brand);
  font-weight: var(--fw-medium);
}
.arrow-icon {
  font-size: 36rpx;
  color: var(--color-text-placeholder);
  font-weight: var(--fw-regular);
  line-height: 1;
}

/* ============ Actions ============ */
.card-actions {
  display: flex;
  gap: var(--space-sm);
  margin-top: var(--space-md);
  padding-top: var(--space-md);
  border-top: 1rpx solid var(--color-divider);
}
.btn-scan {
  flex: 1;
  min-height: 72rpx;            /* Pre-Flight 第 12 项：触摸目标 ≥44dp */
  border-radius: var(--radius-md);
  font-size: var(--font-size-sub);
  font-weight: var(--fw-medium);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: none;
}
/* v2.0 关键修复：原硬编码 #fa8c16 → 业务 warn token */
.btn-scan {
  background: var(--color-warn);
  color: white;
}
/* D-Fix-10：单按钮时占满宽度（删除【导航】按钮后,只剩扫码排队） */
.btn-scan-full {
  flex: 1 1 100%;
}
.btn-scan-emoji {
  font-size: 32rpx;
  margin-right: 4rpx;
}

/* ============ Queued tip（v2.0 关键修复：3 处硬编码 hex → token） ============ */
.card-actions-queued {
  justify-content: center;
  background: var(--color-warn-bg);
  border: 1rpx solid var(--color-warn);
  border-radius: var(--radius-md);
  padding: var(--space-sm) var(--space-md);
}
.queued-tip {
  font-size: var(--font-size-sub);
  color: var(--color-warn-text);
  font-weight: var(--fw-medium);
}

/* ============ v0.3.0-M2.2 + P0-3：arrived 引导横幅（GPS 已到货） ============ */
.card-actions-arrived {
  justify-content: center;
  background: var(--color-status-entering-bg);
  border: 1rpx solid var(--color-status-entering-text);
  border-radius: var(--radius-md);
  padding: var(--space-sm) var(--space-md);
}
.arrived-tip {
  font-size: var(--font-size-sub);
  color: var(--color-status-entering-text);
  font-weight: var(--fw-medium);
}

/* ============ v3.0：业务员端 5 节点状态流转 timeline ============ */
.flow {
  display: flex;
  align-items: flex-start;
  margin-top: var(--space-md);
  padding-top: var(--space-md);
  border-top: 1rpx dashed var(--color-divider);
}
.flow-node {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
}
.flow-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: var(--color-divider);
  margin-bottom: 4rpx;
}
.flow-label {
  font-size: var(--font-size-mini);
  color: var(--color-text-placeholder);
}
.flow-line {
  position: absolute;
  top: 8rpx;
  left: 50%;
  width: 100%;
  height: 2rpx;
  background: var(--color-divider);
}
.flow-node.done .flow-dot { background: var(--color-status-completed); }
.flow-node.done .flow-label { color: var(--color-text-regular); }
.flow-node.done .flow-line { background: var(--color-status-completed); }
.flow-node.active .flow-dot {
  background: var(--role-sales);
  box-shadow: 0 0 0 6rpx var(--role-sales-light);
}
.flow-node.active .flow-label {
  color: var(--role-sales);
  font-weight: var(--font-weight-semibold);
}

/* ============ v3.0：业务员端【详情/取消】操作按钮 ============ */
.card-actions-buttons {
  display: flex;
  gap: var(--space-sm);
}
.btn-detail {
  flex: 1;
  min-height: 88rpx; /* mobile-design-system 触摸目标 */
  background: var(--color-brand-bg);
  color: var(--role-sales);
  border: 1rpx solid var(--role-sales);
  border-radius: var(--radius-md);
  font-size: var(--font-size-sub);
  font-weight: var(--font-weight-medium);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}
.btn-cancel {
  flex: 1;
  min-height: 88rpx;
  background: var(--color-card);
  color: var(--color-danger);
  border: 1rpx solid var(--color-danger);
  border-radius: var(--radius-md);
  font-size: var(--font-size-sub);
  font-weight: var(--font-weight-medium);
}
.btn-icon {
  width: 28rpx;
  height: 28rpx;
}

/* ============ Reduced-motion 降级（Pre-Flight 第 5 项强制） ============ */
@media (prefers-reduced-motion: reduce) {
  .dispatch-card,
  .dispatch-card:active {
    transform: none;
    box-shadow: var(--shadow-sm);
    transition: none;
  }
}
</style>
