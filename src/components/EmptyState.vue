<script setup lang="ts">
/**
 * 空态组件 v2（统一文案模板 + 可选 CTA 按钮）
 * --------------------------------------------------------------
 * 设计原则（P1-10）：
 *  - 文案模板统一：主标题（场景化）+ 副标题（引导/解释）+ 可选 CTA 按钮
 *  - 提供 6 个常用 scene 预设，避免每个页面重复编文案
 *  - 自定义 prop 仍可覆盖（向后兼容 v1）
 *
 * 场景预设：
 *  - inventory: 还没有库存 / 点右下角【新建商品】录入第一批库存
 *  - inventory-filter: 没有匹配的库存 / 试试切换状态或清空关键字
 *  - dispatch: 还没有调车单 / ...
 *  - dispatch-sub: 暂无${subLabel}的派车单 / ...
 *  - message: 暂无消息 / 库房推送会显示在这里
 *  - photo: 暂无照片凭证 / ...
 *  - generic: 暂无数据
 *
 * @example
 *   <!-- scene 预设 -->
 *   <EmptyState scene="inventory" icon="/static/icons/package.svg" />
 *
 *   <!-- 自定义 -->
 *   <EmptyState icon="..." title="自定义标题" desc="自定义副标题" cta-text="立即新建" @cta="onCreate" />
 */

import { computed } from 'vue'

interface Props {
  /** 场景预设，自动套用标准文案模板 */
  scene?: 'inventory' | 'inventory-filter' | 'dispatch' | 'message' | 'photo' | 'generic'
  /** 主标题（自定义时使用，覆盖 scene 默认值） */
  title?: string
  /** 副标题（自定义时使用） */
  desc?: string
  /** 图标路径（默认 list 图标） */
  icon?: string
  /** CTA 按钮文案（不传则不显示按钮） */
  ctaText?: string
}

const props = withDefaults(defineProps<Props>(), {
  scene: undefined,
  title: '',
  desc: '',
  icon: '/static/icons/list.svg',
  ctaText: '',
})

const emit = defineEmits<{
  (e: 'cta'): void
}>()

/** scene → 文案预设（统一模板：场景化主标题 + 引导副标题） */
const SCENE_PRESETS: Record<NonNullable<Props['scene']>, { title: string; desc: string; icon: string }> = {
  'inventory': {
    title: '还没有库存',
    desc: '点右下角【新建商品】录入第一批库存',
    icon: '/static/icons/package.svg',
  },
  'inventory-filter': {
    title: '没有匹配的库存',
    desc: '试试切换状态或清空关键字',
    icon: '/static/icons/package.svg',
  },
  'dispatch': {
    title: '还没有调车单',
    desc: '创建的调车单会显示在这里',
    icon: '/static/icons/list.svg',
  },
  'message': {
    title: '暂无消息',
    desc: '库房推送会显示在这里',
    icon: '/static/icons/bell.svg',
  },
  'photo': {
    title: '暂无照片凭证',
    desc: '装货完成后请拍照上传',
    icon: '/static/icons/camera.svg',
  },
  'generic': {
    title: '暂无数据',
    desc: '',
    icon: '/static/icons/list.svg',
  },
}

/** 解析最终显示文案（自定义 > scene 预设） */
const finalTitle = computed(() => props.title || (props.scene ? SCENE_PRESETS[props.scene].title : ''))
const finalDesc = computed(() => props.desc || (props.scene ? SCENE_PRESETS[props.scene].desc : ''))
const finalIcon = computed(() => props.icon || (props.scene ? SCENE_PRESETS[props.scene].icon : '/static/icons/list.svg'))

function onCta() {
  emit('cta')
}
</script>

<template>
  <view class="empty">
    <image class="empty-icon" :src="finalIcon" mode="aspectFit" />
    <text class="empty-title">{{ finalTitle }}</text>
    <text v-if="finalDesc" class="empty-desc">{{ finalDesc }}</text>
    <button v-if="ctaText" class="empty-cta" @click="onCta">
      {{ ctaText }}
    </button>
  </view>
</template>

<style scoped>
.empty {
  background: var(--color-card);
  border-radius: var(--radius-lg);
  padding: 96rpx var(--space-lg);
  text-align: center;
  margin-top: var(--space-xl);
  display: flex;
  flex-direction: column;
  align-items: center;
}
.empty-icon {
  display: block;
  width: 120rpx;
  height: 120rpx;
  margin: 0 auto var(--space-md);
  color: var(--color-text-placeholder);
}
.empty-title {
  display: block;
  font-size: var(--font-size-card-title);
  color: var(--color-text-regular);
  margin-bottom: var(--space-xs);
  font-weight: var(--font-weight-medium);
}
.empty-desc {
  display: block;
  font-size: var(--font-size-caption);
  color: var(--color-text-secondary);
  line-height: 1.5;
  max-width: 480rpx;
}
.empty-cta {
  margin-top: var(--space-md);
  min-height: 88rpx;
  padding: 0 var(--space-xl);
  background: var(--role-sales, var(--color-brand));
  color: var(--color-text-on-brand);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-semibold);
}
.empty-cta:active {
  opacity: 0.9;
  transform: scale(0.985);
}

@media (prefers-reduced-motion: reduce) {
  .empty-cta { transition: none; }
}
</style>