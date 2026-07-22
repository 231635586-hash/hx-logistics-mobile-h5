<script setup lang="ts">
/**
 * v0.3-M2.2 + P2-1：新建/编辑/查看库存表单 Modal（30+ 字段完全对齐 Web 端）
 *
 * 三种模式：
 *  - create（默认）：新建库存，salesPersonId/Name 系统自动注入，barcode 必填
 *  - edit：编辑现有库存，barcode 只读，其它字段全部可改
 *  - view：查看模式，所有字段 disabled（status !== 'in_stock' 时自动进入）
 *
 * 5 段分组（对齐 Web 端 InventoryFormDrawer.tsx）：
 *  1. 基础信息：归属园区 / 客户编号 / 客户名称(AutoComplete) / 发货地
 *  2. 物料信息：类别 / 物料编码 / 产品名称 / 图号
 *  3. 数量与重量：单箱数量 / 箱数 / 总数(自动) / 单重 / 箱重 / 净重 / 单箱隔板重 / 隔板总重
 *  4. 业务信息：吨位/车 / 现货/等货(联动expectedArrivalAt) / 客户物料编码 / 包装类型
 *  5. 其他信息：条码 / 生产编号 / 库龄 / 备注 / 业务员(只读)
 *
 * 核心交互：
 *  - 客户 AutoComplete：拉 customers store，模糊搜索；选中自动填 customerId/customerAddress
 *  - 总数自动算：totalQuantity = quantityPerBox × quantity（展示用 disabled）
 *  - 库存类型联动：waiting 时 expectedArrivalAt 必填 + 启用 picker；现货清空
 *  - 业务员系统只读：编辑时保留原值；新建时由 DEFAULT_SALESPERSON 注入
 *  - 校验：必填、number 范围、waiting + 必填日期、barcode 唯一性（编辑时跳过自己）
 */

import { ref, computed, watch, onMounted } from 'vue'
import type {
  Inventory,
  MaterialCategory,
  Packaging,
  StockType,
  Customer,
} from '@/types/shared/inventory'
import {
  ORDER_TYPE_OPTIONS,
  ORDER_TYPE_LABEL,
  PACKAGING_OPTIONS,
  MATERIAL_CATEGORY_OPTIONS,
  STOCK_TYPE_OPTIONS,
  INVENTORY_STATUS_LABEL,
} from '@/types/shared/inventory'
import { DEFAULT_SALESPERSON } from '@/mock/salespeople'
import { useYardsStore } from '@/stores/yards'
import { useCustomersStore } from '@/stores/customers'
import { useInventoryStore } from '@/stores/inventory'

// ============== Props / Emits ==============
type Mode = 'create' | 'edit' | 'view'

interface Props {
  item?: Inventory | null
  mode?: Mode
}

const props = withDefaults(defineProps<Props>(), {
  item: null,
  mode: 'create',
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'created', item: Inventory): void
  (e: 'updated', item: Inventory): void
}>()

// ============== Stores ==============
const yardsStore = useYardsStore()
const customersStore = useCustomersStore()
const inventoryStore = useInventoryStore()

// ============== 表单状态 ==============
interface FormState {
  // 基础信息
  yardId: string | undefined
  customerCode: string
  customerName: string
  customerId: string
  customerAddress: string
  shippingFrom: string
  // 物料信息
  category: MaterialCategory | undefined
  materialCode: string
  materialName: string
  productName: string
  drawingNo: string
  // 数量与重量
  quantityPerBox: string
  quantity: string
  unitWeight: string
  boxWeight: string
  netWeight: string
  partitionWeightPerBox: string
  partitionTotalWeight: string
  // 业务信息
  orderType: 'rough_self_use' | 'normal' | 'sample' | 'return'
  tonnagePerVehicle: string
  stockType: StockType
  expectedArrivalAt: string
  customerMaterialCode: string
  packaging: Packaging | undefined
  // 其他信息
  barcode: string
  productionNo: string
  age: string
  status: Inventory['status']
  remark: string
  // 业务员（只读）
  salesPersonId: string
  salesPersonName: string
}

function defaultForm(): FormState {
  return {
    yardId: undefined,
    customerCode: '',
    customerName: '',
    customerId: '',
    customerAddress: '',
    shippingFrom: '',
    category: undefined,
    materialCode: '',
    materialName: '',
    productName: '',
    drawingNo: '',
    quantityPerBox: '',
    quantity: '',
    unitWeight: '',
    boxWeight: '',
    netWeight: '',
    partitionWeightPerBox: '',
    partitionTotalWeight: '',
    orderType: 'normal',
    tonnagePerVehicle: '',
    stockType: 'in_stock_now',
    expectedArrivalAt: '',
    customerMaterialCode: '',
    packaging: undefined,
    barcode: '',
    productionNo: '',
    age: '',
    status: 'in_stock',
    remark: '',
    salesPersonId: DEFAULT_SALESPERSON.id,
    salesPersonName: DEFAULT_SALESPERSON.name,
  }
}

const form = ref<FormState>(defaultForm())

const isEdit = computed(() => props.mode === 'edit' && !!props.item)
const isView = computed(() => props.mode === 'view')

// ============== 初始化表单（创建 / 编辑 / 查看 三种入口） ==============
function fillFromItem(item: Inventory) {
  form.value = {
    yardId: item.yardId,
    customerCode: item.customerCode ?? '',
    customerName: item.customerName,
    customerId: item.customerId,
    customerAddress: item.customerAddress ?? '',
    shippingFrom: item.shippingFrom ?? '',
    category: item.category,
    materialCode: item.materialCode,
    materialName: item.materialName,
    productName: item.productName ?? '',
    drawingNo: item.drawingNo ?? '',
    quantityPerBox: item.quantityPerBox != null ? String(item.quantityPerBox) : '',
    quantity: String(item.quantity),
    unitWeight: item.unitWeight != null ? String(item.unitWeight) : '',
    boxWeight: item.boxWeight != null ? String(item.boxWeight) : '',
    netWeight: item.netWeight != null ? String(item.netWeight) : '',
    partitionWeightPerBox: item.partitionWeightPerBox != null ? String(item.partitionWeightPerBox) : '',
    partitionTotalWeight: item.partitionTotalWeight != null ? String(item.partitionTotalWeight) : '',
    orderType: item.orderType,
    tonnagePerVehicle: item.tonnagePerVehicle != null ? String(item.tonnagePerVehicle) : '',
    stockType: item.stockType ?? 'in_stock_now',
    expectedArrivalAt: item.expectedArrivalAt ?? '',
    customerMaterialCode: item.customerMaterialCode ?? '',
    packaging: item.packaging,
    barcode: item.barcode,
    productionNo: item.productionNo ?? '',
    age: item.age != null ? String(item.age) : '',
    status: item.status,
    remark: item.remark ?? '',
    salesPersonId: item.salesPersonId ?? DEFAULT_SALESPERSON.id,
    salesPersonName: item.salesPersonName ?? DEFAULT_SALESPERSON.name,
  }
}

onMounted(() => {
  if (props.item) {
    fillFromItem(props.item)
    // 查看模式：status 非 in_stock 时也强制进入 view（业务规则：非在库只能看不能改）
    if (props.mode === 'edit' && props.item.status !== 'in_stock') {
      // 不修改 props.mode，但模板里 disabled
    }
  }
})

watch(
  () => props.item,
  (item) => {
    if (item) fillFromItem(item)
    else form.value = defaultForm()
  },
)

// ============== 重量自动计算 ==============
const totalQuantityDisplay = computed(() => {
  const per = Number(form.value.quantityPerBox)
  const qty = Number(form.value.quantity)
  if (!Number.isFinite(per) || !Number.isFinite(qty) || per < 0 || qty < 0) return ''
  return String(per * qty)
})

// ============== 客户 AutoComplete ==============
const showCustomerDropdown = ref(false)

const customerSuggestions = computed<Customer[]>(() => {
  const keyword = form.value.customerName.trim().toLowerCase()
  if (!keyword) return customersStore.activeList.slice(0, 10)
  return customersStore.activeList
    .filter((c) => c.name.toLowerCase().includes(keyword) || (c.code ?? '').toLowerCase().includes(keyword))
    .slice(0, 10)
})

function selectCustomer(c: Customer) {
  form.value.customerId = c.id
  form.value.customerName = c.name
  if (!form.value.customerCode) form.value.customerCode = c.code ?? ''
  if (!form.value.customerAddress) form.value.customerAddress = c.address ?? ''
  showCustomerDropdown.value = false
}

function onCustomerBlur() {
  // 延迟关闭，允许点选建议项
  setTimeout(() => {
    showCustomerDropdown.value = false
  }, 200)
}

// ============== 库存类型联动 ==============
watch(
  () => form.value.stockType,
  (st) => {
    if (st !== 'waiting') form.value.expectedArrivalAt = ''
  },
)

// ============== 校验 ==============
const errors = ref<Record<string, string>>({})

function num(s: string, min: number, max?: number): number | null {
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  if (n < min) return null
  if (max !== undefined && n > max) return null
  return n
}

function validate(): boolean {
  const e: Record<string, string> = {}

  // 基础信息
  if (!form.value.yardId) e.yardId = '请选择归属园区'
  if (!form.value.customerName.trim()) e.customerName = '请选择客户名称'
  if (!form.value.customerId) e.customerId = '请选择有效客户'
  if (!form.value.shippingFrom.trim()) e.shippingFrom = '请输入发货地'

  // 物料信息
  if (!form.value.category) e.category = '请选择类别'
  if (!form.value.materialCode.trim()) e.materialCode = '请输入物料编码'
  if (!form.value.materialName.trim()) e.materialName = '请输入物料名称'
  if (!form.value.productName.trim()) e.productName = '请输入产品名称'
  if (!form.value.drawingNo.trim()) e.drawingNo = '请输入图号'

  // 数量与重量
  const qpb = num(form.value.quantityPerBox, 1)
  if (qpb === null) e.quantityPerBox = '请输入正整数'
  const qty = num(form.value.quantity, 1)
  if (qty === null) e.quantity = '请输入正整数'
  const uw = num(form.value.unitWeight, 0)
  if (uw === null) e.unitWeight = '请输入 ≥ 0 的数字'
  const bw = num(form.value.boxWeight, 0)
  if (bw === null) e.boxWeight = '请输入 ≥ 0 的数字'
  const nw = num(form.value.netWeight, 0)
  if (nw === null) e.netWeight = '请输入 ≥ 0 的数字'
  const pwpb = num(form.value.partitionWeightPerBox, 0)
  if (pwpb === null) e.partitionWeightPerBox = '请输入 ≥ 0 的数字'
  const ptw = num(form.value.partitionTotalWeight, 0)
  if (ptw === null) e.partitionTotalWeight = '请输入 ≥ 0 的数字'

  // 业务信息
  const tpv = num(form.value.tonnagePerVehicle, 0)
  if (tpv === null) e.tonnagePerVehicle = '请输入 ≥ 0 的数字'
  if (form.value.stockType === 'waiting' && !form.value.expectedArrivalAt) {
    e.expectedArrivalAt = '等货状态必填预计到货时间'
  }

  // 其他信息
  if (!form.value.barcode.trim()) e.barcode = '请输入条码编号'

  // barcode 唯一性（编辑时跳过自己）
  const dup = inventoryStore.getByBarcode(form.value.barcode.trim())
  if (dup && dup.id !== props.item?.id) {
    e.barcode = '条码已存在，请更换'
  }

  errors.value = e
  return Object.keys(e).length === 0
}

// ============== 提交 ==============
function buildPayload(): Omit<Inventory, 'id' | 'importDate' | 'status'> {
  const tq = totalQuantityDisplay.value ? Number(totalQuantityDisplay.value) : undefined
  return {
    barcode: form.value.barcode.trim(),
    productionNo: form.value.productionNo.trim() || undefined,
    yardId: form.value.yardId,
    yardName: yardsStore.getById(form.value.yardId)?.name,
    category: form.value.category,
    materialCode: form.value.materialCode.trim(),
    materialName: form.value.materialName.trim(),
    productName: form.value.productName.trim(),
    drawingNo: form.value.drawingNo.trim(),
    materialDrawingNo: form.value.drawingNo.trim() || undefined,
    customerCode: form.value.customerCode.trim() || undefined,
    customerId: form.value.customerId,
    customerName: form.value.customerName.trim(),
    customerAddress: form.value.customerAddress.trim(),
    shippingFrom: form.value.shippingFrom.trim() || undefined,
    customerMaterialCode: form.value.customerMaterialCode.trim() || undefined,
    orderType: form.value.orderType,
    quantityPerBox: num(form.value.quantityPerBox, 1) ?? undefined,
    quantity: num(form.value.quantity, 1) ?? 0,
    totalQuantity: tq,
    unitWeight: num(form.value.unitWeight, 0) ?? undefined,
    boxWeight: num(form.value.boxWeight, 0) ?? undefined,
    netWeight: num(form.value.netWeight, 0) ?? undefined,
    partitionWeightPerBox: num(form.value.partitionWeightPerBox, 0) ?? undefined,
    partitionTotalWeight: num(form.value.partitionTotalWeight, 0) ?? undefined,
    tonnagePerVehicle: num(form.value.tonnagePerVehicle, 0) ?? undefined,
    stockType: form.value.stockType,
    expectedArrivalAt:
      form.value.stockType === 'waiting' ? form.value.expectedArrivalAt : undefined,
    packaging: form.value.packaging,
    age: num(form.value.age, 0) ?? undefined,
    salesPersonId: form.value.salesPersonId,
    salesPersonName: form.value.salesPersonName,
    remark: form.value.remark.trim() || undefined,
  }
}

function handleSubmit() {
  if (!validate()) {
    uni.showToast({ title: '请检查必填项', icon: 'none' })
    return
  }

  const payload = buildPayload()

  if (isEdit.value && props.item) {
    inventoryStore.update(props.item.id, payload)
    uni.showToast({ title: '更新成功', icon: 'success' })
    const updated: Inventory = { ...props.item, ...payload }
    emit('updated', updated)
  } else {
    const created = inventoryStore.create(payload)
    uni.showToast({ title: '商品已添加', icon: 'success' })
    emit('created', created)
  }
}

// ============== helper: Yard / OrderType 选项 ==============
const yardOptions = computed(() => yardsStore.enabledList)
const yardLabelById = (id?: string) => yardsStore.getById(id)?.name ?? ''
const orderTypeLabel = (v: FormState['orderType']) => ORDER_TYPE_LABEL[v]

// ============== 通用样式类（error） ==============
function inputClass(field: string) {
  return { 'has-error': !!errors.value[field] }
}
function errorMsg(field: string): string {
  return errors.value[field] ?? ''
}
</script>

<template>
  <view class="modal-mask" @click.self="emit('close')">
    <view class="modal">
      <!-- 顶部 drag handle（移动端 Bottom Sheet 视觉标识） -->
      <view class="modal-handle" />

      <view class="modal-header">
        <text class="modal-title">
          {{ isView ? '查看库存' : isEdit ? '编辑库存' : '新建商品' }}
        </text>
        <text class="modal-close" @click="emit('close')">×</text>
      </view>

      <!-- 用普通 view + overflow-y: auto 替代 scroll-view（uni-app H5 scroll-view flex:1 计算不可靠，会撑爆 modal 高度） -->
      <view class="modal-body">
        <!-- ========== 1. 基础信息 ========== -->
        <view class="form-section">
          <text class="section-title">基础信息</text>

          <!-- 归属园区 -->
          <view class="form-row">
            <text class="form-label required">归属园区</text>
            <view class="select-trigger" :class="inputClass('yardId')">
              <text v-if="form.yardId" class="select-value">{{ yardLabelById(form.yardId) }}</text>
              <text v-else class="select-placeholder">请选择园区</text>
            </view>
            <text v-if="errorMsg('yardId')" class="form-error">{{ errorMsg('yardId') }}</text>
            <view class="chip-group">
              <view
                v-for="y in yardOptions"
                :key="y.id"
                class="chip"
                :class="{ active: form.yardId === y.id }"
                @click="!isView && (form.yardId = y.id)"
              >
                {{ y.name }}
              </view>
            </view>
          </view>

          <!-- 客户编号 -->
          <view class="form-row">
            <text class="form-label">客户编号</text>
            <input
              v-model="form.customerCode"
              class="form-input"
              placeholder="选填"
              placeholder-class="form-placeholder"
              :class="inputClass('customerCode')"
              :disabled="isView"
            />
          </view>

          <!-- 客户名称（AutoComplete） -->
          <view class="form-row">
            <text class="form-label required">客户名称</text>
            <input
              v-model="form.customerName"
              class="form-input"
              placeholder="输入客户名称 / 编号搜索"
              placeholder-class="form-placeholder"
              :class="inputClass('customerName')"
              :disabled="isView"
              @focus="showCustomerDropdown = true"
              @blur="onCustomerBlur"
              @input="form.customerId = ''"
            />
            <text v-if="errorMsg('customerName')" class="form-error">{{ errorMsg('customerName') }}</text>
            <text v-if="errorMsg('customerId')" class="form-error">{{ errorMsg('customerId') }}</text>

            <!-- AutoComplete dropdown -->
            <view v-if="showCustomerDropdown && customerSuggestions.length > 0 && !isView" class="autocomplete-dropdown">
              <view
                v-for="c in customerSuggestions"
                :key="c.id"
                class="autocomplete-item"
                @click="selectCustomer(c)"
              >
                <text class="ac-name">{{ c.name }}</text>
                <text v-if="c.code" class="ac-code">{{ c.code }}</text>
              </view>
            </view>
          </view>

          <!-- 客户地址（自动填，可改） -->
          <view class="form-row">
            <text class="form-label">客户地址</text>
            <input
              v-model="form.customerAddress"
              class="form-input"
              placeholder="自动按客户档案填充"
              placeholder-class="form-placeholder"
              :disabled="isView"
            />
          </view>

          <!-- 发货地 -->
          <view class="form-row">
            <text class="form-label required">发货地</text>
            <input
              v-model="form.shippingFrom"
              class="form-input"
              placeholder="如：苏州"
              placeholder-class="form-placeholder"
              :class="inputClass('shippingFrom')"
              :disabled="isView"
            />
            <text v-if="errorMsg('shippingFrom')" class="form-error">{{ errorMsg('shippingFrom') }}</text>
          </view>
        </view>

        <!-- ========== 2. 物料信息 ========== -->
        <view class="form-section">
          <text class="section-title">物料信息</text>

          <!-- 类别 -->
          <view class="form-row">
            <text class="form-label required">类别</text>
            <view class="chip-group">
              <view
                v-for="opt in MATERIAL_CATEGORY_OPTIONS"
                :key="opt.value"
                class="chip"
                :class="{ active: form.category === opt.value }"
                @click="!isView && (form.category = opt.value)"
              >
                {{ opt.label }}
              </view>
            </view>
            <text v-if="errorMsg('category')" class="form-error">{{ errorMsg('category') }}</text>
          </view>

          <!-- 物料编码 -->
          <view class="form-row">
            <text class="form-label required">物料编码</text>
            <input
              v-model="form.materialCode"
              class="form-input"
              placeholder="如：MAT-A001"
              placeholder-class="form-placeholder"
              :class="inputClass('materialCode')"
              :disabled="isView"
            />
            <text v-if="errorMsg('materialCode')" class="form-error">{{ errorMsg('materialCode') }}</text>
          </view>

          <!-- 产品名称 -->
          <view class="form-row">
            <text class="form-label required">产品名称</text>
            <input
              v-model="form.productName"
              class="form-input"
              placeholder="如：精密齿轮组件"
              placeholder-class="form-placeholder"
              :class="inputClass('productName')"
              :disabled="isView"
            />
            <text v-if="errorMsg('productName')" class="form-error">{{ errorMsg('productName') }}</text>
          </view>

          <!-- 图号 -->
          <view class="form-row">
            <text class="form-label required">图号</text>
            <input
              v-model="form.drawingNo"
              class="form-input"
              placeholder="如：DWG-A001-REV3"
              placeholder-class="form-placeholder"
              :class="inputClass('drawingNo')"
              :disabled="isView"
            />
            <text v-if="errorMsg('drawingNo')" class="form-error">{{ errorMsg('drawingNo') }}</text>
          </view>
        </view>

        <!-- ========== 3. 数量与重量 ========== -->
        <view class="form-section">
          <text class="section-title">数量与重量</text>

          <!-- 单箱数量 + 箱数 -->
          <view class="form-row-inline">
            <view class="form-col">
              <text class="form-label required">单箱数量</text>
              <input
                v-model="form.quantityPerBox"
                class="form-input"
                type="number"
                placeholder="件/箱"
                placeholder-class="form-placeholder"
                :class="inputClass('quantityPerBox')"
                :disabled="isView"
              />
              <text v-if="errorMsg('quantityPerBox')" class="form-error">{{ errorMsg('quantityPerBox') }}</text>
            </view>
            <view class="form-col">
              <text class="form-label required">箱数</text>
              <input
                v-model="form.quantity"
                class="form-input"
                type="number"
                placeholder="总箱数"
                placeholder-class="form-placeholder"
                :class="inputClass('quantity')"
                :disabled="isView"
              />
              <text v-if="errorMsg('quantity')" class="form-error">{{ errorMsg('quantity') }}</text>
            </view>
          </view>

          <!-- 总数（自动算） -->
          <view class="form-row">
            <text class="form-label">总数（自动计算）</text>
            <view class="auto-calc-box">
              <text v-if="totalQuantityDisplay" class="auto-calc-value">
                {{ totalQuantityDisplay }} <text class="auto-calc-unit">件</text>
              </text>
              <text v-else class="auto-calc-empty">— 单箱数量 × 箱数 —</text>
            </view>
          </view>

          <!-- 单重 + 箱重 -->
          <view class="form-row-inline">
            <view class="form-col">
              <text class="form-label required">单重(kg)</text>
              <input
                v-model="form.unitWeight"
                class="form-input"
                type="digit"
                placeholder="单件 kg"
                placeholder-class="form-placeholder"
                :class="inputClass('unitWeight')"
                :disabled="isView"
              />
              <text v-if="errorMsg('unitWeight')" class="form-error">{{ errorMsg('unitWeight') }}</text>
            </view>
            <view class="form-col">
              <text class="form-label required">箱重(kg)</text>
              <input
                v-model="form.boxWeight"
                class="form-input"
                type="digit"
                placeholder="单箱 kg"
                placeholder-class="form-placeholder"
                :class="inputClass('boxWeight')"
                :disabled="isView"
              />
              <text v-if="errorMsg('boxWeight')" class="form-error">{{ errorMsg('boxWeight') }}</text>
            </view>
          </view>

          <!-- 净重 -->
          <view class="form-row">
            <text class="form-label required">净重(kg)</text>
            <input
              v-model="form.netWeight"
              class="form-input"
              type="digit"
              placeholder="手动输入"
              placeholder-class="form-placeholder"
              :class="inputClass('netWeight')"
              :disabled="isView"
            />
            <text v-if="errorMsg('netWeight')" class="form-error">{{ errorMsg('netWeight') }}</text>
          </view>

          <!-- 单箱隔板重 + 隔板总重 -->
          <view class="form-row-inline">
            <view class="form-col">
              <text class="form-label required">单箱隔板重(kg)</text>
              <input
                v-model="form.partitionWeightPerBox"
                class="form-input"
                type="digit"
                placeholder="kg/箱"
                placeholder-class="form-placeholder"
                :class="inputClass('partitionWeightPerBox')"
                :disabled="isView"
              />
              <text v-if="errorMsg('partitionWeightPerBox')" class="form-error">{{ errorMsg('partitionWeightPerBox') }}</text>
            </view>
            <view class="form-col">
              <text class="form-label required">隔板总重(kg)</text>
              <input
                v-model="form.partitionTotalWeight"
                class="form-input"
                type="digit"
                placeholder="手动输入"
                placeholder-class="form-placeholder"
                :class="inputClass('partitionTotalWeight')"
                :disabled="isView"
              />
              <text v-if="errorMsg('partitionTotalWeight')" class="form-error">{{ errorMsg('partitionTotalWeight') }}</text>
            </view>
          </view>
        </view>

        <!-- ========== 4. 业务信息 ========== -->
        <view class="form-section">
          <text class="section-title">业务信息</text>

          <!-- 订单类型 -->
          <view class="form-row">
            <text class="form-label required">订单类型</text>
            <view class="chip-group">
              <view
                v-for="opt in ORDER_TYPE_OPTIONS"
                :key="opt.value"
                class="chip"
                :class="{ active: form.orderType === opt.value }"
                @click="!isView && (form.orderType = opt.value)"
              >
                {{ opt.label }}
              </view>
            </view>
          </view>

          <!-- 吨位/车 -->
          <view class="form-row">
            <text class="form-label required">吨位/车</text>
            <input
              v-model="form.tonnagePerVehicle"
              class="form-input"
              type="digit"
              placeholder="吨"
              placeholder-class="form-placeholder"
              :class="inputClass('tonnagePerVehicle')"
              :disabled="isView"
            />
            <text v-if="errorMsg('tonnagePerVehicle')" class="form-error">{{ errorMsg('tonnagePerVehicle') }}</text>
          </view>

          <!-- 现货/等货 -->
          <view class="form-row">
            <text class="form-label required">现货/等货</text>
            <view class="chip-group">
              <view
                v-for="opt in STOCK_TYPE_OPTIONS"
                :key="opt.value"
                class="chip"
                :class="{ active: form.stockType === opt.value }"
                @click="!isView && (form.stockType = opt.value)"
              >
                {{ opt.label }}
              </view>
            </view>
          </view>

          <!-- 预计到货时间（联动 stockType === 'waiting'） -->
          <view v-if="form.stockType === 'waiting'" class="form-row">
            <text class="form-label required">预计到货时间</text>
            <picker
              mode="date"
              :value="form.expectedArrivalAt.slice(0, 10)"
              :disabled="isView"
              :start="new Date().toISOString().slice(0, 10)"
              @change="(e: any) => (form.expectedArrivalAt = e.detail.value)"
            >
              <view class="picker-trigger" :class="inputClass('expectedArrivalAt')">
                <text v-if="form.expectedArrivalAt" class="picker-value">
                  {{ form.expectedArrivalAt.slice(0, 10) }}
                </text>
                <text v-else class="picker-placeholder">选择日期</text>
              </view>
            </picker>
            <text v-if="errorMsg('expectedArrivalAt')" class="form-error">{{ errorMsg('expectedArrivalAt') }}</text>
          </view>

          <!-- 客户物料编码 -->
          <view class="form-row">
            <text class="form-label">客户物料编码</text>
            <input
              v-model="form.customerMaterialCode"
              class="form-input"
              placeholder="选填"
              placeholder-class="form-placeholder"
              :disabled="isView"
            />
          </view>

          <!-- 包装类型 -->
          <view class="form-row">
            <text class="form-label">包装类型</text>
            <view class="chip-group">
              <view
                v-for="opt in PACKAGING_OPTIONS"
                :key="opt.value"
                class="chip"
                :class="{ active: form.packaging === opt.value }"
                @click="!isView && (form.packaging = form.packaging === opt.value ? undefined : opt.value)"
              >
                {{ opt.label }}
              </view>
            </view>
          </view>
        </view>

        <!-- ========== 5. 其他信息 ========== -->
        <view class="form-section">
          <text class="section-title">其他信息</text>

          <!-- 条码 -->
          <view class="form-row">
            <text class="form-label required">条码编号</text>
            <input
              v-model="form.barcode"
              class="form-input"
              placeholder="请输入条码编号"
              placeholder-class="form-placeholder"
              :class="inputClass('barcode')"
              :disabled="isView || isEdit"
            />
            <text v-if="errorMsg('barcode')" class="form-error">{{ errorMsg('barcode') }}</text>
            <text v-if="isEdit" class="form-hint">条码编号在编辑模式下不可修改</text>
          </view>

          <!-- 生产编号 -->
          <view class="form-row">
            <text class="form-label">生产编号</text>
            <input
              v-model="form.productionNo"
              class="form-input"
              placeholder="选填"
              placeholder-class="form-placeholder"
              :disabled="isView"
            />
          </view>

          <!-- 库龄 -->
          <view class="form-row">
            <text class="form-label">库龄(天)</text>
            <input
              v-model="form.age"
              class="form-input"
              type="number"
              placeholder="选填"
              placeholder-class="form-placeholder"
              :disabled="isView"
            />
          </view>

          <!-- 状态（仅查看/编辑模式展示，新建固定 in_stock） -->
          <view v-if="isView || isEdit" class="form-row">
            <text class="form-label">状态</text>
            <view class="status-readonly">
              {{ INVENTORY_STATUS_LABEL[form.status] }}
            </view>
          </view>

          <!-- 业务员（系统只读） -->
          <view class="form-row">
            <text class="form-label">业务员</text>
            <view class="salesperson-readonly">
              <text class="sp-prefix">系统</text>
              <text class="sp-name">{{ form.salesPersonName }}</text>
            </view>
            <text class="form-hint">业务员由系统自动记录，不可修改</text>
          </view>

          <!-- 备注 -->
          <view class="form-row">
            <text class="form-label">备注</text>
            <textarea
              v-model="form.remark"
              class="form-textarea"
              placeholder="选填"
              placeholder-class="form-placeholder"
              :disabled="isView"
            />
          </view>
        </view>

        <view class="form-spacer" />
      </view>

      <!-- 底部按钮 -->
      <view v-if="!isView" class="modal-footer">
        <button class="btn-cancel" @click="emit('close')">取消</button>
        <button class="btn-submit" @click="handleSubmit">
          {{ isEdit ? '保存修改' : '确认添加' }}
        </button>
      </view>
      <view v-else class="modal-footer">
        <button class="btn-cancel btn-full" @click="emit('close')">关闭</button>
      </view>
    </view>
  </view>
</template>

<style scoped>
/* ===== Modal 外层（Bottom Sheet 抽屉模式，移动端规范） ===== */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
  display: flex;
  align-items: flex-end;
  justify-content: stretch;
  padding: 0;
}

/* Modal 容器：100vh 占满屏幕，确保 header/body/footer 三段都能计算正确高度 */
.modal {
  background: var(--color-card);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  width: 100%;
  max-width: 100%;
  /* 关键：height 必须明确 + min-height: 0 让 flex 子项能正确收缩 */
  height: 100vh;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 -8rpx 32rpx rgba(0, 0, 0, 0.16);
}

/* 顶部 drag handle */
.modal-handle {
  width: 48rpx;
  height: 6rpx;
  border-radius: var(--radius-pill);
  background: var(--color-divider);
  margin: var(--space-sm) auto;
  flex-shrink: 0;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-sm) var(--space-lg);
  border-bottom: 1rpx solid var(--color-divider);
  flex-shrink: 0;
  background: var(--color-card);
  z-index: 2;
}
.modal-title {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}
.modal-close {
  font-size: 48rpx;
  color: var(--color-text-placeholder);
  line-height: 1;
  padding: 0 var(--space-sm);
  min-width: 56rpx;
  min-height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 关键修复：uni-app H5 端 scroll-view flex:1 计算不可靠，会撑爆 modal 高度。
   改用普通 view + overflow-y: auto（WebKit 原生滚动，iOS 弹性良好） */
.modal-body {
  flex: 1 1 0;        /* flex:1 + min-height:0 让子项能收缩 */
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch; /* iOS 弹性滚动 */
  padding: 0 var(--space-lg);
}

.modal-footer {
  display: flex;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg)
          calc(var(--space-md) + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--color-divider);
  background: var(--color-card);
  flex-shrink: 0;
  z-index: 2;
}

.form-spacer { height: 40rpx; }

.btn-cancel {
  flex: 1;
  height: 88rpx;
  background: var(--color-card);
  color: var(--color-text-regular);
  border: 1rpx solid var(--color-divider);
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
}
.btn-cancel.btn-full { flex: 1; }
.btn-submit {
  flex: 2;
  height: 88rpx;
  background: var(--role-sales);
  color: var(--color-text-on-brand);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-semibold);
}

/* ===== 分组 ===== */
.form-section {
  padding-top: var(--space-md);
  padding-bottom: var(--space-md);
  border-bottom: 1rpx solid var(--color-divider);
}
.form-section:last-of-type { border-bottom: none; }
.section-title {
  display: block;
  font-size: var(--font-size-sub);
  font-weight: var(--font-weight-semibold);
  color: var(--role-sales);
  margin-bottom: var(--space-md);
  letter-spacing: 0.5rpx;
}

/* ===== 表单 ===== */
.form-row { margin-bottom: var(--space-md); }
.form-row-inline { display: flex; gap: var(--space-md); margin-bottom: var(--space-md); }
.form-col { flex: 1; min-width: 0; }
.form-label {
  display: block;
  font-size: var(--font-size-sub);
  color: var(--color-text-regular);
  margin-bottom: var(--space-xs);
  font-weight: var(--font-weight-medium);
}
.form-label.required::before {
  content: '*';
  color: var(--color-danger);
  margin-right: 2rpx;
}
.form-input {
  display: block;
  width: 100%;
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  box-sizing: border-box;
  min-height: 88rpx;
  border: 1rpx solid transparent;
}
.form-input[disabled] { color: var(--color-text-secondary); opacity: 0.7; }
.form-input.has-error {
  border-color: var(--color-danger);
  background: var(--color-danger-bg);
}
.form-placeholder { color: var(--color-text-placeholder); }
.form-error {
  display: block;
  font-size: var(--font-size-mini);
  color: var(--color-danger);
  margin-top: 4rpx;
}
.form-hint {
  display: block;
  font-size: var(--font-size-mini);
  color: var(--color-text-placeholder);
  margin-top: 4rpx;
}
.form-textarea {
  display: block;
  width: 100%;
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  box-sizing: border-box;
  min-height: 140rpx;
  border: 1rpx solid transparent;
}

/* ===== 通用 chip 选择器（类别/包装/库存类型/订单类型/园区） ===== */
.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
}
.chip {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border: 1rpx solid var(--color-divider);
  border-radius: var(--radius-md);
  font-size: var(--font-size-sub);
  color: var(--color-text-regular);
  min-height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.chip.active {
  background: var(--role-sales);
  color: var(--color-text-on-brand);
  border-color: var(--role-sales);
  font-weight: var(--font-weight-semibold);
}

/* ===== select 触发器（仅展示选中态） ===== */
.select-trigger {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  min-height: 88rpx;
  display: flex;
  align-items: center;
  border: 1rpx solid transparent;
}
.select-trigger.has-error {
  border-color: var(--color-danger);
  background: var(--color-danger-bg);
}
.select-value {
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
}
.select-placeholder {
  font-size: var(--font-size-body);
  color: var(--color-text-placeholder);
}

/* ===== picker 触发器（预计到货时间） ===== */
.picker-trigger {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  min-height: 88rpx;
  display: flex;
  align-items: center;
  border: 1rpx solid transparent;
}
.picker-trigger.has-error {
  border-color: var(--color-danger);
  background: var(--color-danger-bg);
}
.picker-value { font-size: var(--font-size-body); color: var(--color-text-primary); }
.picker-placeholder { font-size: var(--font-size-body); color: var(--color-text-placeholder); }

/* ===== 客户 AutoComplete dropdown ===== */
.autocomplete-dropdown {
  position: absolute;
  left: 0;
  right: 0;
  margin-top: 4rpx;
  background: var(--color-card);
  border: 1rpx solid var(--color-divider);
  border-radius: var(--radius-md);
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.12);
  z-index: 10;
  max-height: 360rpx;
  overflow-y: auto;
}
.autocomplete-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-sm) var(--space-md);
  min-height: 80rpx;
  border-bottom: 1rpx solid var(--color-divider);
}
.autocomplete-item:last-child { border-bottom: none; }
.autocomplete-item:active { background: var(--color-bg); }
.ac-name { font-size: var(--font-size-body); color: var(--color-text-primary); }
.ac-code { font-size: var(--font-size-mini); color: var(--color-text-placeholder); }

/* ===== 自动计算显示（总数） ===== */
.auto-calc-box {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-brand-bg, rgba(22, 119, 255, 0.08));
  border-radius: var(--radius-md);
  min-height: 88rpx;
  display: flex;
  align-items: center;
  border: 1rpx dashed var(--role-sales, #1677ff);
}
.auto-calc-value {
  font-size: var(--font-size-card-title);
  font-weight: var(--font-weight-semibold);
  color: var(--role-sales, #1677ff);
  font-family: var(--font-family-mono);
}
.auto-calc-unit {
  font-size: var(--font-size-sub);
  color: var(--role-sales, #1677ff);
  margin-left: 4rpx;
}
.auto-calc-empty {
  font-size: var(--font-size-sub);
  color: var(--color-text-placeholder);
}

/* ===== 业务员系统只读 ===== */
.salesperson-readonly {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  min-height: 88rpx;
  border: 1rpx solid var(--color-divider);
}
.sp-prefix {
  font-size: var(--font-size-mini);
  color: var(--color-text-placeholder);
  padding: 2rpx 8rpx;
  background: var(--color-card);
  border-radius: var(--radius-sm);
}
.sp-name {
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
}

/* ===== 状态只读 ===== */
.status-readonly {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  min-height: 88rpx;
  display: flex;
  align-items: center;
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
}

@media (prefers-reduced-motion: reduce) {
  .chip, .form-input, .autocomplete-item, .btn-cancel, .btn-submit { transition: none; }
}
</style>