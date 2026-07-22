/**
 * 缓存版本化清理 — 功能更新后自动失效历史缓存
 * --------------------------------------------------------------
 * 背景：本 demo 用 localStorage 持久化角色、司机完单照片等数据，
 *   但历史上无版本机制。功能一更新，旧结构缓存残留会与新代码冲突。
 *
 * 机制：启动时比对 CACHE_VERSION 与已存版本号：
 *   - 不一致（含首次访问 / 早期无版本号的历史遗留缓存）→ 清空所有受管键 → 写入当前版本
 *   - 一致 → 不动
 *
 * ⭐ 用法：每次发布"会改变缓存数据结构"的功能后，只需 bump CACHE_VERSION，
 *   所有用户下次打开时旧缓存自动失效，无需手动清浏览器。
 */

/** 缓存版本号：改动缓存结构后请递增（如 '2026-07-22.3'） */
export const CACHE_VERSION = '2026-07-22.2'

/** 版本号存储键（不受管，用于比对） */
const VERSION_KEY = 'hx_cache_version'

/** 受管理的历史缓存键 — 版本变更时全部清理 */
const MANAGED_KEYS = [
  'hx_user_role',           // stores/role.ts   当前角色
  'driver_state',           // stores/driver.ts 司机完单照片(base64)等
  'inventory_state',        // stores/inventory.ts 库存列表（P2-1 新增）
  'ui',                     // DemoControlPanel  当前 Tab
  '__last_error',           // utils/errorHandler.ts 最后一次错误
  '__inventory_just_added', // pages/salesperson  高亮标记
]

function readSync(key: string): string | null {
  try {
    return (uni.getStorageSync(key) as string) || null
  } catch {
    return null
  }
}

function removeSync(key: string): void {
  try {
    uni.removeStorageSync(key)
  } catch {
    /* noop */
  }
}

function writeSync(key: string, val: string): void {
  try {
    uni.setStorageSync(key, val)
  } catch {
    /* noop */
  }
}

/**
 * 启动时调用（应在任何 store 读取 / DemoControlPanel 挂载之前）。
 * 版本不符则清掉所有受管历史缓存，并写入当前版本号。
 */
export function ensureCacheVersion(): void {
  const stored = readSync(VERSION_KEY)
  if (stored === CACHE_VERSION) return

  MANAGED_KEYS.forEach(removeSync)
  writeSync(VERSION_KEY, CACHE_VERSION)

  console.info(
    stored === null
      ? `[cache] 初始化缓存版本 ${CACHE_VERSION}，已清理历史遗留缓存`
      : `[cache] 缓存版本 ${stored} -> ${CACHE_VERSION}，已清理旧缓存`,
  )
}
