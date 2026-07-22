/**
 * 客户 mock 数据（P2-1：库存对齐 Web 端）
 *
 * 真实阶段：GET /api/customers
 * 当前 M0：硬编码 8 个客户（active 6 + inactive 2），覆盖 Web 端 hx-order-system/mock/customer.ts
 *
 * Why：
 *  - InventoryFormModal "客户名称" AutoComplete 需要数据源
 *  - 选中客户时自动填 customerId/customerAddress/shippingFrom
 */

import type { Customer } from '@/types/shared/inventory'

export const MOCK_CUSTOMERS: Customer[] = [
  {
    id: 'CUS-2026-001',
    code: 'CUS-2026-001',
    name: '华东机械制造有限公司',
    address: '江苏省苏州市工业园区星湖街 128 号',
    contact: '张志强',
    phone: '13912345678',
    status: 'active',
    createdAt: '2026-01-15 09:00:00',
    creatorId: 'mock-user-001',
    creatorName: '李欣',
  },
  {
    id: 'CUS-2026-002',
    code: 'CUS-2026-002',
    name: '深圳精密科技',
    address: '广东省深圳市南山区科技园南区高新南一道',
    contact: '李敏',
    phone: '13923456789',
    status: 'active',
    createdAt: '2026-01-15 10:00:00',
    creatorId: 'mock-user-001',
    creatorName: '李欣',
  },
  {
    id: 'CUS-2026-003',
    code: 'CUS-2026-003',
    name: '青岛海尔智造',
    address: '山东省青岛市崂山区海尔路 1 号',
    contact: '王伟',
    phone: '13934567890',
    status: 'active',
    createdAt: '2026-01-15 11:00:00',
    creatorId: 'mock-user-001',
    creatorName: '李欣',
  },
  {
    id: 'CUS-2026-004',
    code: 'CUS-2026-004',
    name: '东莞五金制品厂',
    address: '广东省东莞市长安镇振安路 88 号',
    contact: '陈晓东',
    phone: '13945678901',
    status: 'active',
    createdAt: '2026-01-16 09:00:00',
    creatorId: 'mock-user-001',
    creatorName: '李欣',
  },
  {
    id: 'CUS-2026-005',
    code: 'CUS-2026-005',
    name: '天津北方重工',
    address: '天津市东丽区军粮城工业园',
    contact: '刘建国',
    phone: '13956789012',
    status: 'active',
    createdAt: '2026-01-16 10:00:00',
    creatorId: 'mock-user-001',
    creatorName: '李欣',
  },
  {
    id: 'CUS-2026-006',
    code: 'CUS-2026-006',
    name: '杭州智能装备',
    address: '浙江省杭州市余杭区文一西路 1818 号',
    contact: '周婷',
    phone: '13967890123',
    status: 'active',
    createdAt: '2026-01-16 11:00:00',
    creatorId: 'mock-user-001',
    creatorName: '李欣',
  },
  // inactive 客户（保留历史演示）
  {
    id: 'CUS-2026-007',
    name: '老客户测试 A',
    address: '北京市朝阳区某路 1 号',
    contact: '测试人',
    status: 'inactive',
    remark: '已停用，保留历史',
    createdAt: '2026-01-10 09:00:00',
  },
  {
    id: 'CUS-2026-008',
    name: '历史客户 B',
    address: '上海市浦东新区某路 2 号',
    status: 'inactive',
    createdAt: '2026-01-10 10:00:00',
    creatorName: '李欣',
  },
]