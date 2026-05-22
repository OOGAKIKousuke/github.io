import { create } from 'zustand'
import type { Session, WhyNode, Member, Narrative } from '@/types'

interface SessionStore {
  session: Session | null
  currentMember: Member | null
  selectedNodeId: string | null
  narrative: Narrative | null
  isGeneratingNarrative: boolean

  setSession: (session: Session) => void
  setCurrentMember: (member: Member) => void
  setSelectedNodeId: (id: string | null) => void
  setNarrative: (narrative: Narrative) => void
  setIsGeneratingNarrative: (v: boolean) => void
  upsertNode: (node: WhyNode) => void
  addMember: (member: Member) => void
}

export const useSessionStore = create<SessionStore>((set) => ({
  session: null,
  currentMember: null,
  selectedNodeId: null,
  narrative: null,
  isGeneratingNarrative: false,

  setSession: (session) => set({ session }),
  setCurrentMember: (member) => set({ currentMember: member }),
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),
  setNarrative: (narrative) => set({ narrative }),
  setIsGeneratingNarrative: (v) => set({ isGeneratingNarrative: v }),

  upsertNode: (node) =>
    set((state) => {
      if (!state.session) return state
      const existing = state.session.nodes.find((n) => n.id === node.id)
      const nodes = existing
        ? state.session.nodes.map((n) => (n.id === node.id ? node : n))
        : [...state.session.nodes, node]
      return { session: { ...state.session, nodes } }
    }),

  addMember: (member) =>
    set((state) => {
      if (!state.session) return state
      const already = state.session.members.find((m) => m.id === member.id)
      if (already) return state
      return { session: { ...state.session, members: [...state.session.members, member] } }
    }),
}))
