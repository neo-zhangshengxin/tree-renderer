import * as Comlink from 'comlink'
import type { TreeNodeRaw } from '../types/tree'
import { buildFlatTree } from '../utils/treeData'

export class TreeWorkerAPI {
  /**
   * 在 Worker 线程中拉取 JSON、解析并转换为扁平化树。
   * 全程不阻塞主线程。
   *
   * 注意：把结果 JSON.stringify 成字符串返回，绕过 Comlink 对超大嵌套对象
   * 结构化克隆时可能出现的 "Unserializable return value" 问题。
   */
  async loadTree(url: string): Promise<string> {
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const root: TreeNodeRaw = await response.json()
    const result = buildFlatTree(root)
    return JSON.stringify(result)
  }
}

Comlink.expose(new TreeWorkerAPI())
