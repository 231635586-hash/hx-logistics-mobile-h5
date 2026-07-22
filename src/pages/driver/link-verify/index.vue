<script setup lang="ts">
/**
 * 司机订单链接验证页（M2 阶段 · 演示）
 * --------------------------------------------------------------
 * 用途：Web 端【生成链接】发出的 URL，司机首次访问时
 *       需要输入手机号 + 验证码（演示：123456）校验。
 *       校验通过后缓存 token 到 localStorage 并跳详情页。
 *
 * 真实阶段：
 *   POST /api/dispatch/verify { orderId, token, phone, code }
 *   → { success: boolean, reason?: string }
 *
 * Mock 设计：
 *   - 验证码固定 123456（任何 11 位手机号都可）
 *   - 校验通过后 saveVerified(orderId, phone) 写入 localStorage
 *   - 跳到 /pages/driver/order-detail/index?id=xxx&token=xxx
 */

import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  verifyPhoneCode,
  saveVerified,
  buildDetailUrl,
} from '@/utils/shareLinkGuard'

const orderId = ref('')
const token = ref('')
const phone = ref('')
const code = ref('')
const submitting = ref(false)
const errorMsg = ref('')

onLoad((query: any) => {
  orderId.value = query?.orderId || ''
  token.value = query?.token || ''
  if (!orderId.value) {
    errorMsg.value = '缺少订单参数'
  }
})

const canSubmit = computed(
  () => phone.value.trim().length === 11 && code.value.trim().length === 6 && !submitting.value,
)

function onSubmit() {
  if (!orderId.value) {
    errorMsg.value = '缺少订单参数'
    return
  }
  errorMsg.value = ''
  submitting.value = true

  // 校验手机号 + 验证码（mock）
  const result = verifyPhoneCode(phone.value, code.value)
  if (!result.success) {
    errorMsg.value = result.message
    submitting.value = false
    uni.showToast({ title: result.message, icon: 'none' })
    return
  }

  // 校验通过 → 缓存 + 跳详情
  saveVerified(orderId.value, phone.value)
  uni.showToast({ title: '验证成功', icon: 'success' })
  setTimeout(() => {
    uni.redirectTo({
      url: buildDetailUrl(orderId.value, token.value),
    })
  }, 600)
}

function onFillDemo() {
  phone.value = '13800000000'
  code.value = '123456'
}
</script>

<template>
  <view class="page">
    <!-- 顶部说明区 -->
    <view class="header">
      <view class="header-icon">🔒</view>
      <text class="header-title">订单链接验证</text>
      <text class="header-desc">为保障订单信息安全，司机首次访问需验证手机号</text>
    </view>

    <!-- 订单信息（订单 ID） -->
    <view v-if="orderId" class="order-info">
      <view class="order-info-row">
        <text class="info-label">订单编号</text>
        <text class="info-value">{{ orderId }}</text>
      </view>
    </view>

    <!-- 表单 -->
    <view class="form">
      <view class="form-row">
        <text class="form-label">📱 手机号</text>
        <input
          v-model="phone"
          class="form-input"
          type="number"
          maxlength="11"
          placeholder="请输入 11 位手机号"
          placeholder-class="form-placeholder"
        />
      </view>

      <view class="form-row">
        <text class="form-label">🔢 验证码</text>
        <input
          v-model="code"
          class="form-input"
          type="number"
          maxlength="6"
          placeholder="演示环境：123456"
          placeholder-class="form-placeholder"
        />
      </view>

      <view v-if="errorMsg" class="form-error">{{ errorMsg }}</view>

      <button
        class="form-submit"
        :disabled="!canSubmit"
        @click="onSubmit"
      >
        {{ submitting ? '验证中...' : '验证并查看订单' }}
      </button>

      <view class="form-tip" @click="onFillDemo">
        💡 演示模式：点此自动填入手机号 + 验证码
      </view>
    </view>

    <!-- 底部说明 -->
    <view class="footer-tip">
      <text class="footer-tip-title">📋 验证说明</text>
      <view class="footer-tip-list">
        <text>• 首次访问需验证，之后 7 天内无需重复</text>
        <text>• 验证码演示为 123456（真实环境会发送短信）</text>
        <text>• 订单完成后链接自动失效</text>
        <text>• 如有问题请联系发货人</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--color-bg, #f5f5f5);
  padding: var(--space-xl, 48rpx) var(--space-lg, 32rpx);
  box-sizing: border-box;
}

/* ===== 顶部说明 ===== */
.header {
  text-align: center;
  margin-bottom: var(--space-xl, 48rpx);
}
.header-icon {
  font-size: 96rpx;
  line-height: 1;
  margin-bottom: var(--space-md, 24rpx);
}
.header-title {
  display: block;
  font-size: 40rpx;
  font-weight: var(--font-weight-bold, 700);
  color: var(--color-text-primary, #1a1a1a);
  margin-bottom: var(--space-sm, 16rpx);
}
.header-desc {
  display: block;
  font-size: 26rpx;
  color: var(--color-text-secondary, #6b7280);
  line-height: 1.5;
  padding: 0 var(--space-lg);
}

/* ===== 订单信息 ===== */
.order-info {
  background: var(--color-card, #fff);
  border-radius: var(--radius-lg, 24rpx);
  padding: var(--space-md, 24rpx) var(--space-lg, 32rpx);
  margin-bottom: var(--space-md, 24rpx);
  box-shadow: var(--shadow-sm, 0 1rpx 4rpx rgba(0, 0, 0, 0.04));
}
.order-info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.info-label {
  font-size: 26rpx;
  color: var(--color-text-secondary, #6b7280);
}
.info-value {
  font-size: 28rpx;
  color: var(--color-text-primary, #1a1a1a);
  font-weight: var(--font-weight-semibold, 600);
  font-family: var(--font-family-mono, monospace);
}

/* ===== 表单 ===== */
.form {
  background: var(--color-card, #fff);
  border-radius: var(--radius-lg, 24rpx);
  padding: var(--space-lg, 32rpx);
  box-shadow: var(--shadow-sm, 0 1rpx 4rpx rgba(0, 0, 0, 0.04));
}
.form-row {
  margin-bottom: var(--space-lg, 32rpx);
}
.form-label {
  display: block;
  font-size: 28rpx;
  color: var(--color-text-regular, #4b5563);
  margin-bottom: var(--space-sm, 16rpx);
  font-weight: var(--font-weight-medium, 500);
}
.form-input {
  display: block;
  width: 100%;
  height: 88rpx;
  padding: 0 var(--space-md, 24rpx);
  background: var(--color-bg, #f5f5f5);
  border-radius: var(--radius-md, 16rpx);
  font-size: 32rpx;
  color: var(--color-text-primary, #1a1a1a);
  border: 1rpx solid transparent;
  box-sizing: border-box;
  font-family: var(--font-family-mono, monospace);
  letter-spacing: 2rpx;
}
.form-placeholder {
  color: var(--color-text-placeholder, #9ca3af);
  font-family: var(--font-family-sans, sans-serif);
  letter-spacing: 0;
}
.form-error {
  font-size: 24rpx;
  color: var(--color-danger, #ef4444);
  margin-bottom: var(--space-md, 24rpx);
  padding: var(--space-sm, 16rpx);
  background: var(--color-danger-bg, #fef2f2);
  border-radius: var(--radius-sm, 12rpx);
  text-align: center;
}
.form-submit {
  display: block;
  width: 100%;
  height: 88rpx;
  background: var(--color-brand, #1677ff);
  color: #fff;
  border: none;
  border-radius: var(--radius-md, 16rpx);
  font-size: 30rpx;
  font-weight: var(--font-weight-semibold, 600);
  margin-top: var(--space-sm, 16rpx);
  transition: opacity 200ms;
}
.form-submit:active { opacity: 0.85; transform: scale(0.985); }
.form-submit:disabled {
  opacity: 0.5;
  background: var(--color-text-placeholder, #9ca3af);
}
.form-tip {
  margin-top: var(--space-md, 24rpx);
  text-align: center;
  font-size: 24rpx;
  color: var(--color-brand, #1677ff);
  padding: var(--space-sm, 16rpx);
}
.form-tip:active { opacity: 0.7; }

/* ===== 底部说明 ===== */
.footer-tip {
  margin-top: var(--space-xl, 48rpx);
  padding: var(--space-md, 24rpx);
  background: var(--color-brand-bg, #eff6ff);
  border-radius: var(--radius-md, 16rpx);
  border: 1rpx solid var(--color-brand-bg, #d6e4ff);
}
.footer-tip-title {
  display: block;
  font-size: 26rpx;
  color: var(--color-text-primary, #1a1a1a);
  font-weight: var(--font-weight-semibold, 600);
  margin-bottom: var(--space-sm, 16rpx);
}
.footer-tip-list {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.footer-tip-list text {
  font-size: 24rpx;
  color: var(--color-text-regular, #4b5563);
  line-height: 1.6;
}

@media (prefers-reduced-motion: reduce) {
  .form-submit { transition: none; }
}
</style>