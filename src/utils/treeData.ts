import type { TreeNodeRaw, FlatTreeNode, TreeStats } from '../types/tree'

export interface FlatTreeResult extends TreeStats {
  rootId: string
  nodesById: Record<string, FlatTreeNode>
  threadIdToNodeId: Record<string, string>
}

/**
 * 把嵌套树转换为扁平 Map + parentId/childrenIds，并补充 id、统计信息。
 * 避免组件层一次性为所有节点构建树模型。
 */
export function buildFlatTree(root: TreeNodeRaw): FlatTreeResult {
  let idCounter = 0
  let maxDuration = 0
  let totalNodes = 0
  const nodesById: Record<string, FlatTreeNode> = {}
  const threadIdToNodeId: Record<string, string> = {}

  const stack: { node: TreeNodeRaw; parentId: string | null }[] = [
    { node: root, parentId: null },
  ]

  while (stack.length > 0) {
    const { node, parentId } = stack.pop()!
    const id = `node-${idCounter++}`
    if (node.duration > maxDuration) {
      maxDuration = node.duration
    }
    totalNodes += 1

    const flatNode: FlatTreeNode = {
      id,
      name: node.name,
      file: node.file,
      line: node.line,
      duration: node.duration,
      thread_id: node.thread_id,
      parentId,
      childrenIds: [],
    }
    nodesById[id] = flatNode

    if (parentId) {
      nodesById[parentId].childrenIds.push(id)
    }

    if (!(node.thread_id in threadIdToNodeId)) {
      threadIdToNodeId[node.thread_id] = id
    }

    // 逆序入栈，保证 childrenIds 按原始顺序生成
    for (let i = node.children.length - 1; i >= 0; i--) {
      stack.push({ node: node.children[i], parentId: id })
    }
  }

  return {
    rootId: 'node-0',
    nodesById,
    maxDuration,
    totalNodes,
    threadIdToNodeId,
  }
}

/**
 * 根据目标节点 id 回溯到根节点，返回目标节点的所有严格祖先 id 数组。
 */
export function findAncestorIds(
  nodesById: Record<string, FlatTreeNode>,
  targetId: string,
): string[] {
  const ancestors: string[] = []
  let id: string | null = nodesById[targetId]?.parentId ?? null
  while (id) {
    ancestors.push(id)
    id = nodesById[id]?.parentId ?? null
  }
  return ancestors.reverse()
}

/**
 * 根据目标节点 id 回溯到根节点，返回从根到目标节点的完整路径 id 数组。
 */
export function findNodePath(
  nodesById: Record<string, FlatTreeNode>,
  targetId: string,
): string[] {
  const path: string[] = []
  let id: string | null = targetId
  while (id) {
    path.push(id)
    id = nodesById[id]?.parentId ?? null
  }
  return path.reverse()
}

/**
 * 线程 id 颜色映射（取模循环）
 */
export const THREAD_COLORS = [
  'red',
  'orange',
  'gold',
  'green',
  'cyan',
  'blue',
  'geekblue',
  'purple',
  'magenta',
  'lime',
] as const

export function getThreadColor(threadId: number): string {
  return THREAD_COLORS[(threadId - 1) % THREAD_COLORS.length]
}

/**
 * 格式化 duration：us / ms / s
 */
export function formatDuration(duration: number): string {
  if (duration < 1000) return `${duration} μs`
  if (duration < 1_000_000) return `${(duration / 1000).toFixed(2)} ms`
  return `${(duration / 1_000_000).toFixed(2)} s`
}
