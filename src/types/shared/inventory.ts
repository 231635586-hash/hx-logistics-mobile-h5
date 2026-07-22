/**
 * 库存共享类型（P2-1：库存完全对齐 Web 端 hx-order-system）
 * --------------------------------------------------------------
 * 业务对齐：
 *  - 字段集对齐 Web 端 `hx-order-system/src/types/inventory.ts`（30+ 字段）
 *  - 字段命名、枚举值、label 中文完全复用 Web 端定义
 *  - 删除 mobile-h5 早期简化版的 `unit` 字段（Web 端无；箱数即 quantity）
 *  - Yard / Customer 类型对齐 Web 端（system.ts / customer.ts）
 *  - InventoryImportRow / ValidatedRow 类型预留（H5 暂不做导入，但类型先对齐）
 *
 * F2 阶段说明：本类型按 Web 端定义锁死，**不再扩展 F2 API 拉取口**。
 *   真实阶段对接 API 时，store 层直接调 create/update，类型不变。
 */

// ============================================================
// 1. 枚举类型（对齐 Web 端 types/inventory.ts + types/system.ts + types/customer.ts）
// ============================================================

/** 库存状态：与 Web 端 Inventory.status 同语义 */
export type InventoryStatus = 'in_stock' | 'locked' | 'shipped' | 'voided'

/** 库存类型：现货 / 等货 */
export type StockType = 'in_stock_now' | 'waiting'

/** 物料类别：毛坯 / 加工件 */
export type MaterialCategory = 'rough' | 'processed'

/** 包装方式 */
export type Packaging = 'ton_bag' | 'zhongji_ub108' | 'wooden_box'

/** 订单类型 */
export type OrderType = 'rough_self_use' | 'normal' | 'sample' | 'return'

/** 园区状态 */
export type EnableStatus = 'enabled' | 'disabled'

/** 客户状态 */
export type CustomerStatus = 'active' | 'inactive'

// ============================================================
// 2. Yard 园区（对齐 Web 端 types/system.ts）
// ============================================================

export interface Yard {
  /** 园区 id */
  id: string
  /** 园区名称（如：秦壁、甘亭） */
  name: string
  /** 园区编码 */
  code: string
  /** 园区地址 */
  address?: string
  /** 启用状态 */
  status: EnableStatus
  /** 备注 */
  remark?: string
  /** 创建时间 ISO 字符串 */
  createdAt: string
}

// ============================================================
// 3. Customer 客户（对齐 Web 端 types/customer.ts）
// ============================================================

/** 客户收货地址 GPS + 联系人信息 */
export interface CustomerSite {
  lng: number
  lat: number
  radiusM: number
  contactName?: string
  contactPhone?: string
}

export interface Customer {
  /** 系统 id */
  id: string
  /** 客户编号（可选） */
  code?: string
  /** 客户名称 */
  name: string
  /** 客户地址 */
  address: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 启用状态 */
  status: CustomerStatus
  /** 备注 */
  remark?: string
  /** 创建时间 ISO 字符串 */
  createdAt: string
  /** 创建人 id */
  creatorId?: string
  /** 创建人姓名 */
  creatorName?: string
  /** 收货地址 GPS */
  site?: CustomerSite
}

// ============================================================
// 4. Inventory 完整字段（对齐 Web 端）
// ============================================================

export interface Inventory {
  /** 系统单号：INV-YYYYMMDD-XXXX（按天流水，store 生成） */
  id: string
  /** 条码编号（外部导入，可能重复；新建必填） */
  barcode: string
  /** 生产编号 */
  productionNo?: string

  // ===== 归属 / 类别 =====
  /** 归属园区 id（关联 yards.id） */
  yardId?: string
  /** 归属园区名称（冗余，由 store loadList 从 yards 注入） */
  yardName?: string
  /** 物料类别 */
  category?: MaterialCategory

  // ===== 物料基础信息 =====
  /** 物料编码（必填） */
  materialCode: string
  /** 物料名称（必填） */
  materialName: string
  /** 产品名称（业务展示名，可能与 materialName 相同） */
  productName?: string
  /** 图号 */
  drawingNo?: string
  /** 旧字段保留：物料图号（同 drawingNo） */
  materialDrawingNo?: string

  // ===== 客户信息 =====
  /** 客户编号（可选） */
  customerCode?: string
  /** 客户 id（关联 customers.id） */
  customerId: string
  /** 客户名称（必填，冗余快照） */
  customerName: string
  /** 客户地址（冗余快照） */
  customerAddress: string
  /** 发货地 */
  shippingFrom?: string
  /** 客户物料编码 */
  customerMaterialCode?: string

  /** 订单类型（必填） */
  orderType: OrderType

  // ===== 数量与重量（对齐 Web 端"添加待调货明细"）=====
  /** 单箱数量（件/箱） */
  quantityPerBox?: number
  /** 箱数（即 quantity；展示与计费核心） */
  quantity: number
  /** 总数（展示用 = quantityPerBox × quantity） */
  totalQuantity?: number
  /** 单重（单件重量 kg） */
  unitWeight?: number
  /** 箱重（单箱包装重 kg） */
  boxWeight?: number
  /** 净重（kg） */
  netWeight?: number
  /** 单箱隔板重 kg */
  partitionWeightPerBox?: number
  /** 隔板总重 kg */
  partitionTotalWeight?: number

  /** 吨位/车（车辆载重吨位） */
  tonnagePerVehicle?: number

  /** 现货/等货 */
  stockType?: StockType
  /** 预计到货时间（仅 stockType='waiting' 时填写；ISO 日期字符串） */
  expectedArrivalAt?: string

  /** 包装方式 */
  packaging?: Packaging

  /** 库存状态 */
  status: InventoryStatus
  /** 库龄（天，手动输入或按 importDate 自动算） */
  age?: number

  /** 导入日期 ISO */
  importDate: string
  /** 导入批次号（Excel 批量导入时由 store 生成） */
  importBatchId?: string

  // ===== 业务员（录入人）=====
  /** 业务员用户 id（关联 users.id） */
  salesPersonId?: string
  /** 业务员姓名（与 users.realName 对应，新建时由系统自动注入） */
  salesPersonName?: string

  /** 备注 */
  remark?: string
}

// ============================================================
// 5. Label 字典（中文文案对齐 Web 端）
// ============================================================

export const INVENTORY_STATUS_LABEL: Record<InventoryStatus, string> = {
  in_stock: '已入库',
  locked: '已锁定',
  shipped: '已发货',
  voided: '已作废',
}

export const INVENTORY_STATUS_COLOR: Record<InventoryStatus, string> = {
  in_stock: 'green',
  locked: 'gold',
  shipped: 'blue',
  voided: 'default',
}

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  rough_self_use: '毛坯自用',
  normal: '正常订单',
  sample: '样品订单',
  return: '退货入库',
}

export const PACKAGING_LABEL: Record<Packaging, string> = {
  ton_bag: '吨袋',
  zhongji_ub108: '中集UB-108',
  wooden_box: '木箱',
}

export const MATERIAL_CATEGORY_LABEL: Record<MaterialCategory, string> = {
  rough: '毛坯',
  processed: '加工件',
}

export const STOCK_TYPE_LABEL: Record<StockType, string> = {
  in_stock_now: '现货',
  waiting: '等货',
}

// ============================================================
// 6. Select Options（供 Mobile H5 Form 的 Select/Chip 使用）
// ============================================================

export const ORDER_TYPE_OPTIONS = (Object.keys(ORDER_TYPE_LABEL) as OrderType[]).map((v) => ({
  label: ORDER_TYPE_LABEL[v],
  value: v,
}))

export const PACKAGING_OPTIONS = (Object.keys(PACKAGING_LABEL) as Packaging[]).map((v) => ({
  label: PACKAGING_LABEL[v],
  value: v,
}))

export const MATERIAL_CATEGORY_OPTIONS = (Object.keys(MATERIAL_CATEGORY_LABEL) as MaterialCategory[]).map(
  (v) => ({ label: MATERIAL_CATEGORY_LABEL[v], value: v }),
)

export const STOCK_TYPE_OPTIONS = (Object.keys(STOCK_TYPE_LABEL) as StockType[]).map((v) => ({
  label: STOCK_TYPE_LABEL[v],
  value: v,
}))

/** 库存状态下拉选项（去掉"已作废"，新建场景不会选作废） */
export const INVENTORY_STATUS_OPTIONS = (
  Object.keys(INVENTORY_STATUS_LABEL) as InventoryStatus[]
)
  .filter((s) => s !== 'voided')
  .map((v) => ({ label: INVENTORY_STATUS_LABEL[v], value: v }))

// ============================================================
// 7. Excel 导入行类型（类型先对齐；H5 暂不做导入但保留）
// --------------------------------------------------------------
// 与 Inventory 的区别：id / importDate / status 由系统生成
// ============================================================

export interface InventoryImportRow {
  barcode: string
  productionNo?: string
  yardName?: string
  category?: MaterialCategory
  materialCode: string
  materialName: string
  productName?: string
  drawingNo?: string
  customerCode?: string
  customerName: string
  shippingFrom?: string
  customerMaterialCode?: string
  orderType: OrderType
  quantityPerBox?: number
  quantity: number
  totalQuantity?: number
  unitWeight?: number
  boxWeight?: number
  netWeight?: number
  partitionWeightPerBox?: number
  partitionTotalWeight?: number
  tonnagePerVehicle?: number
  stockType?: StockType
  expectedArrivalAt?: string
  packaging?: Packaging
  age?: number
  remark?: string
  /** 业务员姓名（导入时由调用方根据当前登录用户填入，Excel 不需要提供） */
  salesPersonName?: string
}

/** Excel 校验结果 */
export type RowValidationStatus = 'valid' | 'invalid' | 'duplicate'

export interface ValidatedRow {
  rowIndex: number
  raw: InventoryImportRow
  status: RowValidationStatus
  /** 错误信息（invalid 时填写） */
  errors: string[]
  /** 重复时关联的现有记录 id（duplicate 时填写） */
  existingRecordId?: string
}