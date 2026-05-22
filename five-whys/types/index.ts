export type TreeType = 'problem' | 'strength'
export type SeciPhase = 'socialization' | 'externalization' | 'combination' | 'internalization'

export interface Member {
  id: string
  session_id: string
  name: string
  color: string
  is_anonymous: boolean
  joined_at: string
}

export interface Opinion {
  id: string
  node_id: string
  member_id: string
  member_name: string
  member_color: string
  content: string
  created_at: string
}

export interface Reaction {
  opinion_id: string
  member_id: string
  type: 'empathy' | 'insight'
}

export interface WhyNode {
  id: string
  session_id: string
  parent_id: string | null
  question: string
  depth: number          // 1〜5
  tree_type: TreeType
  seci_phase: SeciPhase
  coaching_prompt: string
  is_convergence_point: boolean
  opinions: Opinion[]
  reactions: Reaction[]
  created_at: string
}

export interface Session {
  id: string
  title: string
  strength_question: string
  created_by: string
  phase: SeciPhase
  nodes: WhyNode[]
  members: Member[]
  created_at: string
}

export interface Narrative {
  id: string
  session_id: string
  content: string
  generated_at: string
}

// React Flow用の型
export interface WhyNodeData {
  node: WhyNode
  isActive: boolean
  onSelect: (nodeId: string) => void
}
