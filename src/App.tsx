import { useState } from 'react'
import type { Key } from 'react'
import { Layout, Card, Tree, Button, Space, Typography, theme } from 'antd'
import type { TreeDataNode } from 'antd'

const { Header, Content } = Layout
const { Title, Text } = Typography
const { useToken } = theme

const treeData: TreeDataNode[] = [
  {
    title: 'Root',
    key: '0',
    children: [
      {
        title: 'Parent 1',
        key: '0-0',
        children: [
          { title: 'Leaf 1', key: '0-0-0' },
          { title: 'Leaf 2', key: '0-0-1' },
        ],
      },
      {
        title: 'Parent 2',
        key: '0-1',
        children: [
          { title: 'Leaf 3', key: '0-1-0' },
          {
            title: 'Parent 2-1',
            key: '0-1-1',
            children: [
              { title: 'Leaf 4', key: '0-1-1-0' },
              { title: 'Leaf 5', key: '0-1-1-1' },
            ],
          },
        ],
      },
    ],
  },
]

function collectKeys(nodes: TreeDataNode[]): Key[] {
  const keys: Key[] = []
  nodes.forEach((node) => {
    if (node.children) {
      keys.push(node.key)
      keys.push(...collectKeys(node.children))
    }
  })
  return keys
}

function App() {
  const { token } = useToken()
  const [expandedKeys, setExpandedKeys] = useState<Key[]>(['0', '0-1'])
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([])

  const expandAll = () => setExpandedKeys(collectKeys(treeData))
  const collapseAll = () => setExpandedKeys([])

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ background: token.colorBgContainer }}>
        <Title level={3} style={{ margin: '12px 0' }}>
          Tree Renderer
        </Title>
      </Header>
      <Content style={{ padding: 24 }}>
        <Card
          title="节点树"
          extra={
            <Space>
              <Button type="primary" onClick={expandAll}>
                展开全部
              </Button>
              <Button onClick={collapseAll}>折叠全部</Button>
            </Space>
          }
        >
          <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
            已选择: {selectedKeys.length > 0 ? selectedKeys.join(', ') : '无'}
          </Text>
          <Tree
            showLine
            showIcon={false}
            expandedKeys={expandedKeys}
            selectedKeys={selectedKeys}
            onExpand={setExpandedKeys}
            onSelect={setSelectedKeys}
            treeData={treeData}
          />
        </Card>
      </Content>
    </Layout>
  )
}

export default App
