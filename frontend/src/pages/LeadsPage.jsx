import React, { useEffect, useMemo, useState } from 'react'
import { CalendarClock, Search, UserRound, X } from 'lucide-react'
import api from '../services/api'
import { useToast } from '../components/ToastProvider'

const stages = ['New Lead','Contacted','Interested','Follow-up Pending','Converted','Lost']

export default function LeadsPage() {
  const [leads, setLeads] = useState([])
  const [accounts, setAccounts] = useState([])
  const [form, setForm] = useState({ username: '', product_interest: '', account_id: '' })
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  const [details, setDetails] = useState({ notes: '', follow_up_date: '' })
  const [dragged, setDragged] = useState(null)
  const [error, setError] = useState('')
  const notify = useToast()

  useEffect(() => {
    api.get('/leads').then(r => setLeads(r.data)).catch(() => setError('Could not load leads.'))
    api.get('/accounts').then(r => { setAccounts(r.data); if (r.data[0]) setForm(f => ({ ...f, account_id: r.data[0].id })) }).catch(() => setError('Could not load connected accounts.'))
  }, [])

  const visibleLeads = useMemo(() => leads.filter(lead => {
    const matchesText = `${lead.username} ${lead.product_interest || ''}`.toLowerCase().includes(search.toLowerCase())
    return matchesText && (stageFilter === 'all' || lead.stage === stageFilter)
  }), [leads, search, stageFilter])

  async function add(event) {
    event.preventDefault()
    if (!form.username.trim() || !form.account_id) return
    setError('')
    try {
      await api.post('/leads', { ...form, username: form.username.replace(/^@/, '').trim(), account_id: Number(form.account_id) })
      setLeads(await (await api.get('/leads')).data)
      setForm(current => ({ ...current, username: '', product_interest: '' }))
      notify('Lead added to your pipeline.')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not add this lead.')
    }
  }

  async function moveLead(lead, value) {
    if (lead.stage === value) return
    const previous = leads
    setLeads(current => current.map(item => item.id === lead.id ? { ...item, stage: value } : item))
    try {
      await api.patch(`/leads/${lead.id}`, { stage: value })
      notify(`@${lead.username} moved to ${value}.`)
    } catch (requestError) {
      setLeads(previous)
      setError(requestError.response?.data?.detail || 'Could not update lead stage.')
    }
  }

  function openDetails(lead) {
    setSelected(lead)
    setDetails({
      notes: lead.notes || '',
      follow_up_date: lead.follow_up_date ? new Date(lead.follow_up_date).toISOString().slice(0, 16) : ''
    })
  }

  async function saveDetails(event) {
    event.preventDefault()
    if (!selected) return
    try {
      const payload = {
        notes: details.notes,
        follow_up_date: details.follow_up_date ? new Date(details.follow_up_date).toISOString() : null
      }
      const response = await api.patch(`/leads/${selected.id}`, payload)
      setLeads(current => current.map(lead => lead.id === selected.id ? response.data : lead))
      setSelected(null)
      notify('Lead details updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not update lead details.')
    }
  }

  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">CUSTOMER RELATIONSHIPS</p><h1>From interest to opportunity</h1><p className="heading-subtitle">Keep every promising conversation moving toward the next step.</p></div></div>
      {error && <div className="error-message">{error}</div>}
      <div className="lead-stats">{stages.map((stage, index) => <article className={`metric-card lead-stat lead-stat-${index}`} key={stage}><small>{stage}</small><strong>{leads.filter(lead => lead.stage === stage).length}</strong></article>)}</div>
      <section className="panel pipeline-panel">
        <div className="panel-heading pipeline-heading"><div><p>Opportunity pipeline</p><span>Move a card between stages to update its progress.</span></div><div className="lead-filters"><label className="search-field"><Search size={14} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search leads" /></label><select value={stageFilter} onChange={event => setStageFilter(event.target.value)}><option value="all">All stages</option>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></div></div>
        <form className="inline-form lead-add-form" onSubmit={add}><input aria-label="Instagram username" placeholder="Instagram username" value={form.username} onChange={event => setForm({ ...form, username: event.target.value })} required /><input aria-label="Product interest" placeholder="Product or service interest" value={form.product_interest} onChange={event => setForm({ ...form, product_interest: event.target.value })} /><button className="primary-button">Add lead</button></form>
        <div className="pipeline-board">
          {stages.map((stage, index) => {
            const stageLeads = visibleLeads.filter(lead => lead.stage === stage)
            return <section className={`pipeline-column pipeline-column-${index}`} key={stage} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const lead = leads.find(item => item.id === dragged); if (lead) moveLead(lead, stage); setDragged(null) }}>
              <div className="pipeline-column-heading"><span><i />{stage}</span><b>{stageLeads.length}</b></div>
              <div className="pipeline-cards">{stageLeads.map(lead => <article className="lead-card" draggable onDragStart={() => setDragged(lead.id)} onDragEnd={() => setDragged(null)} key={lead.id}>
                <button className="lead-card-open" onClick={() => openDetails(lead)}><span className="lead-card-avatar"><UserRound size={15} /></span><strong>@{lead.username}</strong><span className="lead-interest">{lead.product_interest || 'General interest'}</span><small>Added {new Date(lead.created_at).toLocaleDateString()}</small></button>
                <select aria-label={`Move @${lead.username} to a different stage`} value={lead.stage} onChange={event => moveLead(lead, event.target.value)}>{stages.map(item => <option key={item}>{item}</option>)}</select>
                {lead.follow_up_date && <span className="followup-tag"><CalendarClock size={12} /> {new Date(lead.follow_up_date).toLocaleDateString()}</span>}
              </article>)}
              {!stageLeads.length && <div className="pipeline-empty">Drop a lead here</div>}
            </div></section>
          })}
        </div>
      </section>
      {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><form className="lead-detail-modal" role="dialog" aria-modal="true" aria-label="Lead details" onSubmit={saveDetails} onClick={event => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setSelected(null)} aria-label="Close lead details"><X size={17} /></button><p className="eyebrow">LEAD DETAILS</p><h2>@{selected.username}</h2><p className="lead-detail-interest">{selected.product_interest || 'General interest'} · {selected.category}</p><label>Pipeline stage<select value={selected.stage} onChange={event => { const stage = event.target.value; setSelected(current => ({ ...current, stage })); moveLead(selected, stage) }}>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label><label>Follow-up reminder<input type="datetime-local" value={details.follow_up_date} onChange={event => setDetails(current => ({ ...current, follow_up_date: event.target.value }))} /></label><label>Notes<textarea rows={4} value={details.notes} onChange={event => setDetails(current => ({ ...current, notes: event.target.value }))} placeholder="Add helpful context for your next conversation" /></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setSelected(null)}>Cancel</button><button className="primary-button">Save details</button></div></form></div>}
    </div>
  )
}
