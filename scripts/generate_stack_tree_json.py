from __future__ import annotations
import json
import random
import string
import os
import argparse
from itertools import count
from typing import TypedDict
try:
    from typing import override
except ImportError:
    from typing_extensions import override
from http.server import BaseHTTPRequestHandler, HTTPServer

# ---------- 类型定义 ----------
class Node(TypedDict):
    name: str
    file: str
    line: int
    duration: int
    thread_id: int
    children: list[Node]

# 命令行参数结构：继承 argparse.Namespace，显式标注字段类型以去除 Any。
# 注意：argparse 在 namespace 已存在同名属性时不会再用 add_argument 的 default 覆盖，
# 因此这里的类默认值需与下方 add_argument 的 default 保持一致，确保不传参时行为一致。
class CliArgs(argparse.Namespace):
    nodes: int = 400000
    output: str = 'data/stack_tree.json'
    port: int = 8080
    host: str = 'localhost'

# ---------- 辅助函数 ----------
def random_string(n: int = 6) -> str:
    return ''.join(random.choices(string.ascii_lowercase + string.digits, k=n))

def random_function() -> str:
    prefixes: list[str] = [
        'do', 'process', 'handle', 'compute', 'run', 'execute', 'init', 'start',
        'stop', 'create', 'delete', 'update', 'get', 'set', 'find', 'search',
        'load', 'save', 'parse', 'compile', 'render', 'call', 'invoke', 'emit',
        'broadcast', 'listen', 'wait', 'sleep', 'sync', 'async', 'fetch', 'send'
    ]
    suffixes: list[str] = [
        'Task', 'Job', 'Handler', 'Worker', 'Manager', 'Controller', 'Service',
        'Repository', 'Factory', 'Builder', 'Util', 'Helper', 'Action', 'Filter',
        'Interceptor', 'Module', 'Component', 'View', 'Model', 'Route', 'Middleware'
    ]
    return random.choice(prefixes) + '_' + random.choice(suffixes) + '_' + random_string(4)

def random_file() -> str:
    dirs: list[str] = [
        'src', 'lib', 'core', 'utils', 'components', 'pages', 'api', 'models',
        'views', 'controllers', 'services', 'repositories', 'factories', 'helpers',
        'hooks', 'context', 'store', 'reducers', 'actions'
    ]
    depth: int = random.randint(1, 4)
    path: str = '/'.join(random.choices(dirs, k=depth))
    return '/' + path + '/' + random_string(6) + '.js'

# ---------- 迭代式 JSON 写入器 ----------
def write_tree_iterative(root: Node, filepath: str) -> None:
    """
    使用栈迭代遍历树，并直接写入 JSON 文件（无递归）。
    state: 0 = 开始节点, 1 = 结束节点（用于闭合 children 数组和对象）
    """
    with open(filepath, 'w', encoding='utf-8') as f:
        stack: list[tuple[Node | None, int]] = [(root, 0)]
        # 为每个 children 数组维护一个“是否还没写入第一个元素”标志，
        # 避免全局 first 标志导致每个子数组第一个元素前多写一个逗号。
        first_child_stack: list[bool] = [True]

        while stack:
            node, state = stack.pop()
            if state == 0:
                assert node is not None
                if not first_child_stack[-1]:
                    _ = f.write(',')
                else:
                    first_child_stack[-1] = False
                _ = f.write('{')
                _ = f.write(f'"name":{json.dumps(node["name"])},')
                _ = f.write(f'"file":{json.dumps(node["file"])},')
                _ = f.write(f'"line":{node["line"]},')
                _ = f.write(f'"duration":{node["duration"]},')
                _ = f.write(f'"thread_id":{node["thread_id"]},')
                _ = f.write('"children":[')
                children: list[Node] = node["children"]
                if children:
                    first_child_stack.append(True)
                    stack.append((None, 1))
                    for child in reversed(children):
                        stack.append((child, 0))
                else:
                    _ = f.write(']')
                    _ = f.write('}')
            else:
                _ = f.write(']')
                _ = f.write('}')
                _ = first_child_stack.pop()

# ---------- 生成树（迭代） ----------
def generate_tree(target_nodes: int, max_depth: int) -> Node:
    # 全局自增的 thread_id 序列，保证每个节点拥有唯一 ID，
    # 以便前端根据 URL 中的 thread_id 精准定位并展开到对应调用栈。
    thread_seq = count(1)
    root: Node = {
        'name': 'main',
        'file': '/src/main.js',
        'line': 1,
        'duration': 0,
        'thread_id': 0,
        'children': []
    }
    node_count: int = 1
    stack: list[tuple[Node, int]] = [(root, 0)]

    while node_count < target_nodes and stack:
        parent, depth = stack.pop()
        if depth >= max_depth:
            continue
        remaining: int = target_nodes - node_count
        if remaining <= 0:
            break
        max_children: int = min(5, remaining)
        num_children: int = random.randint(1, max_children)

        for _ in range(num_children):
            child: Node = {
                'name': random_function(),
                'file': random_file(),
                'line': random.randint(1, 3000),
                'duration': random.randint(1, 10000),
                'thread_id': next(thread_seq),
                'children': []
            }
            parent["children"].append(child)
            node_count += 1
            stack.append((child, depth + 1))
            if node_count >= target_nodes:
                break

    print(f"实际生成节点数: {node_count}")
    return root

# ---------- HTTP 服务 ----------
class TreeHandler(BaseHTTPRequestHandler):
    json_path: str = ''
    route: str = '/stack-tree.json'

    @override
    def log_message(self, format: str, *args: object) -> None:
        # 保留精简日志，方便调试
        print(f"[{self.log_date_time_string()}] {self.address_string()} - {format % args}")

    def _set_cors_headers(self) -> None:
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._set_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == self.route:
            try:
                with open(self.json_path, 'rb') as f:
                    data = f.read()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(data)))
                self._set_cors_headers()
                self.end_headers()
                _ = self.wfile.write(data)
            except FileNotFoundError:
                self.send_response(404)
                self._set_cors_headers()
                self.end_headers()
                _ = self.wfile.write(b'JSON file not found')
        else:
            self.send_response(404)
            self._set_cors_headers()
            self.end_headers()
            _ = self.wfile.write(b'Not found')

# ---------- 主程序 ----------
def main() -> None:
    parser = argparse.ArgumentParser(description='生成调用栈树 JSON 并通过本地 HTTP 服务提供')
    _ = parser.add_argument(
        '--nodes',
        type=int,
        default=400000,
        help='目标节点数（默认 400000，大约生成 50-60MB JSON）'
    )
    _ = parser.add_argument(
        '--output',
        type=str,
        default='data/stack_tree.json',
        help='输出 JSON 文件路径（默认 data/stack_tree.json）'
    )
    _ = parser.add_argument(
        '--port',
        type=int,
        default=8080,
        help='HTTP 服务端口'
    )
    _ = parser.add_argument(
        '--host',
        type=str,
        default='localhost',
        help='HTTP 服务地址'
    )
    cli = CliArgs()
    _ = parser.parse_args(namespace=cli)
    nodes = cli.nodes
    output = cli.output
    port = cli.port
    host = cli.host

    # 确保输出目录存在（默认 data/），避免写入子目录时报 FileNotFoundError
    output_dir = os.path.dirname(output)
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)

    print(f"生成 {nodes} 个节点的树...")
    tree = generate_tree(nodes, 1000)

    print("写入 JSON...")
    write_tree_iterative(tree, output)

    size_mb = os.path.getsize(output) / (1024 * 1024)
    print(f"JSON 文件大小: {size_mb:.2f} MB")

    json_path = os.path.abspath(output)
    TreeHandler.json_path = json_path

    url = f"http://{host}:{port}{TreeHandler.route}"
    print(f"启动 HTTP 服务: {url}")
    print("按 Ctrl+C 停止服务")

    server = HTTPServer((host, port), TreeHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n关闭服务")
        server.shutdown()

if __name__ == '__main__':
    main()
