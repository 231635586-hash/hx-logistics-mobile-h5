/**
 * 园区 mock 数据（P2-1：库存对齐 Web 端）
 *
 * 真实阶段：GET /api/yards
 * 当前 M0：硬编码 2 个园区（秦壁 / 甘亭）
 *
 * Why：
 *  - InventoryFormModal "归属园区" Select 需要数据源
 *  - inventory store loadList 时按 yardId 注入 yardName
 */

import type { Yard } from '@/types/shared/inventory'

export const MOCK_YARDS: Yard[] = [
  {
    id: 'mock-yard-001',
    name: '秦壁',
    code: 'QB',
    address: '山西省临汾市尧都区秦壁工业园',
    status: 'enabled',
    remark: '主厂区',
    createdAt: '2026-01-01 09:00:00',
  },
  {
    id: 'mock-yard-002',
    name: '甘亭',
    code: 'GT',
    address: '山西省临汾市洪洞县甘亭镇工业园区',
    status: 'enabled',
    remark: '分厂区',
    createdAt: '2026-01-01 09:00:00',
  },
]