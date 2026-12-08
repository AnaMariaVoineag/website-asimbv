import React from 'react'
import ReactDOM from 'react-dom/client'
// Global styles first, so component stylesheets (imported through App) can build on them.
import './styles/variables.css'
import './styles/index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import { I18nProvider } from './context/I18nContext.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <I18nProvider>
        <App />
      </I18nProvider>
    </BrowserRouter>
  </React.StrictMode>,
)