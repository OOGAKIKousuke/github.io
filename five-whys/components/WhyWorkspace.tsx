'use client'
import { useCallback, useMemo, useState } from 'react'
import {
  ReactFlow,
  addEdge,
  useNodesState,
  useEdgesState,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  type Connection,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { WhyNodeCard } from '@/components/WhyNodeCard'
import { OpinionPanel } from '@/components/OpinionPanel'
import { NarrativePanel } from '@/components/NarrativePanel'
import { Button } from '@/components/ui/Button'
import { useSessionStore } from '@/lib/store'
import type { WhyNode, Member } from '@/types'

const NODE_TYPES = { whyNode: WhyNodeCard }

// ツリーノードをReact Flowのノード配置に変換
function buildFlowNodes(
  nodes: WhyNode[],
  selectedNodeId: string | null,
  onSelect: (id: string) => void,
  treeType: 'problem' | 'strength',
  xOffset: number
): Node[] {
  const treeNodes = nodes.filter((n) => n.tree_type === treeType)
  const byParent: Record<string, WhyNode[]> = {}
  treeNodes.forEach((n) => {
    const key = n.parent_id ?? 'root'
    if (!byParent[key]) byParent[key] = []
    byParent[key].push(n)
  })

  const result: Node[] = []
  const LEVEL_HEIGHT = 160
  const NODE_WIDTH = 220
  const H_GAP = 40

  function layout(nodeId: string | null, depth: number, xStart: number): number {
    const children = byParent[nodeId ?? 'root'] ?? []
    if (children.length === 0) return xStart

    let x = xStart
    children.forEach((child) => {
      const childrenCount = (byParent[child.id] ?? []).length
      const subtreeWidth = Math.max(childrenCount * (NODE_WIDTH + H_GAP), NODE_WIDTH)
      const cx = x + subtreeWidth / 2 - NODE_WIDTH / 2

      result.push({
        id: child.id,
        type: 'whyNode',
        position: { x: xOffset + cx, y: depth * LEVEL_HEIGHT },
        data: {
          node: child,
          isActive: child.id === selectedNodeId,
          onSelect,
        },
      })

      x = layout(child.id, depth + 1, x)
      if (childrenCount === 0) x += NODE_WIDTH + H_GAP
    })
    return x
  }

  layout(null, 0, 0)
  return result
}

function buildFlowEdges(nodes: WhyNode[]): Edge[] {
  return nodes
    .filter((n) => n.parent_id)
    .map((n) => ({
      id: `e-${n.parent_id}-${n.id}`,
      source: n.parent_id!,
      target: n.id,
      style: {
        stroke: n.tree_type === 'problem' ? '#fca5a5' : '#86efac',
        strokeWidth: 2,
      },
    }))
}

export function WhyWorkspace() {
  const { session, currentMember, selectedNodeId, narrative, isGeneratingNarrative,
    setSelectedNodeId, setNarrative, setIsGeneratingNarrative, upsertNode } = useSessionStore()

  const [showNarrative, setShowNarrative] = useState(false)

  const selectedNode = useMemo(
    () => session?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [session, selectedNodeId]
  )

  const flowNodes = useMemo(() => {
    if (!session) return []
    const onSelect = (id: string) => setSelectedNodeId(id === selectedNodeId ? null : id)
    return [
      ...buildFlowNodes(session.nodes, selectedNodeId, onSelect, 'problem', 0),
      ...buildFlowNodes(session.nodes, selectedNodeId, onSelect, 'strength', 900),
    ]
  }, [session, selectedNodeId, setSelectedNodeId])

  const flowEdges = useMemo(() => (session ? buildFlowEdges(session.nodes) : []), [session])

  const [nodes, , onNodesChange] = useNodesState(flowNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges)

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges]
  )

  const handleAddOpinion = async (content: string) => {
    if (!selectedNode || !currentMember) return
    const res = await fetch('/api/nodes', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        node_id: selectedNode.id,
        member_id: currentMember.id,
        member_name: currentMember.is_anonymous ? '匿名' : currentMember.name,
        member_color: currentMember.color,
        content,
      }),
    })
    const opinion = await res.json()
    upsertNode({ ...selectedNode, opinions: [...selectedNode.opinions, opinion] })
  }

  const handleAddChild = async (question: string) => {
    if (!selectedNode || !session) return
    const res = await fetch('/api/nodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: session.id,
        parent_id: selectedNode.id,
        question,
        depth: selectedNode.depth,
        tree_type: selectedNode.tree_type,
      }),
    })
    const newNode = await res.json()
    upsertNode(newNode)
    setSelectedNodeId(newNode.id)
  }

  const handleGenerateNarrative = async () => {
    if (!session) return
    setIsGeneratingNarrative(true)
    try {
      const res = await fetch('/api/narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: session.id,
          title: session.title,
          strength_question: session.strength_question,
          nodes: session.nodes,
          members: session.members,
        }),
      })
      const n = await res.json()
      setNarrative(n)
    } finally {
      setIsGeneratingNarrative(false)
    }
  }

  if (!session || !currentMember) return null

  return (
    <div className="w-full h-full relative">
      {/* ツリーラベル */}
      <div className="absolute top-4 left-0 right-0 flex justify-around z-10 pointer-events-none px-8">
        <div className="bg-problem-50 border border-problem-200 rounded-full px-4 py-1.5 text-xs font-bold text-problem-700 shadow-sm">
          課題ツリー — {session.title}
        </div>
        <div className="bg-strength-50 border border-strength-200 rounded-full px-4 py-1.5 text-xs font-bold text-strength-700 shadow-sm">
          強みツリー — {session.strength_question}
        </div>
      </div>

      {/* メンバー表示 */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5 bg-white/80 backdrop-blur rounded-xl px-3 py-1.5 shadow-sm border border-warm-100">
        {session.members.map((m) => (
          <span
            key={m.id}
            title={m.is_anonymous ? '匿名' : m.name}
            className="w-6 h-6 rounded-full border-2 border-white text-white text-xs font-bold flex items-center justify-center"
            style={{ backgroundColor: m.color }}
          >
            {m.is_anonymous ? '?' : m.name.charAt(0)}
          </span>
        ))}
        <span className="text-xs text-warm-500">{session.members.length}人参加中</span>
      </div>

      {/* ナラティブボタン */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
        <Button size="lg" onClick={() => setShowNarrative(true)} className="shadow-lg">
          ✨ チームの物語を生成する
        </Button>
      </div>

      {/* React Flow */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.3}
        maxZoom={1.5}
      >
        <Background color="#f3d9a8" gap={24} size={1} />
        <Controls />
        <MiniMap
          nodeColor={(n) => {
            const d = n.data as { node: WhyNode }
            return d.node?.tree_type === 'strength' ? '#86efac' : '#fca5a5'
          }}
        />
      </ReactFlow>

      {/* 意見パネル */}
      {selectedNode && (
        <OpinionPanel
          node={selectedNode}
          currentMember={currentMember}
          onAddOpinion={handleAddOpinion}
          onAddChild={handleAddChild}
          onClose={() => setSelectedNodeId(null)}
        />
      )}

      {/* ナラティブパネル */}
      {showNarrative && (
        <NarrativePanel
          session={session}
          currentMember={currentMember}
          narrative={narrative}
          isGenerating={isGeneratingNarrative}
          onGenerate={handleGenerateNarrative}
          onClose={() => setShowNarrative(false)}
        />
      )}
    </div>
  )
}
