import { useState, useCallback, useMemo } from 'react'
import { Card, Empty, Spin } from 'antd'
import { useStackTreeData } from '../hooks/useStackTreeData'
import { TreeToolbar } from './TreeToolbar'
import { VirtualTree } from './VirtualTree'
import { findAncestorIds, findNodePath } from '../utils/treeData'
import type { LoadTreeResult } from '../types/tree'

const DATA_URL = 'http://localhost:8080/stack-tree.json'

interface StackTreeProps {
  targetThreadId?: number
}

interface LoadedTreeViewProps {
  data: LoadTreeResult
  targetThreadId?: number
}

function LoadedTreeView({ data, targetThreadId }: LoadedTreeViewProps) {
  const initialTargetId = targetThreadId == null
    ? null
    : data.threadIdToNodeId[String(targetThreadId)] ?? null

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    if (!initialTargetId) return new Set()
    return new Set(findNodePath(data.nodesById, initialTargetId))
  })

  const [selectedId, setSelectedId] = useState<string | null>(initialTargetId)
  const [locateId, setLocateId] = useState<string | null>(initialTargetId)

  const ancestorIds = useMemo(() => {
    if (!selectedId) return new Set<string>()
    return new Set(findAncestorIds(data.nodesById, selectedId))
  }, [data.nodesById, selectedId])

  const handleToggle = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id)
  }, [])

  const handleCollapseAll = useCallback(() => {
    setExpandedIds(new Set())
    setSelectedId(null)
    setLocateId(null)
  }, [])

  const handleLocate = useCallback(
    (threadId: number) => {
      const targetId = data.threadIdToNodeId[String(threadId)]
      if (!targetId) return

      const path = findNodePath(data.nodesById, targetId)
      setExpandedIds((prev) => {
        const next = new Set(prev)
        path.forEach((id) => next.add(id))
        return next
      })
      setSelectedId(targetId)
      setLocateId(targetId)
    },
    [data],
  )

  return (
    <Card
      title="调用栈树"
      extra={
        <TreeToolbar
          totalNodes={data.totalNodes}
          maxDuration={data.maxDuration}
          onCollapseAll={handleCollapseAll}
          onLocate={handleLocate}
        />
      }
    >
      <VirtualTree
        rootId={data.rootId}
        nodesById={data.nodesById}
        maxDuration={data.maxDuration}
        totalNodes={data.totalNodes}
        expandedIds={expandedIds}
        selectedId={selectedId}
        ancestorIds={ancestorIds}
        locateId={locateId}
        onToggle={handleToggle}
        onSelect={handleSelect}
      />
    </Card>
  )
}

export function StackTree({ targetThreadId }: StackTreeProps) {
  const { loading, error, data } = useStackTreeData(DATA_URL)

  if (loading) {
    return (
      <Card>
        <Spin size="large" description="加载调用栈数据中...">
          <div style={{ height: 200 }} />
        </Spin>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <Empty description={error || '暂无数据'} />
      </Card>
    )
  }

  return (
    <LoadedTreeView
      key={targetThreadId}
      data={data}
      targetThreadId={targetThreadId}
    />
  )
}
