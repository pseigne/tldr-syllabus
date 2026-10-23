import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom';
import './index.css'
import App from './App.jsx'
import { SyllabiProvider } from './context/AllSyllabiContext.jsx'

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <SyllabiProvider>
      <App />
    </SyllabiProvider>
  </HashRouter>
)
