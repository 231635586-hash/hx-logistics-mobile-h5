<script setup lang="ts">
/**
 * StatusTag v2 — 通用状态徽章（P2-16 扩展）
 * --------------------------------------------------------------
 * 用途：所有 H5 页面显示派车单/物流状态/库龄/业务标签的统一徽章
 *
 * 用法：
 *   <!-- 方式 1：派车单状态（保留 v1 行为，自动从 constants 取 label + 颜色） -->
 *   <StatusTag :status="dispatch.status" />
 *
 *   <!-- 方式 2：通用语义类型（手动传 type + text，覆盖任意场景） -->
 *   <StatusTag type="success">毛坯</StatusTag>
 *   <StatusTag type="warn">临期 30 天</StatusTag>
 *   <StatusTag type="danger">超期 95 天</StatusTag>
 *
 * 设计原则：
 *   - type 一律走 var(--color-status-*-bg/-text) token
 *   - 业务 status 字段保留（向后兼容 v1）
 *   - 文字溢出 / 多语种 由调用方传 text 控制
 */

import { computed } from 'vue'
import { DISPATCH_STATUS_MAP } from '@/constants/dispatchStatus'
import type { DispatchStatus } from '@/mock/dispatches'

type TagType =
  // 派车单业务状态（v1 兼容）
  | 'pending' | 'entering' | 'loading' | 'leaving' | 'completed' | 'cancelled' | 'transit'
  // 通用语义（v2 新增）
  | 'success' | 'warn' | 'danger' | 'info' | 'neutral'

interface Props {
  /** 派车单状态（与 type 二选一；优先 status 自动取 label + type） */
  status?: DispatchStatus
  /** 通用语义类型 */
  type?: TagType
  /** 自定义文本（type 模式必传；status 模式可选覆盖） */
  text?: string
}

const props = defineProps<Props>()

const resolvedType = computed<TagType>(() => {
  if (props.status) {
    return DISPATCH_STATUS_MAP[props.status].cssClass as TagType
  }
  return props.type ?? 'neutral'
})

const resolvedText = computed(() => {
  if (props.text) return props.text
  if (props.status) return DISPATCH_STATUS_MAP[props.status].label
  return ''
})
</script>

<template>
  <view v-if="resolvedText" :class="['status-tag', 'tag-' + resolvedType]">
    {{ resolvedText }}
  </view>
</template>

<style scoped>
.status-tag {
  font-size: var(--font-size-mini);
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  font-weight: var(--font-weight-medium);
  display: inline-block;
  line-height: 1.4;
  white-space: nowrap;
}

/* ===== 派车单业务状态（v1 兼容） ===== */
.tag-pending {
  color: var(--color-status-pending-text);
  background: var(--color-status-pending-bg);
}
.tag-entering {
  color: var(--color-status-entering-text);
  background: var(--color-status-entering-bg);
}
.tag-loading {
  color: var(--color-status-loading-text);
  background: var(--color-status-loading-bg);
}
.tag-leaving {
  color: var(--color-status-leaving-text);
  background: var(--color-status-leaving-bg);
}
.tag-completed {
  color: var(--color-status-completed-text);
  background: var(--color-status-completed-bg);
}
.tag-cancelled {
  color: var(--color-status-cancelled-text);
  background: var(--color-status-cancelled-bg);
}
.tag-transit {
  color: var(--color-info-text);
  background: var(--color-info-bg);
}

/* ===== 通用语义（v2 新增） ===== */
.tag-success {
  color: var(--color-success-text, var(--color-success));
  background: var(--color-success-bg);
}
.tag-warn {
  color: var(--color-warn-text, var(--color-warn));
  background: var(--color-warn-bg);
}
.tag-danger {
  color: var(--color-danger-text, var(--color-danger));
  background: var(--color-danger-bg);
}
.tag-info {
  color: var(--color-info-text, var(--color-info));
  background: var(--color-info-bg);
}
.tag-neutral {
  color: var(--color-text-secondary);
  background: var(--color-bg);
}
</style>