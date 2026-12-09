import { createContext, useContext } from 'react'

export const WorkspaceContext = createContext({
  accounts: [],
  accountId: '',
  setAccountId: () => {}
})

export const useWorkspace = () => useContext(WorkspaceContext)
