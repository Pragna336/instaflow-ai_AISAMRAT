import React, { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, CalendarDays, ChevronLeft, Inbox, Camera, LayoutDashboard,
  Lightbulb, Menu, MessageCircleHeart, Settings, Sparkles, Users, WandSparkles, X, LogOut
} from 'lucide-react'
import api from './services/api'
import { WorkspaceContext } from './context/WorkspaceContext'
import { ToastProvider } from './components/ToastProvider'
import Dashboard from './pages/Dashboard'
import ContentStudio from './pages/ContentStudio'
import CalendarPage from './pages/CalendarPage'
import InboxPage from './pages/InboxPage'
import LeadsPage from './pages/LeadsPage'
import SimplePage from './pages/SimplePage'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

function Login() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { login } = useAuth()

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
      const response = await api.post(endpoint, form)
      login(response.data)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to connect to the server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <div className="brand-mark"><Camera size={28} /></div>
        <h1>InstaFlow <span>AI</span></h1>
        <p>One intelligent workspace for content, conversations, leads, and growth.</p>
        <div className="auth-preview">
          <div className="auth-preview-label">PRODUCT PREVIEW · SAMPLE VALUES</div>
          <div className="preview-bar"><span /><span /><span /></div>
          <div className="preview-grid">
            <div className="preview-card"><small>Engagement</small><strong>8.42%</strong><b>+12.4%</b></div>
            <div className="preview-card"><small>AI replies</small><strong>284</strong><b>Automated</b></div>
          </div>
        </div>
      </section>
      <section className="auth-form-panel">
        <form className="auth-form" onSubmit={submit}>
          <p className="eyebrow">WELCOME TO INSTAFLOW</p>
          <h2>{mode === 'login' ? 'Sign in to your workspace' : 'Create your workspace'}</h2>
          {mode === 'register' && (
            <label>Full name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
          )}
          <label>Email address<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
          <label>Password<input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required minLength={6} /></label>
          {error && <div className="error-message">{error}</div>}
          <button className="primary-button" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <button type="button" className="text-button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'New to InstaFlow? Create an account' : 'Already have an account? Sign in'}
          </button>
        </form>
      </section>
    </div>
  )
}

function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(localStorage.getItem('instaflow_sidebar_collapsed') === 'true')
  const [accounts, setAccounts] = useState([])
  const [accountId, setAccountId] = useState(localStorage.getItem('instaflow_account_id') || '')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const navGroups = [
    ['WORKSPACE', [
      ['/', 'Dashboard', LayoutDashboard],
      ['/studio', 'Content Studio', WandSparkles],
      ['/calendar', 'Calendar', CalendarDays],
    ]],
    ['CUSTOMERS', [
      ['/inbox', 'Customer Inbox', Inbox],
      ['/sentiment', 'Sentiment', MessageCircleHeart],
      ['/leads', 'Lead CRM', Users],
    ]],
    ['INTELLIGENCE', [
      ['/assistant', 'AI Assistant', Sparkles],
      ['/quality', 'Post Quality', Lightbulb],
      ['/automation', 'Automation', BarChart3],
      ['/reports', 'Reports', BarChart3],
    ]]
  ]

  useEffect(() => {
    api.get('/accounts').then(response => {
      setAccounts(response.data)
      const saved = localStorage.getItem('instaflow_account_id')
      if (saved && response.data.some(account => String(account.id) === saved)) {
        setAccountId(saved)
      } else if (response.data[0]) {
        setAccountId(String(response.data[0].id))
        localStorage.setItem('instaflow_account_id', String(response.data[0].id))
      }
    }).catch(() => setAccounts([]))
  }, [])

  function toggleSidebar() {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem('instaflow_sidebar_collapsed', String(next))
  }

  function chooseAccount(value) {
    setAccountId(value)
    localStorage.setItem('instaflow_account_id', value)
  }

  function signOut() {
    logout()
    navigate('/login')
  }

  return (
    <WorkspaceContext.Provider value={{ accounts, accountId, setAccountId: chooseAccount }}>
    <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}${collapsed ? ' collapsed' : ''}`}>
        <div className="sidebar-head">
          <div className="brand-mark small"><Camera size={19} /></div>
          <strong>InstaFlow <span>AI</span></strong>
          <button className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>
        <button className="sidebar-toggle" onClick={toggleSidebar} title={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
          <ChevronLeft size={16} />
        </button>
        <nav className="sidebar-nav">
          {navGroups.map(([group, items]) => (
            <section className="nav-group" key={group}>
              <span className="nav-group-label">{group}</span>
              {items.map(([path, label, Icon]) => (
                <a key={path} href={path} title={collapsed ? label : undefined} onClick={(e) => { e.preventDefault(); navigate(path); setSidebarOpen(false) }} className={location.pathname === path ? 'active' : ''}>
                  <Icon size={18} /><span>{label}</span>
                </a>
              ))}
            </section>
          ))}
        </nav>
        <a href="/settings" title={collapsed ? 'Settings' : undefined} onClick={(e) => { e.preventDefault(); navigate('/settings'); setSidebarOpen(false) }} className="settings-link"><Settings size={18} /><span>Settings</span></a>
        <div className="profile">
          <div className="avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
          <div><strong>{user?.name || 'User'}</strong><small>{user?.email}</small></div>
          <button onClick={signOut} title="Sign out"><LogOut size={16} /></button>
        </div>
      </aside>
      {sidebarOpen && <button className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}
      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
          <label className="account-switcher"><Camera size={16} /><select aria-label="Choose Instagram account" value={accountId} onChange={event => chooseAccount(event.target.value)}><option value="">No account connected</option>{accounts.map(account => <option value={account.id} key={account.id}>@{account.username} · {account.status === 'demo' ? 'Demo' : 'Connected'}</option>)}</select></label>
          <button className="primary-button compact" onClick={() => navigate('/studio')}>Create post</button>
        </header>
        <div className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/studio" element={<ContentStudio />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/inbox" element={<InboxPage />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/sentiment" element={<SimplePage title="Sentiment Analysis" kind="sentiment" />} />
            <Route path="/assistant" element={<SimplePage title="AI Content Assistant" kind="assistant" />} />
            <Route path="/quality" element={<SimplePage title="Post Quality Checker" kind="quality" />} />
            <Route path="/automation" element={<SimplePage title="Automation Rules" kind="automation" />} />
            <Route path="/reports" element={<SimplePage title="Reports & Analytics" kind="reports" />} />
            <Route path="/settings" element={<SimplePage title="Settings" kind="settings" />} />
          </Routes>
        </div>
      </main>
    </div>
    </WorkspaceContext.Provider>
  )
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('instaflow_token'))
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('instaflow_user') || 'null'))
  function login(data) {
    localStorage.setItem('instaflow_token', data.access_token)
    localStorage.setItem('instaflow_user', JSON.stringify(data.user))
    setToken(data.access_token)
    setUser(data.user)
  }
  function logout() {
    localStorage.removeItem('instaflow_token')
    localStorage.removeItem('instaflow_user')
    setToken(null)
    setUser(null)
  }
  return (
    <ToastProvider>
      <AuthContext.Provider value={{ token, user, login, logout }}>
        <Routes>
          <Route path="/login" element={token ? <Navigate to="/" /> : <Login />} />
          <Route path="/*" element={token ? <Layout /> : <Navigate to="/login" />} />
        </Routes>
      </AuthContext.Provider>
    </ToastProvider>
  )
}
