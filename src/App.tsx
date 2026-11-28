import { useEffect, useState } from 'react'

function App() {
  const [message, setMessage] = useState('読み込み中...')

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/`)
      .then((res) => res.text())
      .then((text) => setMessage(text))
      .catch((err) => setMessage('エラー: ' + err.message))
  }, [])

  return (
    <div>
      <h1>flema</h1>
      <p>バックエンドからの返事: {message}</p>
    </div>
  )
}

export default App