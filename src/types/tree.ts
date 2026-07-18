/**
 * 后端返回的原始调用栈节点
 */
export interface TreeNodeRaw {
  name: string
  file: string
  line: number
  duration: number
  thread_id: number
  children: TreeNodeRaw[]
}

/**
 * 前端使用的扁平化节点，避免嵌套过深导致组件内部全量构建树模型。
 */
export interface FlatTreeNode {
  id: string
  name: string
  file: string
  line: number
  duration: number
  thread_id: number
  parentId: string | null
  childrenIds: string[]
}

/**
 * 树全局统计信息
 */
export interface TreeStats {
  maxDuration: number
  totalNodes: number
}

/**
 * Web Worker 处理后的完整结果
 */
export interface LoadTreeResult {
  rootId: string
  nodesById: Record<string, FlatTreeNode>
  maxDuration: number
  totalNodes: number
  threadIdToNodeId: Record<string, string>
}

/**
 * 虚拟化树渲染的可见项
 */
export interface VisibleItem {
  node: FlatTreeNode
  depth: number
  isExpanded: boolean
}

/**
 * react-window itemData：把频繁变化的选中/祖先信息注入行，
 * 避免 Context value 重建导致所有行重渲染。
 */
export interface TreeItemData {
  items: VisibleItem[]
  selectedId: string | null
  ancestorIds: Set<string>
}
