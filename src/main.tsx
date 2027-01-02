import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import Shell from './Shell'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Shell><App /></Shell>
  </React.StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
}
void navigator.storage?.persist?.()
