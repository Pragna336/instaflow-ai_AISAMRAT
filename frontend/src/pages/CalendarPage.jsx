import React, { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Camera, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import api from '../services/api'

function dayKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function postEventDate(post) {
  return post.scheduled_at || post.published_at || post.created_at
}

export default function CalendarPage() {
  const [posts, setPosts] = useState([])
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [filter, setFilter] = useState('all')
  const [selectedDate, setSelectedDate] = useState(null)
  const [error, setError] = useState('')
  const location = useLocation()
  const scheduledAt = location.state?.scheduledAt

  useEffect(() => {
    if (scheduledAt) {
      const scheduledDate = new Date(scheduledAt)
      if (!Number.isNaN(scheduledDate.getTime())) {
        setMonth(new Date(scheduledDate.getFullYear(), scheduledDate.getMonth(), 1))
      }
    }

    let active = true
    api.get('/posts')
      .then(response => { if (active) { setPosts(response.data); setError('') } })
      .catch(() => { if (active) setError('Could not load calendar posts.') })
    return () => { active = false }
  }, [location.key, scheduledAt])

  const visiblePosts = useMemo(() => posts.filter(post => filter === 'all' || post.status === filter), [posts, filter])
  const calendarStart = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const offset = (first.getDay() + 6) % 7
    return new Date(first.getFullYear(), first.getMonth(), 1 - offset)
  }, [month])
  const dates = Array.from({ length: 42 }, (_, index) => new Date(calendarStart.getFullYear(), calendarStart.getMonth(), calendarStart.getDate() + index))
  const title = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  function postsFor(date, source = visiblePosts) {
    const key = dayKey(date)
    return source.filter(post => {
      const eventDate = postEventDate(post)
      return eventDate && dayKey(new Date(eventDate)) === key
    })
  }

  const selectedDayPosts = selectedDate
    ? postsFor(selectedDate, posts)
      .sort((first, second) => new Date(postEventDate(first)) - new Date(postEventDate(second)))
    : []

  return (
    <div>
      <div className="page-heading calendar-page-heading">
        <div><p className="eyebrow">PLAN YOUR PRESENCE</p><h1>Content calendar</h1><p className="heading-subtitle">A calmer view of what’s published, planned, and still taking shape.</p></div>
        <div className="calendar-actions"><button className="icon-button" onClick={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={18} /></button><strong>{title}</strong><button className="icon-button" onClick={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={18} /></button><button className="secondary-button calendar-today" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Today</button><select value={filter} onChange={event => setFilter(event.target.value)} aria-label="Filter calendar posts"><option value="all">All content</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="draft">Drafts</option></select></div>
      </div>
      {error && <div className="error-message">{error}</div>}
      <section className="calendar premium-calendar">
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => <div className="weekday" key={day}>{day}</div>)}
        {dates.map(date => {
          const events = postsFor(date)
          const statuses = [...new Set(events.map(post => post.status).filter(status => ['published', 'scheduled', 'draft'].includes(status)))]
          const highlight = statuses.length > 1 ? ' mixed-posts' : statuses.length === 1 ? ` has-${statuses[0]}` : ''
          const outside = date.getMonth() !== month.getMonth()
          return <div className={`calendar-day${outside ? ' muted' : ''}${dayKey(date) === dayKey(new Date()) ? ' today' : ''}${highlight}`} key={dayKey(date)}>
            <div className="calendar-date-row">
              <button type="button" className="calendar-date" onClick={() => setSelectedDate(date)} aria-label={`View ${events.length ? `${events.length} posts` : 'posts'} for ${date.toLocaleDateString()}`}>{date.getDate()}</button>
              {statuses.length > 0 && <span className="calendar-day-markers" aria-hidden="true">{statuses.map(status => <i className={`calendar-day-marker ${status}`} key={status} />)}</span>}
            </div>
          </div>
        })}
      </section>
      <div className="calendar-legend"><span><i className="legend-dot published-dot" /> Published</span><span><i className="legend-dot scheduled-dot" /> Scheduled</span><span><i className="legend-dot draft-dot" /> Draft</span><span className="calendar-integrity">Click a date to view all posts for that day.</span></div>
      {selectedDate && <div className="modal-backdrop" onClick={() => setSelectedDate(null)}><section className="post-detail-modal day-detail-modal" role="dialog" aria-modal="true" aria-label="Posts for selected date" onClick={event => event.stopPropagation()}><button className="modal-close" onClick={() => setSelectedDate(null)} aria-label="Close day details"><X size={17} /></button><div className="modal-kicker"><CalendarDays size={15} /> Daily schedule</div><h2>{selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2>{selectedDayPosts.length ? <div className="day-post-list">{selectedDayPosts.map(post => <article className="day-post-preview" key={post.id}><div className="day-post-preview-header"><span className={`day-post-status ${post.status}`}>{post.status}</span><span className="day-post-time"><Clock3 size={13} />{new Date(postEventDate(post)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span></div>{post.media_url ? post.media_type === 'video' ? <video className="day-post-media" src={post.media_url} controls muted /> : <img className="day-post-media" src={post.media_url} alt="Scheduled post media" /> : <div className="day-post-media-placeholder"><Camera size={22} /><span>Media preview unavailable</span></div>}<p className="day-post-caption">{post.caption || 'Untitled post'}</p></article>)}</div> : <p className="empty-day">No posts are saved for this date.</p>}</section></div>}
    </div>
  )
}
