import React, { useEffect, useState } from 'react'
import { AlertTriangle, Check, CircleHelp, Play, Sparkles } from 'lucide-react'
import api from '../services/api'

const workflowLabels = {
  pending: 'Awaiting triage',
  auto_reply_ready: 'Positive · reply ready',
  needs_review: 'Negative · review needed',
  draft_ready: 'Neutral · draft ready',
  sent_demo: 'Marked handled · demo'
}

export default function AutomationPage() {
  const [comments, setComments] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [drafts, setDrafts] = useState({})

  async function loadComments() {
    const response = await api.get('/comments')
    setComments(response.data)
    setDrafts(current => Object.fromEntries(response.data.map(comment => [
      comment.id,
      current[comment.id] ?? comment.response_draft ?? ''
    ])))
  }

  useEffect(() => {
    loadComments().catch(() => setError('Could not load demo comment workflow.'))
  }, [])

  async function runTriage() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await api.post('/automation/process-comments')
      setComments(response.data.comments)
      setDrafts(Object.fromEntries(response.data.comments.map(comment => [comment.id, comment.response_draft || ''])))
      setNotice(`${response.data.notice} Processed ${response.data.processed}: ${response.data.positive} positive, ${response.data.neutral} neutral, ${response.data.negative} negative.`)
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not process demo comments.')
    } finally {
      setBusy(false)
    }
  }

  async function markHandled(comment) {
    const responseDraft = drafts[comment.id]?.trim()
    if (!responseDraft) {
      setError('Add a reply draft before marking this comment handled.')
      return
    }
    setError('')
    try {
      const response = await api.post(`/comments/${comment.id}/approve`, { response_draft: responseDraft })
      setComments(current => current.map(item => item.id === comment.id ? response.data : item))
      setNotice('Marked handled in the demo workspace only; nothing was sent to Instagram.')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not update this comment.')
    }
  }

  const counts = comments.reduce((result, comment) => {
    result[comment.workflow_status] = (result[comment.workflow_status] || 0) + 1
    return result
  }, {})

  return (
    <div className="automation-workspace">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SMART COMMENT WORKFLOW</p>
          <h1>Sentiment-based automation</h1>
          <p className="heading-subtitle">Triage comments by tone—without trigger words.</p>
        </div>
        <button className="primary-button" onClick={runTriage} disabled={busy || !comments.some(comment => comment.workflow_status === 'pending')}>
          <Play size={16} /> {busy ? 'Reviewing comments…' : 'Run demo triage'}
        </button>
      </div>
      <div className="demo-banner"><strong>Demo workflow</strong><span>Replies are drafts/records only. No comments are sent to Instagram.</span></div>
      {error && <div className="error-message">{error}</div>}
      {notice && <div className="success-message"><Check size={15} /> {notice}</div>}
      <section className="automation-summary">
        {[
          ['auto_reply_ready', 'Positive reply drafts', Sparkles],
          ['needs_review', 'Manager review', AlertTriangle],
          ['draft_ready', 'Neutral drafts', CircleHelp]
        ].map(([key, label, Icon]) => (
          <article className={`metric-card automation-stat automation-stat-${key}`} key={key}>
            <div className="metric-icon"><Icon size={17} /></div>
            <small>{label}</small>
            <strong>{counts[key] || 0}</strong>
          </article>
        ))}
      </section>
      <section className="panel automation-queue">
        <div className="panel-heading"><div><p>Comment review queue</p><span>Positive comments get reply drafts; negative feedback is flagged; neutral comments get a response draft.</span></div></div>
        {comments.length ? comments.map(comment => (
          <article className="workflow-comment" key={comment.id}>
            <div className="workflow-comment-copy">
              <strong>{comment.author_name} <small>@{comment.author_username}</small></strong>
              <p>{comment.text}</p>
              <div className="workflow-status-row">
                <span className={`sentiment-badge ${comment.sentiment}`}>{comment.sentiment}</span>
                <span className={`workflow-state ${comment.workflow_status}`}>{workflowLabels[comment.workflow_status] || comment.workflow_status}</span>
              </div>
            </div>
            {['auto_reply_ready', 'draft_ready', 'needs_review'].includes(comment.workflow_status) && (
              <div className="workflow-reply">
                <label htmlFor={`reply-${comment.id}`}>{comment.workflow_status === 'needs_review' ? 'Manager response draft' : 'Reply draft'}</label>
                <textarea
                  id={`reply-${comment.id}`}
                  rows={2}
                  value={drafts[comment.id] || ''}
                  onChange={event => setDrafts(current => ({ ...current, [comment.id]: event.target.value }))}
                  placeholder="Write a reply for the team to review"
                />
                <button className="secondary-button" onClick={() => markHandled(comment)}>Mark handled · demo</button>
              </div>
            )}
          </article>
        )) : <div className="compact-empty">No sample comments found. Restart the backend to seed the demo workspace.</div>}
      </section>
    </div>
  )
}
