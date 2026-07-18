import { Layout, Typography } from 'antd'
import { StackTree } from './components/StackTree'

const { Header, Content } = Layout
const { Title } = Typography

function App() {
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('thread_id')
  const targetThreadId = raw && Number.isFinite(Number(raw)) ? Number(raw) : undefined

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ background: '#fff', borderBottom: '1px solid #f0f0f0' }}>
        <Title level={3} style={{ margin: 0, lineHeight: '64px' }}>
          调用栈树渲染器
        </Title>
      </Header>
      <Content style={{ padding: 24 }}>
        <StackTree targetThreadId={targetThreadId} />
      </Content>
    </Layout>
  )
}

export default App
