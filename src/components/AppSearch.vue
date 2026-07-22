<script setup lang="ts">
/**
 * 通用搜索框组件 AppSearch
 *
 * ⚠️ 重建说明（2026-07-22）：
 *   原工程 ToAssignTab.vue import 了 '@/components/AppSearch.vue'，
 *   但该文件在源工程中缺失（悬空引用，导致构建失败）。拆分为独立项目
 *   hx-logistics-h5 时，依据其调用处用法推断重建，风格对齐 AppButton.vue。
 *
 * 已知调用契约（company/tabs/ToAssignTab.vue）：
 *   <AppSearch v-model="keyword" placeholder="..." custom-class="..." />
 *   - v-model：绑定关键词字符串
 *   - placeholder：占位提示
 *   - custom-class：外层自定义样式类
 */

interface Props {
  /** v-model 绑定值（搜索关键词） */
  modelValue?: string
  /** 占位提示文案 */
  placeholder?: string
  /** 自定义根样式类 */
  customClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '搜索',
  customClass: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'confirm', value: string): void
  (e: 'clear'): void
}>()

function onInput(e: any) {
  emit('update:modelValue', e?.detail?.value ?? '')
}

function onConfirm(e: any) {
  emit('confirm', e?.detail?.value ?? props.modelValue)
}

function onClear() {
  emit('update:modelValue', '')
  emit('clear')
}
</script>

<template>
  <view :class="['app-search', customClass]">
    <image class="app-search-icon" src="/static/icons/list.svg" mode="aspectFit" />
    <input
      class="app-search-input"
      type="text"
      :value="modelValue"
      :placeholder="placeholder"
      placeholder-class="app-search-placeholder"
      confirm-type="search"
      @input="onInput"
      @confirm="onConfirm"
    />
    <text v-if="modelValue" class="app-search-clear" @click="onClear">✕</text>
  </view>
</template>

<style scoped>
.app-search {
  display: flex;
  align-items: center;
  gap: var(--space-xs, 12rpx);
  height: 72rpx;
  padding: 0 var(--space-md, 24rpx);
  background: var(--color-card, #fff);
  border: 1rpx solid var(--color-divider, #e5e6eb);
  border-radius: var(--radius-pill, 999rpx);
  transition: border-color var(--motion-fast, 0.15s) var(--ease-out-quart, ease);
}
.app-search:focus-within {
  border-color: var(--color-brand, #1677ff);
}
.app-search-icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
  opacity: 0.5;
}
.app-search-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  font-size: var(--font-size-body, 28rpx);
  color: var(--color-text-primary, #1d2129);
  background: transparent;
  border: none;
}
.app-search-placeholder {
  color: var(--color-text-placeholder, #c9cdd4);
}
.app-search-clear {
  flex-shrink: 0;
  width: 40rpx;
  height: 40rpx;
  line-height: 40rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--color-text-secondary, #86909c);
  border-radius: 50%;
}
.app-search-clear:active {
  background: var(--color-bg, #f2f3f5);
}

@media (prefers-reduced-motion: reduce) {
  .app-search {
    transition: none;
  }
}
</style>
