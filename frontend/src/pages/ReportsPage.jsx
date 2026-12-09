import React, { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, TrendingUp } from 'lucide-react'
import api from '../services/api'

const palette = ['#7c6de0', '#48a994', '#e4a95c', '#d97596', '#5a8dc3', '#ba7cc5']

function inRange(item, days) {
  if (!days) return true
  const timestamp = new Date(item.created_at).getTime()
  return Number.isFinite(timestamp) && timestamp >= Date.now() - days * 24 * 60 * 60 * 1000
}

export default function ReportsPage() {
  const [posts, setPosts] = useState([])
  const [leads, setLeads] = useState([])
  const [comments, setComments] = useState([])
  const [conversations, setConversations] = useState([])
  const [range, setRange] = useState('all')
  const [metric, setMetric] = useState('engagement')
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get('/posts'), api.get('/leads'), api.get('/comments'), api.get('/conversations')])
      .then(([postResponse, leadResponse, commentResponse, conversationResponse]) => {
        setPosts(postResponse.data)
        setLeads(leadResponse.data)
        setComments(commentResponse.data)
        setConversations(conversationResponse.data)
      })
      .catch(() => setError('Could not load all report data. Check the backend connection.'))
  }, [])

  const days = range === 'all' ? 0 : Number(range)
  const visiblePosts = useMemo(() => posts.filter(post => inRange(post, days)), [days, posts])
  const visibleLeads = useMemo(() => leads.filter(lead => inRange(lead, days)), [days, leads])
  const visibleComments = useMemo(() => comments.filter(comment => inRange(comment, days)), [comments, days])

  const performance = useMemo(() => {
    const grouped = new Map()
    visiblePosts.forEach(post => {
      const key = new Date(post.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      const row = grouped.get(key) || { day: key, engagement: 0, reach: 0, posts: 0 }
      row.engagement += (post.likes || 0) + (post.comments || 0)
      row.reach += post.reach || 0
      row.posts += 1
      grouped.set(key, row)
    })
    return [...grouped.values()]
  }, [visiblePosts])

  const leadStages = useMemo(() => {
    const stages = ['New Lead', 'Contacted', 'Interested', 'Follow-up Pending', 'Converted', 'Lost']
    return stages.map(stage => ({ name: stage, value: visibleLeads.filter(lead => lead.stage === stage).length }))
  }, [visibleLeads])
  const sentimentData = useMemo(() => ['positive', 'neutral', 'negative'].map(name => ({
    name: name[0].toUpperCase() + name.slice(1),
    value: visibleComments.filter(comment => comment.sentiment === name).length
  })), [visibleComments])
  const totals = {
    posts: visiblePosts.length,
    engagement: visiblePosts.reduce((sum, post) => sum + (post.likes || 0) + (post.comments || 0), 0),
    reach: visiblePosts.reduce((sum, post) => sum + (post.reach || 0), 0),
    leads: visibleLeads.length,
    conversations: conversations.length
  }

  function exportCsv() {
    const rows = [
      ['Metric', 'Value'],
      ['Range', range === 'all' ? 'All time' : `Last ${range} days`],
      ['Posts', totals.posts],
      ['Engagement', totals.engagement],
      ['Reach', totals.reach],
      ['Leads', totals.leads],
      ['Conversations', totals.conversations],
      ['Comment samples', visibleComments.length],
      ...leadStages.map(stage => [`Leads - ${stage.name}`, stage.value]),
      ...sentimentData.map(item => [`Comments - ${item.name}`, item.value])
    ]
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'instaflow-workspace-report.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="reports-workspace">
      <div className="page-heading">
        <div><p className="eyebrow">INSIGHTS &amp; PERFORMANCE</p><h1>Reports that move you forward</h1><p className="heading-subtitle">Explore content, customer, and sentiment signals in one place.</p></div>
        <button className="secondary-button" onClick={exportCsv} disabled={!posts.length}><Download size={16} /> Export report</button>
      </div>
      <div className="report-controls">
        <label>Reporting period<select value={range} onChange={event => setRange(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option><option value="all">All time</option></select></label>
        <label>Performance chart<select value={metric} onChange={event => setMetric(event.target.value)}><option value="engagement">Engagement</option><option value="reach">Reach</option><option value="posts">Post volume</option></select></label>
        <span><TrendingUp size={15} /> {visiblePosts.length} posts in this view</span>
      </div>
      {error && <div className="error-message">{error}</div>}
      <section className="report-metrics">
        {[
          ['Posts', totals.posts],
          ['Engagement', totals.engagement.toLocaleString()],
          ['Reach', totals.reach.toLocaleString()],
          ['Leads', totals.leads],
          ['Conversations', totals.conversations]
        ].map(([label, value], index) => <article className={`metric-card report-metric report-metric-${index}`} key={label}><small>{label}</small><strong>{value}</strong><span>{range === 'all' ? 'All available data' : `Last ${range} days`}</span></article>)}
      </section>
      <div className="report-chart-grid">
        <section className="panel report-chart-panel">
          <div className="panel-heading"><div><p>Content performance</p><span>Switch the measure to explore post activity.</span></div></div>
          <div className="report-chart">
            {performance.length ? <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performance}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eceaf3" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey={metric} name={metric[0].toUpperCase() + metric.slice(1)} fill="#7460d7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer> : <div className="compact-empty">No posts are available for this period.</div>}
          </div>
        </section>
        <section className="panel report-chart-panel">
          <div className="panel-heading"><div><p>Lead pipeline</p><span>Current opportunities by stage.</span></div></div>
          <div className="report-chart">
            {visibleLeads.length ? <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={leadStages.filter(stage => stage.value)} dataKey="value" nameKey="name" innerRadius={55} outerRadius={92} paddingAngle={4}>
                  {leadStages.filter(stage => stage.value).map((stage, index) => <Cell key={stage.name} fill={palette[index % palette.length]} />)}
                </Pie>
                <Tooltip /><Legend />
              </PieChart>
            </ResponsiveContainer> : <div className="compact-empty">No leads in this period.</div>}
          </div>
        </section>
      </div>
      <section className="panel report-sentiment-panel">
        <div className="panel-heading"><div><p>Audience sentiment</p><span>Distribution of demo comment samples.</span></div></div>
        <div className="report-sentiment-bars">
          {sentimentData.map((item, index) => <article className="report-sentiment-row" key={item.name}>
            <div><span className={`sentiment-badge ${item.name.toLowerCase()}`}>{item.name}</span><strong>{item.value}</strong></div>
            <div className="report-bar-track"><span style={{ width: `${visibleComments.length ? item.value / visibleComments.length * 100 : 0}%`, background: palette[index + 1] }} /></div>
          </article>)}
        </div>
      </section>
      <small className="report-disclaimer">Demo workspace metrics are illustrative and are not live Instagram analytics.</small>
    </div>
  )
}
