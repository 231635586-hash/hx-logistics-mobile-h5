<script setup lang="ts">
/**
 * v0.3.0-M2.2 + P2-1：库存列表 Tab（业务员视角，30+ 字段完全对齐 Web 端）
 *
 * 内容：我维护的库存列表（已由父组件按 salesPersonId 过滤）+ 新建/编辑/调车/删除入口
 *
 * P2-1 升级：
 *  - 顶部 5 状态 Tab：全部 / 在库 / 已锁 / 已发 / 已作废（带数字徽章）
 *  - 关键字搜索（物料编码/名称/客户名）
 *  - 卡片升级：物料名 + 状态徽章 + 库龄徽章 + 类别徽章 + 包装徽章
 *  - 库龄着色：≥90 红 / 30-89 黄 / <30 无（卡片左边框 + 库龄徽章）
 *  - 信息行：编码 / 客户 / 箱数+总数 / 净重(kg)
 *  - 右上角「新建商品」浮动按钮
 *  - 4 操作按钮（仅 in_stock 可编辑/调车/删除）
 *
 * 数据：inventory（props from salesperson/index.vue，已按 salespersonId 过滤）
 */

import { ref, computed } from 'vue'
import type { Inventory } from '@/types/shared/inventory'
import {
  INVENTORY_STATUS_LABEL,
  PACKAGING_LABEL,
  MATERIAL_CATEGORY_LABEL,
  STOCK_TYPE_LABEL,
} from '@/types/shared/inventory'
import EmptyState from '@/components/EmptyState.vue'
import AppButton from '@/components/AppButton.vue'
import AppSearch from '@/components/AppSearch.vue'

const props = defineProps<{
  inventory: Inventory[]
}>()

const emit = defineEmits<{
  (e: 'createNew'): void
  /** P2-1：4 个新操作按钮（仅 InventoryTab 触发，由父组件 salesperson/index.vue 实际执行） */
  (e: 'view', item: Inventory): void
  (e: 'edit', item: Inventory): void
  (e: 'dispatch', item: Inventory): void
  (e: 'remove', item: Inventory): void
}>()

// ============== 筛选状态 ==============
type StatusFilter = 'all' | 'in_stock' | 'locked' | 'shipped' | 'voided'

const selectedStatus = ref<StatusFilter>('all')
const keyword = ref('')

// 状态 Tab 列表
const statusTabs: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'in_stock', label: '在库' },
  { key: 'locked', label: '已锁' },
  { key: 'shipped', label: '已发' },
  { key: 'voided', label: '已作废' },
]

// 各状态数量（用于徽章）
const statusCounts = computed(() => {
  const counts: Record<StatusFilter, number> = {
    all: props.inventory.length,
    in_stock: 0,
    locked: 0,
    shipped: 0,
    voided: 0,
  }
  for (const i of props.inventory) counts[i.status]++
  return counts
})

// 排序 + 多维筛选
const sortedInventory = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return [...props.inventory]
    .filter((i) => {
      // 状态筛选
      if (selectedStatus.value !== 'all' && i.status !== selectedStatus.value) return false
      // 关键字搜索：编码/物料名/客户名
      if (kw) {
        const haystack = `${i.materialCode} ${i.materialName} ${i.customerName}`.toLowerCase()
        if (!haystack.includes(kw)) return false
      }
      return true
    })
    .sort((a, b) => b.id.localeCompare(a.id))
})

// KPI（按当前筛选计算）
const kpiTotal = computed(() => sortedInventory.value.length)
const kpiInStock = computed(() => sortedInventory.value.filter((i) => i.status === 'in_stock').length)
const kpiLocked = computed(() => sortedInventory.value.filter((i) => i.status === 'locked').length)
const kpiShipped = computed(() => sortedInventory.value.filter((i) => i.status === 'shipped').length)

// ============== 库龄着色 ==============
function ageColorClass(age?: number): string {
  if (age == null) return ''
  if (age >= 90) return 'age-critical'
  if (age >= 30) return 'age-warn'
  return ''
}

function ageBadgeText(age?: number): string {
  if (age == null) return ''
  if (age >= 90) return `超期 ${age}天`
  if (age >= 30) return `临期 ${age}天`
  return `${age}天`
}

// ============== 类别徽章 ==============
function categoryLabel(c?: string): string {
  return c ? MATERIAL_CATEGORY_LABEL[c as keyof typeof MATERIAL_CATEGORY_LABEL] ?? '' : ''
}

// ============== 状态徽章类 ==============
function statusClass(status: Inventory['status']): string {
  const map: Record<Inventory['status'], string> = {
    in_stock: 'status-in-stock',
    locked: 'status-locked',
    shipped: 'status-shipped',
    voided: 'status-voided',
  }
  return map[status]
}

// 包装标签
function packagingLabel(p?: string): string {
  return p ? PACKAGING_LABEL[p as keyof typeof PACKAGING_LABEL] ?? '' : ''
}

// 库存类型标签
function stockTypeLabel(st?: string): string {
  return st ? STOCK_TYPE_LABEL[st as keyof typeof STOCK_TYPE_LABEL] ?? '' : ''
}

// 净重格式化（kg，2 位小数）
function formatWeight(w?: number): string {
  if (w == null) return ''
  return w.toFixed(2)
}
</script>

<template>
  <view class="tab-pane">
    <!-- ===== 顶部 5 状态 Tab（带数字徽章） ===== -->
    <view class="status-tabs">
      <view
        v-for="t in statusTabs"
        :key="t.key"
        class="status-tab"
        :class="{ active: selectedStatus === t.key }"
        @click="selectedStatus = t.key"
      >
        <text class="status-tab-label">{{ t.label }}</text>
        <text class="status-tab-count">{{ statusCounts[t.key] }}</text>
      </view>
    </view>

    <!-- ===== 关键字搜索 ===== -->
    <view class="search-wrap">
      <AppSearch
        v-model="keyword"
        placeholder="搜索 物料编码 / 物料名 / 客户名"
        custom-class="inventory-search"
      />
    </view>

    <!-- ===== KPI 4 项 ===== -->
    <view class="stat-row">
      <view class="stat-item">
        <text class="stat-num">{{ kpiTotal }}</text>
        <text class="stat-label">总项数</text>
      </view>
      <view class="stat-item success">
        <text class="stat-num">{{ kpiInStock }}</text>
        <text class="stat-label">已入库</text>
      </view>
      <view class="stat-item warn">
        <text class="stat-num">{{ kpiLocked }}</text>
        <text class="stat-label">已锁定</text>
      </view>
      <view class="stat-item info">
        <text class="stat-num">{{ kpiShipped }}</text>
        <text class="stat-label">已发货</text>
      </view>
    </view>

    <!-- ===== 空状态 ===== -->
    <view v-if="sortedInventory.length === 0" class="empty-wrap">
      <EmptyState
        icon="/static/icons/package.svg"
        :title="keyword || selectedStatus !== 'all' ? '没有匹配的库存' : '还没有库存'"
        :desc="keyword || selectedStatus !== 'all' ? '试试切换状态或清空关键字' : '点右下角【新建商品】录入第一批库存'"
      >
        <button v-if="!keyword && selectedStatus === 'all'" class="empty-btn" @click="emit('createNew')">
          立即新建
        </button>
      </EmptyState>
    </view>

    <!-- ===== 库存列表 ===== -->
    <view v-else class="list">
      <view
        v-for="i in sortedInventory"
        :key="i.id"
        class="inv-card"
        :class="ageColorClass(i.age)"
      >
        <!-- 头部：物料名 + 全部 chip 横排（密度优化后） -->
        <view class="card-head">
          <text class="material-name">{{ i.materialName }}</text>
          <view class="head-chips">
            <view class="status-tag" :class="statusClass(i.status)">
              {{ INVENTORY_STATUS_LABEL[i.status] }}
            </view>
            <view v-if="i.age != null" class="age-badge" :class="ageColorClass(i.age)">
              {{ ageBadgeText(i.age) }}
            </view>
            <text v-if="i.category" class="meta-chip cat-chip">{{ categoryLabel(i.category) }}</text>
            <text v-if="i.packaging" class="meta-chip pkg-chip">{{ packagingLabel(i.packaging) }}</text>
          </view>
        </view>

        <!-- 编码 -->
        <view class="info-row">
          <image class="info-icon" src="/static/icons/goods.svg" mode="aspectFit" />
          <text class="info-label">编码</text>
          <text class="info-value mono">{{ i.materialCode }}</text>
        </view>

        <!-- 客户 -->
        <view class="info-row">
          <image class="info-icon" src="/static/icons/customer.svg" mode="aspectFit" />
          <text class="info-label">客户</text>
          <text class="info-value ellipsis">{{ i.customerName }}</text>
        </view>

        <!-- 箱数 + 总数 + 净重 + 库存类型（合并为一行业务核心信息） -->
        <view class="info-row info-row-main">
          <image class="info-icon" src="/static/icons/package.svg" mode="aspectFit" />
          <text class="info-label">箱数</text>
          <text class="info-value qty-value">{{ i.quantity }} 箱</text>
          <text v-if="i.totalQuantity" class="info-sub">/ {{ i.totalQuantity }} 件</text>
          <text v-if="i.netWeight != null" class="info-sep">·</text>
          <text v-if="i.netWeight != null" class="weight-value">{{ formatWeight(i.netWeight) }} kg</text>
          <text v-if="stockTypeLabel(i.stockType)" class="stock-type-tag">
            {{ stockTypeLabel(i.stockType) }}
          </text>
        </view>

        <!-- 备注 -->
        <view v-if="i.remark" class="info-row remark-row">
          <text class="remark-text ellipsis">{{ i.remark }}</text>
        </view>

        <!-- 操作按钮 -->
        <view class="card-actions card-actions-row4">
          <AppButton variant="ghost" size="sm" custom-class="action-tight" @click="emit('view', i)">
            查看
          </AppButton>
          <AppButton
            variant="secondary"
            size="sm"
            custom-class="action-tight"
            :disabled="i.status !== 'in_stock'"
            @click="emit('edit', i)"
          >
            编辑
          </AppButton>
          <AppButton
            variant="secondary"
            size="sm"
            custom-class="action-tight"
            :disabled="i.status !== 'in_stock'"
            @click="emit('dispatch', i)"
          >
            调车
          </AppButton>
          <AppButton
            variant="danger"
            size="sm"
            custom-class="action-tight"
            :disabled="i.status !== 'in_stock'"
            @click="emit('remove', i)"
          >
            删除
          </AppButton>
        </view>
      </view>

      <view class="list-bottom-spacer" />
    </view>

    <!-- ===== 浮动新建按钮（库存非空时显示） ===== -->
    <view v-if="props.inventory.length > 0" class="fab-wrap">
      <AppButton variant="primary" size="lg" custom-class="fab-btn" @click="emit('createNew')">
        + 新建商品
      </AppButton>
    </view>
  </view>
</template>

<style scoped>
.tab-pane {
  padding-bottom: 160rpx; /* 给浮动按钮留空间 */
  position: relative;
}

/* ===== 状态 Tab ===== */
.status-tabs {
  display: flex;
  background: var(--color-card);
  margin: var(--space-md);
  margin-bottom: 0;
  border-radius: var(--radius-lg);
  padding: var(--space-xs);
  box-shadow: var(--shadow-sm);
  gap: var(--space-xs);
  overflow-x: auto;
}
.status-tab {
  flex: 1;
  min-width: 100rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-sm) var(--space-xs);
  border-radius: var(--radius-md);
  transition: background var(--motion-fast) var(--ease-out-quart);
}
.status-tab.active {
  background: var(--role-sales);
}
.status-tab-label {
  font-size: var(--font-size-sub);
  color: var(--color-text-regular);
}
.status-tab.active .status-tab-label {
  color: var(--color-text-on-brand);
  font-weight: var(--font-weight-semibold);
}
.status-tab-count {
  font-size: var(--font-size-mini);
  color: var(--color-text-secondary);
  margin-top: 2rpx;
  font-family: var(--font-family-mono);
}
.status-tab.active .status-tab-count {
  color: var(--color-text-on-brand);
  opacity: 0.85;
}

/* ===== 搜索框 ===== */
.search-wrap {
  padding: var(--space-md);
  padding-bottom: 0;
}
:deep(.inventory-search) {
  /* AppSearch 已自带样式，这里只覆盖外边距 */
}

/* ===== KPI ===== */
.stat-row {
  background: var(--color-card);
  margin: var(--space-md);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  display: flex;
  justify-content: space-around;
  box-shadow: var(--shadow-sm);
}
.stat-item { flex: 1; text-align: center; }
.stat-num {
  display: block;
  font-size: var(--font-size-display);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  margin-bottom: 4rpx;
  font-family: var(--font-family-mono);
}
.stat-label {
  font-size: var(--font-size-mini);
  color: var(--color-text-secondary);
}
.stat-item.success .stat-num { color: var(--color-status-completed); }
.stat-item.warn .stat-num { color: var(--color-status-locked); }
.stat-item.info .stat-num { color: var(--color-status-shipped); }

/* ===== 空状态 ===== */
.empty-wrap { padding: 60rpx var(--space-md); }
.empty-btn {
  background: var(--role-sales);
  color: var(--color-text-on-brand);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  padding: 0 var(--space-xl);
  height: 88rpx;
  line-height: 88rpx;
  margin-top: var(--space-md);
}

/* ===== 库存卡 ===== */
.list { padding: 0 var(--space-md); }
.inv-card {
  position: relative;
  background: var(--color-card);
  border-radius: var(--radius-lg);
  padding: var(--space-md);
  margin-bottom: var(--space-md);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}
/* 库龄着色 — 卡片左边框 4rpx */
.inv-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6rpx;
  background: transparent;
  transition: background var(--motion-fast) var(--ease-out-quart);
}
.inv-card.age-warn::before { background: #fa8c16; }
.inv-card.age-critical::before { background: #ff4d4f; }

/* 头部（密度优化：物料名 + 全部 chip 横向并排） */
.card-head {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  padding-bottom: var(--space-sm);
  margin-bottom: var(--space-sm);
  border-bottom: 1rpx solid var(--color-bg);
}
.material-name {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
  line-height: 1.4;
}
.head-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
  align-items: center;
}

/* 状态徽章 */
.status-tag {
  font-size: var(--font-size-mini);
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
}
.status-in-stock { background: rgba(82, 196, 26, 0.12); color: #52c41a; }
.status-locked { background: rgba(250, 140, 22, 0.12); color: #fa8c16; }
.status-shipped { background: rgba(22, 119, 255, 0.12); color: #1677ff; }
.status-voided { background: rgba(140, 140, 140, 0.12); color: #8c8c8c; }

/* 库龄徽章 */
.age-badge {
  font-size: var(--font-size-mini);
  padding: 2rpx 10rpx;
  border-radius: var(--radius-sm);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
  font-family: var(--font-family-mono);
}
.age-badge.age-warn {
  background: rgba(250, 140, 22, 0.12);
  color: #fa8c16;
}
.age-badge.age-critical {
  background: rgba(255, 77, 79, 0.12);
  color: #ff4d4f;
}

/* 元数据小标签（类别 + 包装，在头部横排显示） */
.meta-chip {
  font-size: var(--font-size-mini);
  padding: 2rpx 10rpx;
  border-radius: var(--radius-sm);
  font-weight: var(--font-weight-medium);
}
.cat-chip {
  background: var(--color-success-bg);
  color: var(--color-success);
}
.pkg-chip {
  background: var(--color-brand-bg);
  color: var(--color-brand);
}

/* 信息行 */
.info-row {
  display: flex;
  align-items: center;
  margin-bottom: 6rpx;
}
.info-icon {
  width: 28rpx;
  height: 28rpx;
  color: var(--role-sales);
  flex-shrink: 0;
}
.info-label {
  font-size: var(--font-size-sub);
  color: var(--color-text-secondary);
  width: 70rpx;
  margin-left: var(--space-xs);
  flex-shrink: 0;
}
.info-label--offset { margin-left: 36rpx; } /* 与有 icon 的行对齐 */
.info-value {
  flex: 1;
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  min-width: 0;
}
.info-value.mono {
  font-family: var(--font-family-mono);
  font-size: var(--font-size-sub);
}
.info-value.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.qty-value {
  font-weight: var(--font-weight-semibold);
  color: var(--role-sales);
  font-family: var(--font-family-mono);
}
.info-sub {
  font-size: var(--font-size-sub);
  color: var(--color-text-secondary);
  margin-left: 4rpx;
  font-family: var(--font-family-mono);
}
.info-sep {
  font-size: var(--font-size-sub);
  color: var(--color-text-placeholder);
  margin: 0 var(--space-xs);
}
.weight-value {
  font-weight: var(--font-weight-semibold);
  color: var(--color-danger);
  font-family: var(--font-family-mono);
}
.remark-text {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sub);
}
.stock-type-tag {
  font-size: var(--font-size-mini);
  padding: 2rpx 10rpx;
  background: var(--color-bg);
  color: var(--color-text-secondary);
  border-radius: var(--radius-sm);
  margin-left: var(--space-xs);
  flex-shrink: 0;
}

/* 业务核心行（密度优化：箱数 + 总数 + 净重 + 库存类型 合并一行） */
.info-row-main {
  margin-top: var(--space-xs);
  flex-wrap: wrap;
}
/* 备注行（密度优化：单独一行，仅显示文字无 icon） */
.remark-row {
  margin-top: var(--space-xs);
  padding-left: 0;
}

/* 操作按钮 */
.card-actions {
  display: flex;
  gap: var(--space-sm);
  margin-top: var(--space-md);
  padding-top: var(--space-md);
  border-top: 1rpx solid var(--color-divider);
}
.card-actions-row4 {
  gap: var(--space-xs) !important;
}
:deep(.action-tight) {
  padding: 0 var(--space-xs) !important;
  min-width: 0 !important;
  font-size: var(--font-size-mini) !important;
  letter-spacing: -0.5rpx;
}

.list-bottom-spacer { height: 40rpx; }

/* ===== 浮动新建按钮 ===== */
.fab-wrap {
  position: fixed;
  right: var(--space-md);
  bottom: 180rpx; /* 避开底部 TabBar（约 100rpx）+ 留 80rpx 边距 */
  z-index: 50;
}
:deep(.fab-btn) {
  box-shadow: 0 8rpx 24rpx rgba(22, 119, 255, 0.32);
  padding: 0 var(--space-xl) !important;
}

@media (prefers-reduced-motion: reduce) {
  .status-tab, .inv-card::before { transition: none; }
}
</style>