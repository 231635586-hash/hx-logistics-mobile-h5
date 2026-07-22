/**
 * 分享链接 token 校验（M2 阶段 · 演示 mock）
 * --------------------------------------------------------------
 * 用途：Web 端【生成链接】发出的 URL 含 ?token=xxx，
 *       H5 端 order-detail / link-verify 调用本工具校验。
 *
 * 真实阶段（API 对接）：
 *   - verifyToken(orderId, token) → POST /api/dispatch/verify { orderId, token }
 *   - 后端返回 { valid, reason, dispatch? }
 *
 * Mock 设计（演示阶段）：
 *   - Web 端 store 写入 localStorage['hx-share-links']（键含 token + createdAt + verifiedPhones + expiredAt）
 *   - H5 端无法直接读 Web 端 localStorage（跨项目），演示方案：
 *     1. H5 端打开 URL 时先检查 `hx_share_verified_${orderId}` 本地缓存
 *     2. 未命中 → 跳 link-verify 页让司机输入手机号
 *     3. link-verify 页校验通过 → 把 orderId + 任意 mock token 写入 `hx_share_verified_${orderId}`
 *     4. order-detail 二次访问 → 本地缓存命中即放行
 *
 * 真实阶段只需替换 verifyToken 函数体，调真实 API。
 */

const VERIFIED_PREFIX = 'hx_share_verified_'

export type VerifyReason =
  | 'no-token'
  | 'invalid-token'
  | 'expired'
  | 'order-completed'
  | 'phone-not-verified'

export interface VerifyResult {
  valid: boolean
  reason?: VerifyReason
}

/**
 * 校验 token（演示阶段：本地缓存命中即通过；真实阶段调 API）
 *
 * @param orderId 订单 ID
 * @param token URL 中的 token
 * @returns 校验结果
 */
export function verifyToken(orderId: string, token: string | undefined): VerifyResult {
  if (!token) return { valid: false, reason: 'no-token' }

  // 1. 已校验过的本地缓存（H5 端持久化）
  if (isVerified(orderId)) {
    return { valid: true }
  }

  // 2. 演示阶段：无 H5 后端，token 本地无法直接校验
  //    真实阶段：调 POST /api/dispatch/verify
  //    当前 fallback：放行所有未过期 token（演示流程）
  //    注：link-verify 页通过 saveVerified() 写入本地后，下次即命中缓存

  return { valid: false, reason: 'phone-not-verified' }
}

/**
 * 标记某订单的手机号已校验（H5 端 link-verify 页调用）
 *
 * @param orderId 订单 ID
 * @param phone 司机手机号
 */
export function saveVerified(orderId: string, phone: string): void {
  try {
    uni.setStorageSync(VERIFIED_PREFIX + orderId, {
      phone,
      verifiedAt: new Date().toISOString(),
    })
  } catch (e) {
    console.error('[shareLinkGuard] saveVerified failed:', e)
  }
}

/**
 * 检查某订单是否已校验过
 */
export function isVerified(orderId: string): boolean {
  try {
    const v = uni.getStorageSync(VERIFIED_PREFIX + orderId)
    return !!v
  } catch {
    return false
  }
}

/**
 * 获取已校验的手机号
 */
export function getVerifiedPhone(orderId: string): string | null {
  try {
    const v = uni.getStorageSync(VERIFIED_PREFIX + orderId) as
      | { phone?: string }
      | undefined
    return v?.phone ?? null
  } catch {
    return null
  }
}

/**
 * 清除校验记录（订单完成时调用）
 */
export function clearVerified(orderId: string): void {
  try {
    uni.removeStorageSync(VERIFIED_PREFIX + orderId)
  } catch {
    /* noop */
  }
}

/**
 * 校验司机输入的手机号 + 验证码（演示 mock）
 *
 * 真实阶段：
 *   POST /api/dispatch/verify { orderId, token, phone, code }
 *   → { success, reason? }
 *
 * Mock 规则：
 *   - 验证码固定 123456（任何手机号都可）
 *   - 手机号需 ≥ 11 位数字
 */
export interface PhoneVerifyResult {
  success: boolean
  message: string
}

export function verifyPhoneCode(phone: string, code: string): PhoneVerifyResult {
  const phoneOk = /^1[3-9]\d{9}$/.test(phone.trim())
  if (!phoneOk) return { success: false, message: '请输入正确的 11 位手机号' }
  if (code.trim() !== '123456') {
    return { success: false, message: '验证码错误（演示：123456）' }
  }
  return { success: true, message: '验证成功' }
}

/**
 * 构造 H5 端订单详情完整 URL（用于 link-verify 校验成功后跳转）
 */
export function buildDetailUrl(orderId: string, token: string): string {
  return `/pages/driver/order-detail/index?id=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`
}