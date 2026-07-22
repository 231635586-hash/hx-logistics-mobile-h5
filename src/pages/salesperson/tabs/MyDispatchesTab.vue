<script setup lang="ts">
/**
 * v0.3.0-M2.2 + P1-2：业务员调车单管理 Tab
 *
 * 内容：我创建的调车单列表 + 状态/方向筛选 + 详情/取消按钮
 *
 * P1-2 升级（业务员调车单管理）：
 *  - 6 状态筛选（全部/待确认/已确认/运输中/已完成/已取消）
 *  - 方向筛选（按 direction 去重）
 *  - 卡片加【详情】按钮（跳 driver/order-detail 复用）
 *  - 取消按钮（仅 draft/pending_confirm/confirmed 可点）
 *
 * 数据：dispatches (props from salesperson/index.vue, 已按 salespersonId 筛选)
 */

import { computed, ref } from 'vue'
import type { DispatchMock, DispatchStatus } from '@/mock/dispatches'
import { DISPATCH_STATUS_MAP } from '@/constants/dispatchStatus'
import EmptyState from '@/components/EmptyState.vue'
import AppButton from '@/components/AppButton.vue'

type StatusFilter = 'all' | 'pending_confirm' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'

const props = defineProps<{
  dispatches: DispatchMock[]
}>()

const emit = defineEmits<{
  (e: 'switchTab', tab: 'create' | 'me'): void
  (e: 'viewDetail', item: DispatchMock): void
  (e: 'cancel', item: DispatchMock): void
}>()

// ===== 排序 + 筛选 =====
const sortedDispatches = computed(() => {
  return [...props.dispatches].sort((a, b) => b.id.localeCompare(a.id))
})

const statusFilter = ref<StatusFilter>('all')
const directionFilter = ref<string>('all')

const availableDirections = computed(() => {
  const set = new Set<string>()
  props.dispatches.forEach((d) => set.add(d.direction))
  return Array.from(set).sort()
})

const filteredDispatches = computed(() => {
  let list = sortedDispatches.value
  // 状态筛选
  if (statusFilter.value === 'pending_confirm') {
    list = list.filter((d) => d.status === 'pending_confirm')
  } else if (statusFilter.value === 'confirmed') {
    list = list.filter((d) => d.status === 'confirmed')
  } else if (statusFilter.value === 'in_progress') {
    list = list.filter((d) =>
      ['dispatched', 'queued', 'entering', 'loading', 'leaving', 'in_transit', 'arrived', 'driver_confirmed'].includes(d.status)
    )
  } else if (statusFilter.value === 'completed') {
    list = list.filter((d) => d.status === 'completed')
  } else if (statusFilter.value === 'cancelled') {
    list = list.filter((d) => d.status === 'cancelled')
  }
  // 方向筛选
  if (directionFilter.value !== 'all') {
    list = list.filter((d) => d.direction === directionFilter.value)
  }
  return list
})

// ===== 各状态数量（用于状态 Tab 徽章，与库存 Tab 同款） =====
// P-Fix-2：之前用 KPI 卡片展示 8/5/1，与下方 6 状态 Tab 重复；删除 KPI，仅保留状态 Tab 数量徽章。
const statusCount = computed<Record<StatusFilter, number>>(() => ({
  all: sortedDispatches.value.length,
  pending_confirm: sortedDispatches.value.filter((d) => d.status === 'pending_confirm').length,
  confirmed: sortedDispatches.value.filter((d) => d.status === 'confirmed').length,
  in_progress: sortedDispatches.value.filter((d) =>
    ['dispatched', 'queued', 'entering', 'loading', 'leaving', 'in_transit', 'arrived', 'driver_confirmed'].includes(d.status)
  ).length,
  completed: sortedDispatches.value.filter((d) => d.status === 'completed').length,
  cancelled: sortedDispatches.value.filter((d) => d.status === 'cancelled').length,
}))

// ===== 状态流转节点（5 节点，与 P0-5 之前保持一致） =====
const flowNodes = [
  { key: 'pending_confirm', label: '已创建' },
  { key: 'confirmed', label: '已确认' },
  { key: 'dispatched', label: '已派车' },
  { key: 'entering', label: '司机入场' },
  { key: 'driver_confirmed', label: '已确认完成' },
]

function getFlowIndex(status: DispatchStatus): number {
  const idx = flowNodes.findIndex((n) => n.key === status)
  if (idx >= 0) return idx
  if (['loading', 'leaving', 'in_transit', 'driver_confirmed', 'completed'].includes(status)) {
    return 3 // 已派车之后
  }
  return -1
}

// ===== 取消按钮权限 =====
function canCancel(status: DispatchStatus): boolean {
  // 草稿/待确认/已确认 状态可取消（物流公司接手后不再允许取消）
  return ['draft', 'pending_confirm', 'confirmed'].includes(status)
}

function formatDate(iso?: string): string {
  if (!iso) return '-'
  const d = new Date(iso.replace(' ', 'T'))
  if (isNaN(d.getTime())) return '-'
  return `${d.getMonth() + 1}/${d.getDate()}`
}

// ===== 筛选器配置 =====
const statusFilters: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'pending_confirm', label: '待确认' },
  { key: 'confirmed', label: '已确认' },
  { key: 'in_progress', label: '运输中' },
  { key: 'completed', label: '已完成' },
  { key: 'cancelled', label: '已取消' },
]
</script>

<template>
  <view class="tab-pane">
    <!-- ===== 状态筛选（含数量徽章，与库存 Tab 同款） ===== -->
    <scroll-view class="status-filter-row" scroll-x>
      <view
        v-for="f in statusFilters"
        :key="f.key"
        class="status-chip"
        :class="{ active: statusFilter === f.key }"
        @click="statusFilter = f.key"
      >
        <text class="status-chip-label">{{ f.label }}</text>
        <text class="status-chip-count">{{ statusCount[f.key] }}</text>
      </view>
    </scroll-view>

    <!-- ===== 方向筛选 ===== -->
    <view v-if="availableDirections.length > 1" class="direction-row">
      <text class="direction-label">方向:</text>
      <scroll-view class="direction-list" scroll-x>
        <view
          class="direction-chip"
          :class="{ active: directionFilter === 'all' }"
          @click="directionFilter = 'all'"
        >全部</view>
        <view
          v-for="d in availableDirections"
          :key="d"
          class="direction-chip"
          :class="{ active: directionFilter === d }"
          @click="directionFilter = d"
        >{{ d }}</view>
      </scroll-view>
    </view>

    <!-- ===== 空状态 ===== -->
    <view v-if="filteredDispatches.length === 0" class="empty-wrap">
      <EmptyState
        v-if="dispatches.length === 0"
        icon="/static/icons/list.svg"
        title="还没有调车单"
        desc="点右下角【+】开始录入"
      >
        <button class="empty-btn" @click="emit('switchTab', 'create')">立即创建</button>
      </EmptyState>
      <EmptyState
        v-else
        icon="/static/icons/list.svg"
        title="该筛选下没有派车单"
        desc="试试调整状态或方向筛选"
      />
    </view>

    <!-- ===== 调车单列表 ===== -->
    <view v-else class="list">
      <view v-for="d in filteredDispatches" :key="d.id" class="dispatch-card">
        <!-- 头部:订单号 + 当前状态 -->
        <view class="card-head">
          <text class="dispatch-no">{{ d.dispatchNo }}</text>
          <view :class="['status-tag', 'tag-' + DISPATCH_STATUS_MAP[d.status].cssClass]">
            {{ DISPATCH_STATUS_MAP[d.status].label }}
          </view>
        </view>

        <!-- 简明信息 -->
        <view class="info-row">
          <image class="info-icon" src="/static/icons/customer.svg" mode="aspectFit" />
          <text class="info-label">客户</text>
          <text class="info-value">{{ d.customerName }}</text>
        </view>
        <view class="info-row">
          <image class="info-icon" src="/static/icons/yard.svg" mode="aspectFit" />
          <text class="info-label">园区</text>
          <text class="info-value">{{ d.yardNames.join('、') }}</text>
        </view>
        <view class="info-row">
          <image class="info-icon" src="/static/icons/clock.svg" mode="aspectFit" />
          <text class="info-label">装货</text>
          <text class="info-value">{{ formatDate(d.expectedLoadTime) }}</text>
        </view>

        <!-- 状态流转时间线 -->
        <view class="flow">
          <view
            v-for="(node, idx) in flowNodes"
            :key="node.key"
            class="flow-node"
            :class="{
              active: idx === getFlowIndex(d.status),
              done: idx < getFlowIndex(d.status),
            }"
          >
            <view class="flow-dot"></view>
            <text class="flow-label">{{ node.label }}</text>
            <view v-if="idx !== flowNodes.length - 1" class="flow-line"></view>
          </view>
        </view>

        <!-- P1-2：操作按钮（详情 / 取消） -->
        <view class="card-actions">
          <button class="btn-detail" @click="emit('viewDetail', d)">
            <image class="btn-icon" src="/static/icons/list.svg" mode="aspectFit" />
            详情
          </button>
          <button
            v-if="canCancel(d.status)"
            class="btn-cancel"
            @click="emit('cancel', d)"
          >取消</button>
        </view>
      </view>
    </view>

    <!-- ===== 浮动新建按钮（圆形 icon FAB，仅当有调车单时显示） ===== -->
    <view v-if="props.dispatches.length > 0" class="fab-wrap" @click="emit('switchTab', 'create')">
      <image class="fab-icon" src="/static/icons/plus.svg" mode="aspectFit" />
    </view>
  </view>
</template>

<style scoped>
.tab-pane { padding-bottom: 40rpx; }

/* ===== 状态筛选（含数量徽章，与库存 Tab 同款） ===== */
.status-filter-row {
  white-space: nowrap;
  padding: var(--space-md);
  margin-bottom: var(--space-sm);
}
.status-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-xs) var(--space-md);
  margin-right: var(--space-xs);
  font-size: var(--font-size-sub);
  color: var(--color-text-secondary);
  background: var(--color-card);
  border: 1rpx solid var(--color-divider);
  border-radius: var(--radius-pill);
  min-height: 56rpx; /* 触摸目标 */
}
.status-chip.active {
  background: var(--role-sales);
  color: var(--color-text-on-brand);
  border-color: var(--role-sales);
  font-weight: var(--font-weight-semibold);
}
.status-chip-label { line-height: 1; }
.status-chip-count {
  font-size: var(--font-size-mini);
  font-family: var(--font-family-mono);
  opacity: 0.7;
}
.status-chip.active .status-chip-count { opacity: 0.85; }

/* ===== 方向筛选 ===== */
.direction-row {
  display: flex;
  align-items: center;
  padding: 0 var(--space-md);
  margin-bottom: var(--space-md);
  gap: var(--space-sm);
}
.direction-label {
  font-size: var(--font-size-sub);
  color: var(--color-text-secondary);
  flex-shrink: 0;
}
.direction-list {
  white-space: nowrap;
  flex: 1;
}
.direction-chip {
  display: inline-block;
  padding: 4rpx var(--space-sm);
  margin-right: var(--space-xs);
  font-size: var(--font-size-mini);
  color: var(--color-text-regular);
  background: var(--color-bg);
  border-radius: var(--radius-sm);
}
.direction-chip.active {
  background: var(--role-sales);
  color: var(--color-text-on-brand);
  font-weight: var(--font-weight-semibold);
}

/* ===== 空状态 ===== */
.empty-wrap {
  padding: 60rpx var(--space-md);
}
.empty-btn {
  background: var(--role-sales);
  color: var(--color-text-on-brand);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  padding: 0 var(--space-xl);
  min-height: 88rpx; /* mobile-design-system 触摸目标 */
  line-height: 88rpx;
  margin-top: var(--space-md);
}

/* ===== 调车单卡 ===== */
.list { padding: 0 var(--space-md); }
.dispatch-card {
  background: var(--color-card);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  margin-bottom: var(--space-md);
  box-shadow: var(--shadow-sm);
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: var(--space-sm);
  margin-bottom: var(--space-sm);
  border-bottom: 1rpx solid var(--color-bg);
}
.dispatch-no {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
  font-family: var(--font-family-mono);
}
.info-row {
  display: flex;
  align-items: center;
  margin-bottom: 8rpx;
}
.info-icon {
  width: 32rpx;
  height: 32rpx;
  color: var(--role-sales);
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
}

/* ===== 状态流转 ===== */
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

/* ===== 操作按钮（P1-2） ===== */
.card-actions {
  display: flex;
  gap: var(--space-sm);
  margin-top: var(--space-md);
  padding-top: var(--space-md);
  border-top: 1rpx solid var(--color-divider);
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
  min-height: 88rpx; /* mobile-design-system 触摸目标 */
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

/* StatusTag 样式由 components/StatusTag.vue 提供 */
:deep(.status-tag) {
  font-size: var(--font-size-mini);
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  font-weight: var(--font-weight-medium);
}

/* ===== 浮动新建按钮（圆形 icon FAB，与库存 Tab 同款） ===== */
.fab-wrap {
  position: fixed;
  right: var(--space-md);
  bottom: 180rpx;
  z-index: 50;
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: var(--role-sales, var(--color-brand));
  color: var(--color-text-on-brand);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(22, 119, 255, 0.32);
  -webkit-tap-highlight-color: transparent;
  cursor: pointer;
  transition: transform var(--motion-fast) var(--ease-out-quart);
}
.fab-wrap:active {
  transform: scale(0.92);
  opacity: 0.9;
}
.fab-icon {
  width: 56rpx;
  height: 56rpx;
  color: var(--color-text-on-brand);
  filter: brightness(0) invert(1);
}

@media (prefers-reduced-motion: reduce) {
  .fab-wrap { transition: none; }
}
</style>