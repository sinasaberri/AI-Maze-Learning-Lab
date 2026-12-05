import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import './terminal.css'
import App from './App'

const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)
