import React, { useEffect, useState } from 'react'
import { ArrowUpRight, Lightbulb, Sparkles, WandSparkles } from 'lucide-react'
import api from '../services/api'

export default function AssistantPage() {
  const [form, setForm] = useState({ question: '', niche: '', audience: '' })
  const [snapshot, setSnapshot] = useState(null)
  const [result, setResult] = useState('')
  const [provider, setProvider] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get('/dashboard')
      .then(response => setSnapshot(response.data))
      .catch(() => setError('Workspace metrics are unavailable; you can still ask a general business question.'))
  }, [])

  async function ask() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await api.post('/ai/generate', {
        generation_type: 'assistant',
        question: form.question,
        topic: form.question,
        niche: form.niche,
        audience: form.audience
      })
      setResult(response.data.result)
      setProvider(response.data.provider)
      setNotice(response.data.notice || (response.data.demo
        ? 'Local demo guidance based on the workspace snapshot.'
        : response.data.fallback
          ? `Primary provider unavailable; response came from ${response.data.provider}.`
          : `Personalized with ${response.data.provider}.`))
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not generate guidance. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="assistant-workspace">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR BUSINESS COPILOT</p>
          <h1>Ideas with a little more insight</h1>
          <p className="heading-subtitle">Ask about your content, audience, customer conversations, or next business move.</p>
        </div>
      </div>
      {error && <div className="error-message">{error}</div>}
      <div className="assistant-layout">
        <section className="panel assistant-compose">
          <div className="panel-heading"><div><p><Sparkles size={17} /> What would you like help with?</p><span>The assistant can use your saved demo workspace context.</span></div></div>
          <label>Question<textarea rows={4} value={form.question} onChange={event => setForm(current => ({ ...current, question: event.target.value }))} placeholder="How can I improve engagement on my last launch post?" /></label>
          <div className="assistant-context-grid">
            <label>Business or industry<input value={form.niche} onChange={event => setForm(current => ({ ...current, niche: event.target.value }))} placeholder="e.g. software, retail, food" /></label>
            <label>Audience<input value={form.audience} onChange={event => setForm(current => ({ ...current, audience: event.target.value }))} placeholder="Who are you trying to reach?" /></label>
          </div>
          <button className="primary-button" disabled={busy} onClick={ask}><WandSparkles size={16} /> {busy ? 'Thinking…' : 'Get recommendations'}</button>
          {notice && <p className="integration-note">{notice}</p>}
          {result && <div className="assistant-answer"><div><span className="assistant-answer-icon"><Lightbulb size={17} /></span><strong>Recommended next steps</strong><small>{provider}</small></div><p>{result}</p></div>}
        </section>
        <aside className="assistant-snapshot">
          <p className="eyebrow">WORKSPACE SNAPSHOT</p>
          <h2>Advice grounded in your activity</h2>
          <div className="snapshot-metrics">
            <article><strong>{snapshot?.posts ?? '—'}</strong><span>Saved posts</span></article>
            <article><strong>{snapshot?.leads ?? '—'}</strong><span>Leads</span></article>
            <article><strong>{snapshot?.conversations ?? '—'}</strong><span>Conversations</span></article>
          </div>
          <p>Try asking for a stronger caption, a content calendar idea, or a way to respond to customer feedback.</p>
          <div className="assistant-prompt-chips">
            {['How can I improve engagement?', 'Suggest a content idea', 'How should I respond to a complaint?'].map(question => (
              <button type="button" key={question} onClick={() => setForm(current => ({ ...current, question }))}>{question}<ArrowUpRight size={13} /></button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
