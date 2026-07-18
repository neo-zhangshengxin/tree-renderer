import { useState } from 'react'
import { Button, InputNumber, Space } from 'antd'
import { formatDuration } from '../utils/treeData'

interface TreeToolbarProps {
  totalNodes: number
  maxDuration: number
  onCollapseAll: () => void
  onLocate: (threadId: number) => void
}

export function TreeToolbar({
  totalNodes,
  maxDuration,
  onCollapseAll,
  onLocate,
}: TreeToolbarProps) {
  const [threadId, setThreadId] = useState<number | null>(null)

  const handleLocate = () => {
    if (threadId != null) {
      onLocate(threadId)
    }
  }

  return (
    <Space size="middle" align="center">
      <span>节点: {totalNodes.toLocaleString()}</span>
      <span>最大耗时: {formatDuration(maxDuration)}</span>

      <InputNumber
        size="small"
        placeholder="thread_id"
        min={1}
        value={threadId}
        onChange={(value) => setThreadId(value as number | null)}
        onPressEnter={handleLocate}
        style={{ width: 100 }}
      />
      <Button size="small" onClick={handleLocate}>
        定位
      </Button>

      <Button size="small" onClick={onCollapseAll}>
        折叠全部
      </Button>
    </Space>
  )
}
