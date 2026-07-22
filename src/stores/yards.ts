/**
 * 园区 Pinia store（P2-1：库存对齐 Web 端）
 *
 * 用途：InventoryFormModal "归属园区" Select 数据源；
 *       inventory store loadList 时按 yardId → yardName 注入。
 *
 * 非持久化：mock 数据，启动时一次性 loadList；无写操作。
 */

import { defineStore } from 'pinia'
import type { Yard } from '@/types/shared/inventory'
import { MOCK_YARDS } from '@/mock/yards'

interface YardsState {
  list: Yard[]
  loaded: boolean
}

export const useYardsStore = defineStore('yards', {
  state: (): YardsState => ({
    list: [],
    loaded: false,
  }),

  getters: {
    /** 仅启用的园区（用于 Select） */
    enabledList: (s): Yard[] => s.list.filter((y) => y.status === 'enabled'),
    /** 按 id 查园区 */
    getById: (s) => (id: string | undefined): Yard | undefined =>
      id ? s.list.find((y) => y.id === id) : undefined,
    /** 按 name 查园区 */
    getByName: (s) => (name: string | undefined): Yard | undefined =>
      name ? s.list.find((y) => y.name === name) : undefined,
  },

  actions: {
    loadList() {
      if (this.loaded) return
      this.list = [...MOCK_YARDS]
      this.loaded = true
    },
  },
})