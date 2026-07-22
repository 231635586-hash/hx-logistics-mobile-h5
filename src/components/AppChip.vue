<script setup lang="ts">
/**
 * AppChip 通用 chip 组件（P2-15 抽出）
 * --------------------------------------------------------------
 * 设计动机：
 *  - InventoryFormModal 里的 .chip（72rpx / 通用枚举选择）
 *  - InventoryFormModal 里的 .stock-type-tag / .cat-chip / .pkg-chip / .age-badge
 *  - InventoryTab 里的 .status-tag / .meta-chip / .age-badge
 *  - ToAssignTab 里的 .stock-type-tag
 *  - StatusTag.vue 局部 tag
 *
 * 全部统一到 AppChip，type 决定语义色 + size 决定尺寸 + active 决定选中态。
 *
 * 用法：
 *   <!-- 只读展示 -->
 *   <AppChip type="success">毛坯</AppChip>
 *   <AppChip type="warn" size="sm">临期 30 天</AppChip>
 *
 *   <!-- 选中态（用于表单 chip 选择器） -->
 *   <AppChip type="primary" :active="form.orderType === 'normal'" @click="form.orderType = 'normal'">
 *     正常订单
 *   </AppChip>
 */

type ChipType =
  | 'primary'    // 品牌色（主行动 / 选中）
  | 'success'    // 绿（毛坯/在库/正常）
  | 'warn'       // 橙（已锁定/临期）
  | 'danger'     // 红（已作废/已发货警示/超期）
  | 'info'       // 蓝（已发货/信息）
  | 'neutral'    // 中性灰（普通）

type ChipSize = 'sm' | 'md'

interface Props {
  /** 语义类型，决定背景色 + 文字色 */
  type?: ChipType
  /** 尺寸：sm 28rpx 高（标签）/ md 36rpx 高（选择器）*/
  size?: ChipSize
  /** 选中态（用于 chip 选择器） */
  active?: boolean
  /** 自定义根样式类 */
  customClass?: string
}

withDefaults(defineProps<Props>(), {
  type: 'neutral',
  size: 'sm',
  active: false,
  customClass: '',
})
</script>

<template>
  <view
    :class="[
      'app-chip',
      `app-chip-${type}`,
      `app-chip-${size}`,
      active ? 'app-chip-active' : '',
      customClass,
    ]"
  >
    <slot />
  </view>
</template>

<style scoped>
.app-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-pill);
  font-weight: var(--font-weight-medium);
  line-height: 1;
  white-space: nowrap;
  transition:
    background var(--motion-fast) var(--ease-out-quart),
    color var(--motion-fast) var(--ease-out-quart),
    border-color var(--motion-fast) var(--ease-out-quart);
}

/* ===== 尺寸 ===== */
.app-chip-sm {
  font-size: var(--font-size-mini);
  padding: 4rpx 12rpx;
  min-height: 28rpx;
}
.app-chip-md {
  font-size: var(--font-size-sub);
  padding: var(--space-sm) var(--space-md);
  min-height: 56rpx;
}

/* ===== 类型（只读展示态） ===== */
.app-chip-primary {
  background: var(--color-brand-bg);
  color: var(--color-brand);
}
.app-chip-success {
  background: var(--color-success-bg);
  color: var(--color-success);
}
.app-chip-warn {
  background: var(--color-warn-bg);
  color: var(--color-warn);
}
.app-chip-danger {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.app-chip-info {
  background: var(--color-brand-bg);
  color: var(--color-brand);
}
.app-chip-neutral {
  background: var(--color-bg);
  color: var(--color-text-secondary);
}

/* ===== 选中态（用于 chip 选择器，覆盖 type 默认色） ===== */
.app-chip.app-chip-active {
  background: var(--color-brand);
  color: var(--color-text-on-brand);
  font-weight: var(--font-weight-semibold);
}

@media (prefers-reduced-motion: reduce) {
  .app-chip { transition: none; }
}
</style>