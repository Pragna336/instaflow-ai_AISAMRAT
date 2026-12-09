import React, { createContext, useCallback, useContext, useState } from 'react'
import { Check, Info, X } from 'lucide-react'

const ToastContext = createContext(() => {})

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const notify = useCallback((message, tone = 'success') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts(current => [...current, { id, message, tone }])
    window.setTimeout(() => setToasts(current => current.filter(toast => toast.id !== id)), 3600)
  }, [])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map(toast => <div className={`toast toast-${toast.tone}`} key={toast.id} role="status"><span>{toast.tone === 'info' ? <Info size={16} /> : <Check size={16} />}</span><p>{toast.message}</p><button onClick={() => setToasts(current => current.filter(item => item.id !== toast.id))} aria-label="Dismiss notification"><X size={15} /></button></div>)}
      </div>
    </ToastContext.Provider>
  )
}
