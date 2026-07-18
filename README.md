# 调用栈树渲染器

渲染超大 JSON 调用栈树的方案示例。核心思路是**先扁平化、再虚拟化、再 Web Worker 化**，让几十万节点的树在浏览器中也能保持可交互、可滚动。

## 技术栈

- React 19 + TypeScript
- Vite
- Ant Design
- [react-window](https://github.com/bvaughn/react-window)（虚拟列表）
- [Comlink](https://github.com/GoogleChromeLabs/comlink)（Web Worker 通信封装）

## 核心思路

### 1. 扁平化树结构

后端返回的 JSON 通常是深度嵌套对象：

```json
{
  "name": "root",
  "file": "main.cpp",
  "line": 10,
  "duration": 120000,
  "thread_id": 1,
  "children": [
    {
      "name": "childA",
      "children": [...]
    }
  ]
}
```

直接在 React 组件中递归渲染这种结构，会有两个问题：

1. **渲染层嵌套太深**，React 组件树膨胀，diff 成本高。
2. **无法做虚拟化**，因为真实 DOM 必须全部存在。

所以第一步是在 Web Worker 里把嵌套树转成一个**扁平的 Map**：

```ts
interface FlatTreeNode {
  id: string
  name: string
  file: string
  line: number
  duration: number
  thread_id: number
  parentId: string | null
  childrenIds: string[]
}
```

转换后得到：

- `nodesById: Record<string, FlatTreeNode>` — 所有节点按 id 索引。
- `rootId: string` — 根节点 id。
- `threadIdToNodeId: Record<string, string>` — 线程 id 到首个节点的映射，用于快速定位。

这样组件层只需要按 id 查找，不再递归。

### 2. Web Worker 处理数据

如果 JSON 非常大，在主线程里 `fetch` + `JSON.parse` + 扁平化会阻塞 UI，导致页面假死。

解决方式是把这些工作放到 **Web Worker** 里：

- Worker 中 fetch 后端 JSON。
- Worker 中完成扁平化。
- 把结果 JSON.stringify 后传回主线程（避开 Comlink 对大对象结构化克隆的限制）。

主线程通过 `useActionState` 触发 Worker 加载，并用 pending 状态展示 loading。

```ts
const [state, loadTree, isPending] = useActionState(
  async (_prev, url) => {
    const worker = new TreeWorker()
    const api = Comlink.wrap<TreeWorkerAPI>(worker)
    const jsonString = await api.loadTree(url)
    return JSON.parse(jsonString)
  },
  initialState,
)
```

### 3. 虚拟化渲染

树展开后，可见节点数可能几十万。全部挂载到真实 DOM 会拖垮页面。

使用 `react-window` 的 `FixedSizeList`，只渲染视口内的行，配合 `overscanCount` 预渲染上下几行：

```tsx
<FixedSizeList
  height={600}
  itemCount={visibleItems.length}
  itemSize={32}
  itemData={itemData}
  overscanCount={8}
>
  {VirtualTreeRow}
</FixedSizeList>
```

### 4. 可见节点按需构建

不需要一开始就展开整棵树。根据 `expandedIds` 集合，用一次 DFS 栈遍历构建当前可见节点数组：

```ts
function buildVisibleItems(
  rootId: string,
  nodesById: Record<string, FlatTreeNode>,
  expandedIds: Set<string>,
): VisibleItem[] {
  const items: VisibleItem[] = []
  const stack = [{ id: rootId, depth: 0 }]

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
```

这样展开/折叠只影响可见节点数组，不需要重新遍历整棵树。

## 关键交互

### 展开 / 折叠

点击 `▶` / `▼` 切换 `expandedIds` 集合，重新构建 `visibleItems`。

### 选中节点

点击行时更新 `selectedId`，当前行高亮为浅蓝色背景。

### 点击节点不跳动

普通点击节点只应改变高亮，不应滚动列表。如果直接把 `selectedId` 作为 `scrollToItem` 的触发条件，每次点击都会滚动，导致横向滚动条位置变化、节点视觉跳动。

解决方案是把**选中**和**定位**两种意图分开：

- `selectedId`：只控制选中高亮，不触发滚动。
- `locateId`：只在需要主动定位时设置（如工具栏输入 thread_id、URL 初始加载），触发 `scrollToItem(index, 'center')`。
- 用 `prevLocateId` ref 记录上一次定位目标，避免重复滚动。

```tsx
const prevLocateId = useRef<string | null>(null)
useEffect(() => {
  if (!locateId || locateId === prevLocateId.current) return
  prevLocateId.current = locateId
  const index = itemData.items.findIndex((item) => item.node.id === locateId)
  if (index >= 0 && listRef.current) {
    listRef.current.scrollToItem(index, 'center')
  }
}, [locateId, itemData])
```

### 祖先节点高亮

根据 `selectedId` 回溯父链，得到严格祖先集合 `ancestorIds`：

```ts
const ancestorIds = useMemo(() => {
  if (!selectedId) return new Set<string>()
  return new Set(findAncestorIds(nodesById, selectedId))
}, [nodesById, selectedId])
```

祖先行左侧增加蓝色竖边，节点名变蓝，兄弟节点不受影响。

### 按线程定位

工具栏输入 `thread_id` 后，通过 `threadIdToNodeId` 快速找到对应节点，展开其完整路径并滚动到视口中央。

## 性能优化

### 1. Context 拆分，避免无关行重渲染

`TreeContext` 只放稳定数据（`maxDuration`、`totalNodes`、`onToggle`、`onSelect`）。

频繁变化的 `selectedId` 和 `ancestorIds` 通过 `react-window` 的 `itemData` 传入，而不是 Context。这样点击节点时 Context value 不会重建，不会触发所有行重渲染。

### 2. 自定义 `areEqual`

`VirtualTreeRow` 使用 `memo` 并传入自定义比较函数：

```ts
function areEqual(prevProps, nextProps) {
  if (prevProps.index !== nextProps.index) return false
  if (prevProps.style !== nextProps.style) return false
  if (prevProps.data === nextProps.data) return true

  const prevItem = prevProps.data.items[prevProps.index]
  const nextItem = nextProps.data.items[nextProps.index]
  // ... 比较当前行是否真正变化
}
```

只有当前行内容、展开状态、选中/祖先状态变化时，才会真正重渲染。

### 3. 数据在 Worker 中处理

主线程只负责接收结果和渲染，JSON 解析、扁平化都在 Worker 中完成，避免阻塞 UI。

## 目录结构

```
src/
├── components/
│   ├── StackTree.tsx      # 顶层组件，管理 expanded/selected/locate 状态
│   ├── TreeToolbar.tsx    # 工具栏（节点统计、thread_id 定位、折叠全部）
│   ├── VirtualTree.tsx      # 虚拟列表容器，构建可见节点数组
│   └── VirtualTreeRow.tsx   # 单行渲染
├── contexts/
│   └── TreeContext.ts      # 稳定数据 Context
├── hooks/
│   └── useStackTreeData.ts # Worker 数据加载 hook
├── types/
│   └── tree.ts             # 树相关类型定义
├── utils/
│   └── treeData.ts         # 扁平化、祖先路径、格式化工具
├── workers/
│   └── treeWorker.ts       # Web Worker
└── App.tsx
```

## 运行方式

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建
npm run build

# 代码检查
npm run lint
```

> 注意：项目默认从 `http://localhost:8080/stack-tree.json` 拉取调用栈数据，请确保后端服务已启动。

## 适用场景

- 调用栈火焰图 / 树形展示
- 超大 JSON 嵌套结构可视化
- 需要展开/折叠、选中、定位的层级数据
- 节点数量在万级到十万级，仍希望保持流畅滚动

## 后续可优化方向

- 对横向超长行做列固定或滚动同步，避免 `width: max-content` 导致布局抖动。
- 按需加载 antd 组件，降低主包体积。
- 为 Worker 增加缓存或增量更新能力，避免每次 URL 变化都全量重新加载。
