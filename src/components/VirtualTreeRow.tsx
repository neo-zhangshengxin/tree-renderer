import { useContext, memo } from 'react'
import { Tag, Tooltip } from 'antd'
import type { ListChildComponentProps } from 'react-window'
import { TreeContext } from '../contexts/TreeContext'
import { formatDuration, getThreadColor } from '../utils/treeData'
import type { TreeItemData } from '../types/tree'


const INDENT = 16


function areEqual(
  prevProps: ListChildComponentProps<TreeItemData>,
  nextProps: ListChildComponentProps<TreeItemData>,
): boolean {
  if (prevProps.index !== nextProps.index) return false
  if (prevProps.style !== nextProps.style) return false
  if (prevProps.data === nextProps.data) return true

  const prevItem = prevProps.data.items[prevProps.index]
  const nextItem = nextProps.data.items[nextProps.index]
  if (!prevItem || !nextItem) return false

  if (prevItem.node.id !== nextItem.node.id) return false
  if (prevItem.depth !== nextItem.depth) return false
  if (prevItem.isExpanded !== nextItem.isExpanded) return false

  const prevIsSelected = prevProps.data.selectedId === prevItem.node.id
  const nextIsSelected = nextProps.data.selectedId === nextItem.node.id
  if (prevIsSelected !== nextIsSelected) return false

  const prevIsAncestor = prevProps.data.ancestorIds.has(prevItem.node.id)
  const nextIsAncestor = nextProps.data.ancestorIds.has(nextItem.node.id)
  if (prevIsAncestor !== nextIsAncestor) return false

  return true
}


export const VirtualTreeRow = memo(function VirtualTreeRow({
  index,
  style,
  data,
}: ListChildComponentProps<TreeItemData>) {
  const { maxDuration, onToggle, onSelect } = useContext(TreeContext)
  const item = data.items[index]
  if (!item) return null

  const { node, depth, isExpanded } = item
  const hasChildren = node.childrenIds.length > 0
  const isSelected = data.selectedId === node.id
  const isAncestor = data.ancestorIds.has(node.id)
  const durationPercent = maxDuration > 0 ? (node.duration / maxDuration) * 100 : 0

  return (
    <div
      style={{ ...style, paddingLeft: depth * INDENT, width: 'max-content' }}
      className={`stack-tree-node ${isSelected ? 'selected' : ''} ${isAncestor ? 'is-ancestor' : ''}`}
      onClick={() => onSelect(node.id)}
    >
      <span className="node-toggle">
        {hasChildren ? (
          <span
            onClick={(e) => {
              e.stopPropagation()
              onToggle(node.id)
            }}
          >
            {isExpanded ? '▼' : '▶'}
          </span>
        ) : (
          <span className="toggle-spacer" />
        )}
      </span>

      <span className="node-name" title={node.name}>
        {node.name}
      </span>

      <Tooltip title={`${node.file}:${node.line}`}>
        <span className="node-file">
          {node.file}:{node.line}
        </span>
      </Tooltip>

      <div className="node-duration">
        <div className="duration-bar">
          <div
            className="duration-bar-fill"
            style={{ width: `${durationPercent}%` }}
          />
        </div>
        <span className="duration-text">{formatDuration(node.duration)}</span>
      </div>

      <Tag className="node-thread" color={getThreadColor(node.thread_id)}>
        T{node.thread_id}
      </Tag>
    </div>
  )
}, areEqual)
