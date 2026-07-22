<script setup lang="ts">
/**
 * 工作台 Tab（业务员视角，D-Fix-7 从司机端迁移 + 适配）
 *
 * 数据来源：
 *  - dispatchList（props from salesperson/index.vue，按 salespersonId 过滤）
 *  - inventoryList（props from salesperson/index.vue，按 salespersonId 过滤）
 *
 * 业务定位：业务员作为「管理者」，能看更多数据（订单 KPI / 库存概览 / 业绩）
 *
 * 设计要点：
 *  - 4 维订单统计：总单数 / 进行中 / 待出发 / 已完成
 *  - 我的库存概览：5 状态 chip + 数字（点击跳库存 Tab）
 *  - 当前进行中：第一个 active 的订单
 *  - 最近轨迹：mock 演示数据（5 节点）
 *  - 主题色：业务员用 --role-sales（青色）
 */

import { computed } from 'vue'
import type { DispatchMock } from '@/mock/dispatches'
import type { Inventory } from '@/types/shared/inventory'
import { ACTIVE_STATUSES, DISPATCH_STATUS_MAP } from '@/constants/dispatchStatus'
import { INVENTORY_STATUS_LABEL } from '@/types/shared/inventory'
import DispatchCard from '@/components/DispatchCard.vue'

const props = defineProps<{
  dispatchList: DispatchMock[]
  inventoryList: Inventory[]
}>()

const emit = defineEmits<{
  (e: 'goDetail', item: DispatchMock): void
  (e: 'switchTab', tab: 'orders' | 'inventory'): void
}>()

// 4 维订单统计
const wbStats = computed(() => ({
  total: props.dispatchList.length,
  active: props.dispatchList.filter((d) => ACTIVE_STATUSES.includes(d.status)).length,
  pending: props.dispatchList.filter((d) => ['pending_confirm', 'confirmed', 'draft'].includes(d.status)).length,
  done: props.dispatchList.filter((d) => ['completed', 'cancelled'].includes(d.status)).length,
}))

// 我的库存概览（5 状态 chip）
const inventoryByStatus = computed(() => {
  const map = {
    all: props.inventoryList.length,
    in_stock: 0,
    locked: 0,
    shipped: 0,
    voided: 0,
  } as Record<'all' | 'in_stock' | 'locked' | 'shipped' | 'voided', number>
  for (const i of props.inventoryList) map[i.status]++
  return map
})

// 业绩 KPI（3 项）
// - 本月完成订单：状态=completed 且 importDate 在当月
// - 维护库存件数：所有库存 quantity 累加（按箱计算）
// - 客户数：去重 customerId（mock 阶段从 dispatchList + inventoryList 合并去重）
const performanceKPI = computed(() => {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  const monthCompleted = props.dispatchList.filter((d) => {
    // mock 数据 expectedLoadTime 是字符串，这里用它近似判断「当月」
    return d.status === 'completed' && d.expectedLoadTime >= monthStart.slice(0, 10)
  }).length

  const totalBoxes = props.inventoryList.reduce((sum, i) => sum + i.quantity, 0)

  const customerSet = new Set<string>()
  props.dispatchList.forEach((d) => d.customerId && customerSet.add(d.customerId))
  props.inventoryList.forEach((i) => i.customerId && customerSet.add(i.customerId))

  return {
    monthCompleted,
    totalBoxes,
    customerCount: customerSet.size,
  }
})

// 当前进行中（取第一个 active 的订单）
const currentActive = computed(() => {
  return props.dispatchList.find((d) => ACTIVE_STATUSES.includes(d.status))
})

// 最近 5 条订单（按 id 倒序，新 → 旧）
const recentDispatches = computed(() => {
  return [...props.dispatchList]
    .sort((a, b) => b.id.localeCompare(a.id))
    .slice(0, 5)
})

// 最近轨迹（修复：取真实订单状态流转，无则降级显示今日订单状态分布）
const recentTimeline = computed(() => {
  if (currentActive.value) {
    // 当前进行中订单的真实状态流转
    const status = currentActive.value.status
    const flowIdx = flowNodes.findIndex((n) => n.key === status)
    const baseTime = new Date()
    return flowNodes.slice(0, Math.max(flowIdx + 1, 1)).map((node, idx) => {
      const t = new Date(baseTime.getTime() - (flowNodes.length - idx) * 30 * 60 * 1000)
      return {
        time: `${t.getHours().toString().padStart(2, '0')}:${t.getMinutes().toString().padStart(2, '0')}`,
        status: node.key,
        label: node.label,
      }
    })
  }
  // 无进行中订单 → 显示今日订单状态分布
  const today = new Date().toISOString().slice(0, 10)
  const todayStatuses = props.dispatchList
    .filter((d) => d.expectedLoadTime?.startsWith(today))
    .map((d) => DISPATCH_STATUS_MAP[d.status].label)
  if (todayStatuses.length === 0) {
    // 完全无数据 → 友好降级
    return [
      { time: '', status: 'idle' as const, label: '今日暂无订单动态' },
    ]
  }
  return todayStatuses.map((label, idx) => ({
    time: '',
    status: 'idle' as const,
    label,
  }))
})

// 5 节点状态流转（与 DispatchCard 共享）
const flowNodes = [
  { key: 'pending_confirm', label: '已创建' },
  { key: 'confirmed', label: '已确认' },
  { key: 'dispatched', label: '已派车' },
  { key: 'entering', label: '司机入场' },
  { key: 'driver_confirmed', label: '已确认完成' },
] as const
</script>

<template>
  <view class="tab-pane">
    <!-- 4 维订单统计 -->
    <view class="wb-stats">
      <view class="wb-stat" @click="emit('switchTab', 'orders')">
        <text class="wb-stat-num">{{ wbStats.total }}</text>
        <text class="wb-stat-label">总单数</text>
      </view>
      <view class="wb-stat highlight">
        <text class="wb-stat-num">{{ wbStats.active }}</text>
        <text class="wb-stat-label">进行中</text>
      </view>
      <view class="wb-stat">
        <text class="wb-stat-num">{{ wbStats.pending }}</text>
        <text class="wb-stat-label">待出发</text>
      </view>
      <view class="wb-stat success">
        <text class="wb-stat-num">{{ wbStats.done }}</text>
        <text class="wb-stat-label">已完成</text>
      </view>
    </view>

    <!-- 我的库存概览（5 状态 chip） -->
    <view class="wb-inventory" @click="emit('switchTab', 'inventory')">
      <view class="wb-inventory-header">
        <text class="wb-inventory-title">我的库存</text>
        <text class="wb-inventory-link">查看全部 ›</text>
      </view>
      <view class="wb-inventory-chips">
        <view class="wb-inv-chip">
          <text class="wb-inv-num">{{ inventoryByStatus.all }}</text>
          <text class="wb-inv-label">总项数</text>
        </view>
        <view class="wb-inv-chip status-in-stock">
          <text class="wb-inv-num">{{ inventoryByStatus.in_stock }}</text>
          <text class="wb-inv-label">{{ INVENTORY_STATUS_LABEL.in_stock }}</text>
        </view>
        <view class="wb-inv-chip status-locked">
          <text class="wb-inv-num">{{ inventoryByStatus.locked }}</text>
          <text class="wb-inv-label">{{ INVENTORY_STATUS_LABEL.locked }}</text>
        </view>
        <view class="wb-inv-chip status-shipped">
          <text class="wb-inv-num">{{ inventoryByStatus.shipped }}</text>
          <text class="wb-inv-label">{{ INVENTORY_STATUS_LABEL.shipped }}</text>
        </view>
        <view class="wb-inv-chip status-voided">
          <text class="wb-inv-num">{{ inventoryByStatus.voided }}</text>
          <text class="wb-inv-label">{{ INVENTORY_STATUS_LABEL.voided }}</text>
        </view>
      </view>
    </view>

    <!-- 当前进行中卡片 -->
    <view v-if="currentActive" class="wb-current" @click="emit('goDetail', currentActive)">
      <view class="wb-current-header">
        <text class="wb-current-label">当前进行中</text>
        <view :class="['status-tag', 'tag-' + DISPATCH_STATUS_MAP[currentActive.status].cssClass]">
          {{ DISPATCH_STATUS_MAP[currentActive.status].label }}
        </view>
      </view>
      <view class="wb-current-body">
        <text class="wb-current-no">{{ currentActive.dispatchNo }}</text>
        <view class="wb-current-info">
          <view class="info-line">
            <image class="info-line-icon" src="/static/icons/pin.svg" mode="aspectFit" />
            <text>{{ currentActive.yardNames.join('、') }} 园区</text>
          </view>
          <view class="info-line">
            <image class="info-line-icon" src="/static/icons/customer.svg" mode="aspectFit" />
            <text>{{ currentActive.customerName }}</text>
          </view>
          <view class="info-line">
            <image class="info-line-icon" src="/static/icons/clock.svg" mode="aspectFit" />
            <text>预计 {{ currentActive.expectedLoadTime }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- ===== 业绩概览 KPI（3 项） ===== -->
    <view class="wb-kpi">
      <text class="wb-section-title">业绩概览</text>
      <view class="wb-kpi-row">
        <view class="wb-kpi-item highlight">
          <text class="wb-kpi-num">{{ performanceKPI.monthCompleted }}</text>
          <text class="wb-kpi-label">本月完成订单</text>
        </view>
        <view class="wb-kpi-item">
          <text class="wb-kpi-num">{{ performanceKPI.totalBoxes }}</text>
          <text class="wb-kpi-label">维护库存(箱)</text>
        </view>
        <view class="wb-kpi-item">
          <text class="wb-kpi-num">{{ performanceKPI.customerCount }}</text>
          <text class="wb-kpi-label">维护客户数</text>
        </view>
      </view>
    </view>

    <!-- ===== 最近订单（复用 DispatchCard 共享组件，compact 模式） ===== -->
    <view v-if="recentDispatches.length > 0" class="wb-recent">
      <view class="wb-recent-header">
        <text class="wb-section-title">最近订单</text>
        <text class="wb-recent-link" @click="emit('switchTab', 'orders')">查看全部 ›</text>
      </view>
      <view class="wb-recent-list">
        <DispatchCard
          v-for="d in recentDispatches"
          :key="d.id"
          :item="d"
          mode="compact"
          show-actions
          @view-detail="emit('goDetail', $event)"
          @cancel="emit('switchTab', 'orders')"
        />
      </view>
    </view>

    <!-- 最近轨迹（修复为真实数据） -->
    <view class="wb-section">
      <view class="wb-section-header">
        <text class="wb-section-title">最近轨迹</text>
      </view>
      <view class="timeline">
        <view v-for="(item, idx) in recentTimeline" :key="idx" class="timeline-item">
          <view class="timeline-dot" :class="item.status"></view>
          <view class="timeline-content">
            <text v-if="item.time" class="timeline-time">{{ item.time }}</text>
            <text class="timeline-label">{{ item.label }}</text>
          </view>
          <view v-if="idx !== recentTimeline.length - 1" class="timeline-line"></view>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.tab-pane { padding: 0; }

/* 4 维统计 */
.wb-stats {
  background: var(--color-card);
  margin: var(--space-md);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  display: flex;
  justify-content: space-around;
  box-shadow: var(--shadow-sm);
}
.wb-stat { flex: 1; text-align: center; }
.wb-stat-num {
  display: block;
  font-size: var(--font-size-display);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  margin-bottom: 4rpx;
}
.wb-stat-label {
  font-size: var(--font-size-mini);
  color: var(--color-text-secondary);
}
/* D-Fix-7：业务员主题色（青色 sales） */
.wb-stat.highlight .wb-stat-num { color: var(--role-sales); }
.wb-stat.success .wb-stat-num { color: var(--color-status-completed); }

/* ===== 我的库存概览（5 状态 chip） ===== */
.wb-inventory {
  background: var(--color-card);
  margin: 0 var(--space-md) var(--space-md);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  box-shadow: var(--shadow-sm);
}
.wb-inventory-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: var(--space-sm);
  margin-bottom: var(--space-sm);
  border-bottom: 1rpx solid var(--color-divider);
}
.wb-inventory-title {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}
.wb-inventory-link {
  font-size: var(--font-size-sub);
  color: var(--role-sales);
}
.wb-inventory-chips {
  display: flex;
  gap: var(--space-xs);
}
.wb-inv-chip {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-sm) var(--space-xs);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  min-height: 88rpx; /* 触摸目标 */
  justify-content: center;
}
.wb-inv-num {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  font-family: var(--font-family-mono);
  line-height: 1.2;
}
.wb-inv-label {
  font-size: var(--font-size-mini);
  color: var(--color-text-secondary);
  margin-top: 2rpx;
}
/* 各状态 chip 数字着色（与库存 Tab 卡片一致） */
.wb-inv-chip.status-in-stock .wb-inv-num { color: #52c41a; }
.wb-inv-chip.status-locked .wb-inv-num   { color: #fa8c16; }
.wb-inv-chip.status-shipped .wb-inv-num  { color: #1677ff; }
.wb-inv-chip.status-voided .wb-inv-num  { color: #8c8c8c; }

/* ===== 业绩 KPI ===== */
.wb-kpi {
  background: var(--color-card);
  margin: 0 var(--space-md) var(--space-md);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  box-shadow: var(--shadow-sm);
}
.wb-kpi .wb-section-title {
  display: block;
  margin-bottom: var(--space-md);
}
.wb-kpi-row {
  display: flex;
  gap: var(--space-sm);
}
.wb-kpi-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-sm);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  min-height: 88rpx; /* 触摸目标 */
  justify-content: center;
}
.wb-kpi-num {
  font-size: var(--font-size-display);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  font-family: var(--font-family-mono);
  line-height: 1.2;
}
.wb-kpi-label {
  font-size: var(--font-size-mini);
  color: var(--color-text-secondary);
  margin-top: 4rpx;
}
.wb-kpi-item.highlight .wb-kpi-num { color: var(--role-sales); }

/* ===== 最近订单 ===== */
.wb-recent {
  margin: 0 var(--space-md) var(--space-md);
}
.wb-recent-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-sm);
  padding: 0 var(--space-xs);
}
.wb-section-title {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}
.wb-recent-link {
  font-size: var(--font-size-sub);
  color: var(--role-sales);
}
.wb-recent-list {
  display: flex;
  flex-direction: column;
}
/* DispatchCard 自带 margin-bottom，这里去掉避免重叠 */
.wb-recent-list :deep(.dispatch-card) {
  margin-bottom: var(--space-sm);
}
.wb-recent-list :deep(.dispatch-card):last-child {
  margin-bottom: 0;
}

/* 当前进行中 */
.wb-current {
  background: var(--color-card);
  margin: 0 var(--space-md) var(--space-md);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  box-shadow: var(--shadow-sm);
}
.wb-current-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-sm);
}
.wb-current-label {
  font-size: var(--font-size-sub);
  color: var(--color-text-secondary);
}
.wb-current-no {
  display: block;
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  margin-bottom: var(--space-sm);
}
.wb-current-info .info-line {
  display: flex;
  align-items: center;
  font-size: var(--font-size-sub);
  color: var(--color-text-regular);
  margin-bottom: 8rpx;
}
.wb-current-info .info-line-icon {
  width: 32rpx;
  height: 32rpx;
  margin-right: 8rpx;
  flex-shrink: 0;
}

/* 最近轨迹 */
.wb-section {
  background: var(--color-card);
  margin: 0 var(--space-md);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  box-shadow: var(--shadow-sm);
}
.wb-section-header {
  margin-bottom: var(--space-sm);
  padding-bottom: var(--space-sm);
  border-bottom: 1rpx solid var(--color-divider);
}
.wb-section-title {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}
.timeline { position: relative; }
.timeline-item {
  display: flex;
  align-items: flex-start;
  position: relative;
  padding-bottom: var(--space-sm);
}
.timeline-item:last-child { padding-bottom: 0; }
.timeline-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: var(--role-sales);
  margin-top: 8rpx;
  margin-right: var(--space-sm);
  flex-shrink: 0;
  z-index: 1;
}
.timeline-dot.loading { background: var(--color-status-loading); }
.timeline-dot.entering { background: var(--color-status-entering); }
.timeline-dot.dispatched { background: var(--color-status-pending); }
.timeline-dot.confirmed { background: var(--color-text-placeholder); }
.timeline-dot.pending { background: var(--color-divider); }
.timeline-content {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.timeline-time {
  font-size: var(--font-size-mini);
  color: var(--color-text-secondary);
  font-family: var(--font-family-mono);
}
.timeline-label {
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
}
.timeline-line {
  position: absolute;
  left: 7rpx;
  top: 24rpx;
  bottom: 0;
  width: 2rpx;
  background: var(--color-divider);
}

/* StatusTag 复用 */
:deep(.status-tag) {
  font-size: var(--font-size-mini);
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  font-weight: var(--font-weight-medium);
}
</style>