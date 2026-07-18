import { useMemo, useRef, useEffect } from 'react'
import { FixedSizeList } from 'react-window'
import { TreeContext } from '../contexts/TreeContext'
import { VirtualTreeRow } from './VirtualTreeRow'
import type { FlatTreeNode, TreeItemData } from '../types/tree'

export interface VirtualTreeProps {
  rootId: string
  nodesById: Record<string, FlatTreeNode>
  maxDuration: number
  totalNodes: number
  expandedIds: Set<string>
  selectedId: string | null
  ancestorIds: Set<string>
  locateId: string | null
  onToggle: (id: string) => void
  onSelect: (id: string) => void
}

const ROW_HEIGHT = 32
const LIST_HEIGHT = 600

function buildVisibleItems(
  rootId: string,
  nodesById: Record<string, FlatTreeNode>,
  expandedIds: Set<string>,
): TreeItemData['items'] {
  const items: TreeItemData['items'] = []
  const stack: { id: string; depth: number }[] = [{ id: rootId, depth: 0 }]

  while (stack.length > 0) {
    const { id, depth } = stack.pop()!
    const node = nodesById[id]
    if (!node) continue

    const isExpanded = expandedIds.has(id)
    items.push({ node, depth, isExpanded })

    if (isExpanded && node.childrenIds.length > 0) {
      for (let i = node.childrenIds.length - 1; i >= 0; i--) {
        stack.push({ id: node.childrenIds[i], depth: depth + 1 })
      }
    }
  }

  return items
}

export function VirtualTree({
  rootId,
  nodesById,
  maxDuration,
  totalNodes,
  expandedIds,
  selectedId,
  ancestorIds,
  locateId,
  onToggle,
  onSelect,
}: VirtualTreeProps) {
  const listRef = useRef<FixedSizeList<TreeItemData>>(null)

  const visibleItems = useMemo(
    () => buildVisibleItems(rootId, nodesById, expandedIds),
    [rootId, nodesById, expandedIds],
  )

  const itemData = useMemo(
    () => ({ items: visibleItems, selectedId, ancestorIds }),
    [visibleItems, selectedId, ancestorIds],
  )

  const prevLocateId = useRef<string | null>(null)
  useEffect(() => {
    if (!locateId || locateId === prevLocateId.current) return
    prevLocateId.current = locateId
    const index = itemData.items.findIndex((item) => item.node.id === locateId)
    if (index >= 0 && listRef.current) {
      listRef.current.scrollToItem(index, 'center')
    }
  }, [locateId, itemData])

  return (
    <TreeContext.Provider
      value={{ maxDuration, totalNodes, onToggle, onSelect }}
    >
      <FixedSizeList<TreeItemData>
        ref={listRef}
        height={LIST_HEIGHT}
        itemCount={visibleItems.length}
        itemSize={ROW_HEIGHT}
        itemData={itemData}
        width="100%"
        overscanCount={8}
      >
        {VirtualTreeRow}
      </FixedSizeList>
    </TreeContext.Provider>
  )
}
