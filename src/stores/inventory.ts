/**
 * 库存 Pinia store（P2-1：库存对齐 Web 端 hx-order-system）
 * --------------------------------------------------------------
 * 业务对齐：
 *  - API 表面与 Web 端 zustand store 一致（create/update/lock/unlock/markShipped/importBatch）
 *  - ID 生成策略对齐 Web 端：INV-YYYYMMDD-XXXX（按天流水）
 *  - loadList 时 yardName 从 yards store 注入（不在 mock 里写死园区名）
 *
 * 持久化（参考 src/stores/driver.ts 模式）：
 *  - STORAGE_KEY = 'inventory_state'
 *  - 启动时若有缓存则优先用缓存（覆盖 mock）；否则用 mock 数据
 *  - 每个写 action 手动调 saveToStorage
 *  - reset() 物理删除缓存（切换角色时由 cacheVersion 兜底）
 *
 * F2 阶段：所有 action 改为调 API；loadList 改为异步拉取。
 */

import { defineStore } from 'pinia'
import type {
  Inventory,
  InventoryStatus,
  ValidatedRow,
  RowValidationStatus,
} from '@/types/shared/inventory'
import { MOCK_INVENTORY } from '@/mock/inventory'
import { useYardsStore } from './yards'
import { useCustomersStore } from './customers'

interface InventoryState {
  list: Inventory[]
  loading: boolean
  loaded: boolean
}

// ============== 持久化（与 driver.ts 同模式） ==============
const STORAGE_KEY = 'inventory_state'

function loadFromStorage(): Inventory[] {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Inventory[]) : []
  } catch {
    return []
  }
}

function saveToStorage(list: Inventory[]): void {
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(list))
  } catch (e) {
    console.error('[inventoryStore] saveToStorage failed:', e)
  }
}

function clearStorage(): void {
  try {
    uni.removeStorageSync(STORAGE_KEY)
  } catch {
    /* noop */
  }
}

// ============== ID 生成器：INV-YYYYMMDD-XXXX（按天流水） ==============
const dailyCounter: Record<string, number> = {}

function genInventoryId(): string {
  const now = new Date()
  const dateStr =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0')
  dailyCounter[dateStr] = (dailyCounter[dateStr] || 0) + 1
  return `INV-${dateStr}-${String(dailyCounter[dateStr]).padStart(4, '0')}`
}

// ============== Store ==============
export const useInventoryStore = defineStore('inventory', {
  state: (): InventoryState => {
    const cached = loadFromStorage()
    return {
      list: cached.length > 0 ? cached : [...MOCK_INVENTORY],
      loading: false,
      loaded: cached.length > 0,
    }
  },

  getters: {
    /** 可调度的库存（status === 'in_stock'，用于"调车"按钮 enable 判断） */
    getDispatchable: (s): Inventory[] => s.list.filter((i) => i.status === 'in_stock'),

    /** 按销售员过滤（mobile-h5 端核心入口：业务员只看到自己的库存） */
    getBySalesperson: (s) => (salesPersonId: string): Inventory[] =>
      s.list.filter((i) => i.salesPersonId === salesPersonId),
  },

  actions: {
    /**
     * 重新载入列表（带 yardName 注入 + 客户名称/地址兜底）
     *
     * 时机：
     *  - 启动时 main.ts 调（缓存优先）
     *  - 客户/园区字典更新时调（刷新 yardName）
     *
     * F2 阶段改为 await fetch('/api/inventory')。
     */
    loadList() {
      this.loading = true
      const yardMap = new Map(useYardsStore().list.map((y) => [y.id, y.name]))
      const custMap = new Map(useCustomersStore().list.map((c) => [c.id, c]))

      // 兜底注入 yardName（mock 没写死）；customerAddress 若缺失从 customers 注入
      const safe = this.list.map((i) => {
        const yardName = i.yardId ? yardMap.get(i.yardId) ?? i.yardName : i.yardName
        const cust = i.customerId ? custMap.get(i.customerId) : undefined
        return {
          ...i,
          yardName,
          customerName: cust?.name ?? i.customerName,
          customerAddress: i.customerAddress || cust?.address || '',
        }
      })
      this.list = safe
      this.loaded = true
      this.loading = false
      saveToStorage(safe)
    },

    /** 按 id 查库存 */
    getById(id: string): Inventory | undefined {
      return this.list.find((i) => i.id === id)
    },

    /** 按条码查库存（创建/编辑时校验唯一性） */
    getByBarcode(barcode: string): Inventory | undefined {
      return this.list.find((i) => i.barcode === barcode)
    },

    /** 按客户过滤 */
    getByCustomer(customerId: string): Inventory[] {
      return this.list.filter((i) => i.customerId === customerId)
    },

    /**
     * 创建库存（系统自动生成 id + importDate + 默认 status）
     *
     * @param data 含必填 materialCode/materialName/customerName/customerId/customerAddress/quantity/orderType + 业务字段
     */
    create(data: Omit<Inventory, 'id' | 'importDate' | 'status'>): Inventory {
      const inv: Inventory = {
        ...data,
        id: genInventoryId(),
        status: 'in_stock',
        importDate: new Date().toISOString(),
      }
      this.list = [inv, ...this.list]
      saveToStorage(this.list)
      return inv
    },

    /** 更新库存（按 id 覆盖；id/importDate 不变） */
    update(id: string, patch: Partial<Omit<Inventory, 'id' | 'importDate'>>): void {
      this.list = this.list.map((i) => (i.id === id ? { ...i, ...patch } : i))
      saveToStorage(this.list)
    },

    /** 物理删除（仅 in_stock 可删，替代作废） */
    removeInventory(id: string): void {
      this.list = this.list.filter((i) => !(i.id === id && i.status === 'in_stock'))
      saveToStorage(this.list)
    },

    /**
     * 锁定（in_stock → locked），支持单 ID 或多 ID；已锁的会静默跳过
     *
     * 当前 H5 不暴露入口（库存 Tab 上没有"锁定"按钮，锁定由调车单页面触发），
     * 但保留 API 以便未来对接 Web 端调车单。
     */
    lock(input: string | string[]): void {
      const ids = Array.isArray(input) ? input : [input]
      const idSet = new Set(ids)
      this.list = this.list.map((i) =>
        idSet.has(i.id) && i.status === 'in_stock' ? { ...i, status: 'locked' } : i,
      )
      saveToStorage(this.list)
    },

    /** 多 ID 锁定（显式入口） */
    lockMany(ids: string[]): void {
      this.lock(ids)
    },

    /** 解锁（locked → in_stock），用于调车单取消回滚 */
    unlock(input: string | string[]): void {
      const ids = Array.isArray(input) ? input : [input]
      const idSet = new Set(ids)
      this.list = this.list.map((i) =>
        idSet.has(i.id) && i.status === 'locked' ? { ...i, status: 'in_stock' } : i,
      )
      saveToStorage(this.list)
    },

    /** 标记已发货（locked → shipped），保留供未来联动 */
    markShipped(id: string): void {
      this.list = this.list.map((i) =>
        i.id === id && i.status === 'locked' ? { ...i, status: 'shipped' as InventoryStatus } : i,
      )
      saveToStorage(this.list)
    },

    /**
     * Excel 批量导入（H5 暂不做 UI，保留 API 以便未来对接）
     *
     * @param rows 校验后的行（含 status: valid / invalid / duplicate）
     * @param onConflict duplicate 行处理策略：'overwrite' | 'skip'
     * @returns 统计 { imported, overwritten, skipped }
     */
    importBatch(
      rows: ValidatedRow[],
      onConflict: 'overwrite' | 'skip',
    ): { imported: number; overwritten: number; skipped: number } {
      let imported = 0
      let overwritten = 0
      let skipped = 0
      const now = new Date().toISOString()
      const batchId = `BATCH-${Date.now()}`
      const newList = [...this.list]
      const customerLookup = (name: string) =>
        useCustomersStore().list.find((c) => c.name === name)

      for (const row of rows) {
        if (row.status !== 'valid' && row.status !== 'duplicate') continue

        const existingIndex = newList.findIndex((i) => i.barcode === row.raw.barcode)

        if (existingIndex >= 0) {
          // 重复行
          if (onConflict === 'overwrite') {
            const existing = newList[existingIndex]
            newList[existingIndex] = {
              ...existing,
              productionNo: row.raw.productionNo,
              materialCode: row.raw.materialCode,
              materialName: row.raw.materialName,
              productName: row.raw.productName,
              drawingNo: row.raw.drawingNo,
              category: row.raw.category,
              customerCode: row.raw.customerCode,
              orderType: row.raw.orderType,
              quantity: row.raw.quantity,
              quantityPerBox: row.raw.quantityPerBox,
              totalQuantity: row.raw.totalQuantity,
              unitWeight: row.raw.unitWeight,
              boxWeight: row.raw.boxWeight,
              netWeight: row.raw.netWeight,
              partitionWeightPerBox: row.raw.partitionWeightPerBox,
              partitionTotalWeight: row.raw.partitionTotalWeight,
              tonnagePerVehicle: row.raw.tonnagePerVehicle,
              stockType: row.raw.stockType,
              packaging: row.raw.packaging,
              age: row.raw.age,
              remark: row.raw.remark,
              importBatchId: batchId,
            }
            overwritten += 1
          } else {
            skipped += 1
          }
        } else {
          // 新增行
          const customer = customerLookup(row.raw.customerName)
          const inv: Inventory = {
            id: genInventoryId(),
            barcode: row.raw.barcode,
            productionNo: row.raw.productionNo,
            yardId: undefined,
            yardName: undefined,
            category: row.raw.category,
            materialCode: row.raw.materialCode,
            materialName: row.raw.materialName,
            productName: row.raw.productName,
            drawingNo: row.raw.drawingNo,
            customerId: customer?.id ?? '',
            customerCode: row.raw.customerCode,
            customerName: customer?.name ?? row.raw.customerName,
            customerAddress: customer?.address ?? '',
            shippingFrom: row.raw.shippingFrom,
            customerMaterialCode: row.raw.customerMaterialCode,
            orderType: row.raw.orderType,
            quantityPerBox: row.raw.quantityPerBox,
            quantity: row.raw.quantity,
            totalQuantity: row.raw.totalQuantity,
            unitWeight: row.raw.unitWeight,
            boxWeight: row.raw.boxWeight,
            netWeight: row.raw.netWeight,
            partitionWeightPerBox: row.raw.partitionWeightPerBox,
            partitionTotalWeight: row.raw.partitionTotalWeight,
            tonnagePerVehicle: row.raw.tonnagePerVehicle,
            stockType: row.raw.stockType,
            expectedArrivalAt: row.raw.expectedArrivalAt,
            packaging: row.raw.packaging,
            status: 'in_stock',
            age: row.raw.age,
            importDate: now,
            importBatchId: batchId,
            salesPersonName: row.raw.salesPersonName,
            remark: row.raw.remark,
          }
          newList.unshift(inv)
          imported += 1
        }
      }

      this.list = newList
      saveToStorage(newList)
      return { imported, overwritten, skipped }
    },

    /** 重置：清空 store + 删除缓存（角色切换兜底） */
    reset(): void {
      this.list = [...MOCK_INVENTORY]
      this.loaded = false
      clearStorage()
    },
  },
})

// 避免 lint 警告：导入 ValidatedRow / RowValidationStatus 仅用于类型导出
export type { ValidatedRow, RowValidationStatus }