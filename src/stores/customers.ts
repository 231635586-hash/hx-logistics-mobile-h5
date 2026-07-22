/**
 * 客户 Pinia store（P2-1：库存对齐 Web 端）
 *
 * 用途：InventoryFormModal "客户名称" AutoComplete 数据源；
 *       选中客户时联动填 customerId/customerAddress。
 *
 * 非持久化：mock 数据，启动时一次性 loadList；无写操作。
 */

import { defineStore } from 'pinia'
import type { Customer } from '@/types/shared/inventory'
import { MOCK_CUSTOMERS } from '@/mock/customers'

interface CustomersState {
  list: Customer[]
  loaded: boolean
}

export const useCustomersStore = defineStore('customers', {
  state: (): CustomersState => ({
    list: [],
    loaded: false,
  }),

  getters: {
    /** 仅启用的客户（用于 AutoComplete / Select） */
    activeList: (s): Customer[] => s.list.filter((c) => c.status === 'active'),
    /** 按 id 查客户 */
    getById: (s) => (id: string | undefined): Customer | undefined =>
      id ? s.list.find((c) => c.id === id) : undefined,
    /** 按 name 查客户（AutoComplete 选中时调用） */
    getByName: (s) => (name: string): Customer | undefined =>
      s.list.find((c) => c.name === name),
  },

  actions: {
    loadList() {
      if (this.loaded) return
      this.list = [...MOCK_CUSTOMERS]
      this.loaded = true
    },
  },
})