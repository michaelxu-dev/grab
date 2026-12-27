import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { AdminPage } from './features/admin/AdminPage.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/^\/admin\/?$/.test(location.pathname) ? <AdminPage /> : <App />}
  </StrictMode>,
)
