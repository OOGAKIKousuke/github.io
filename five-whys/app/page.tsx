'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'

type Mode = 'top' | 'create' | 'join'

export default function HomePage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('top')

  // 新規セッション作成
  const [title, setTitle] = useState('')
  const [creatorName, setCreatorName] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [creating, setCreating] = useState(false)

  // 既存セッション参加
  const [joinId, setJoinId] = useState('')
  const [joinName, setJoinName] = useState('')
  const [joinAnonymous, setJoinAnonymous] = useState(false)
  const [joining, setJoining] = useState(false)

  const handleCreate = async () => {
    if (!title.trim() || !creatorName.trim()) return
    setCreating(true)

    // 強みの問いを課題から自動生成（簡易版：「なぜうまくいく時もあるのか？」）
    const strengthQuestion = `${title.trim()}にもかかわらず、うまくいっている時は何が起きているか？`

    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        strength_question: strengthQuestion,
        creator_name: creatorName.trim(),
        is_anonymous: isAnonymous,
      }),
    })
    const { sessionId, memberId, color } = await res.json()

    // ローカルにメンバー情報を保存
    localStorage.setItem(`member_${sessionId}`, JSON.stringify({ memberId, name: creatorName.trim(), color, is_anonymous: isAnonymous }))
    router.push(`/session/${sessionId}`)
  }

  const handleJoin = async () => {
    if (!joinId.trim() || !joinName.trim()) return
    setJoining(true)
    const res = await fetch(`/api/sessions/${joinId.trim()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: joinName.trim(), is_anonymous: joinAnonymous }),
    })
    const { memberId, color } = await res.json()
    localStorage.setItem(`member_${joinId.trim()}`, JSON.stringify({ memberId, name: joinName.trim(), color, is_anonymous: joinAnonymous }))
    router.push(`/session/${joinId.trim()}`)
  }

  if (mode === 'top') {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-8 text-center animate-fade-in">
          <div>
            <div className="text-6xl mb-4">🌳</div>
            <h1 className="text-3xl font-bold text-warm-800 mb-2">5WHYs</h1>
            <p className="text-warm-600 text-sm leading-relaxed">
              コーチング × アプリシエイティブ・インクワイアリーで<br />
              チームの思考力と組織の力を育てる
            </p>
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-warm-100 p-6 space-y-3">
            <Button onClick={() => setMode('create')} size="lg" className="w-full">
              新しいセッションを作る
            </Button>
            <Button onClick={() => setMode('join')} size="lg" variant="secondary" className="w-full">
              セッションに参加する
            </Button>
          </div>

          <p className="text-xs text-warm-400 leading-relaxed">
            心理的安全性を大切にした設計。<br />匿名での参加も可能です。
          </p>
        </div>
      </main>
    )
  }

  if (mode === 'create') {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-6 animate-fade-in">
          <button onClick={() => setMode('top')} className="text-warm-400 hover:text-warm-600 text-sm flex items-center gap-1">
            ← 戻る
          </button>
          <div>
            <h2 className="text-2xl font-bold text-warm-800 mb-1">セッションを作成</h2>
            <p className="text-sm text-warm-500">チームで取り組む課題の問いを設定してください</p>
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-warm-100 p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-warm-600 mb-1.5">
                課題の問い <span className="text-problem-500">*</span>
              </label>
              <textarea
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例：なぜ新サービスの採用率が上がらないのか？"
                className="w-full border border-warm-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-warm-300 bg-warm-50 placeholder-warm-300"
                rows={2}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-warm-600 mb-1.5">
                あなたの名前 <span className="text-problem-500">*</span>
              </label>
              <input
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="田中 太郎"
                className="w-full border border-warm-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-warm-300 bg-warm-50 placeholder-warm-300"
              />
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded accent-warm-500"
              />
              <span className="text-sm text-warm-700">匿名で参加する（心理的安全性のため）</span>
            </label>

            <Button
              onClick={handleCreate}
              disabled={!title.trim() || !creatorName.trim() || creating}
              className="w-full"
              size="lg"
            >
              {creating ? '作成中…' : 'セッションを作成してチームを招待する'}
            </Button>
          </div>
        </div>
      </main>
    )
  }

  // join mode
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full space-y-6 animate-fade-in">
        <button onClick={() => setMode('top')} className="text-warm-400 hover:text-warm-600 text-sm">
          ← 戻る
        </button>
        <div>
          <h2 className="text-2xl font-bold text-warm-800 mb-1">セッションに参加</h2>
          <p className="text-sm text-warm-500">招待されたセッションIDを入力してください</p>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-warm-100 p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-warm-600 mb-1.5">セッションID</label>
            <input
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
              placeholder="abc123xyz"
              className="w-full border border-warm-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-warm-300 bg-warm-50 placeholder-warm-300 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-warm-600 mb-1.5">あなたの名前</label>
            <input
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="山田 花子"
              className="w-full border border-warm-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-warm-300 bg-warm-50 placeholder-warm-300"
            />
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={joinAnonymous}
              onChange={(e) => setJoinAnonymous(e.target.checked)}
              className="w-4 h-4 rounded accent-warm-500"
            />
            <span className="text-sm text-warm-700">匿名で参加する</span>
          </label>

          <Button
            onClick={handleJoin}
            disabled={!joinId.trim() || !joinName.trim() || joining}
            className="w-full"
            size="lg"
          >
            {joining ? '参加中…' : '参加する'}
          </Button>
        </div>
      </div>
    </main>
  )
}
