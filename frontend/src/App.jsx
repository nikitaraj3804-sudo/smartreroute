import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const COLORS = { approved: 'green', approved_with_fee: 'darkorange', rejected: 'red' }

function App() {
  const [orders, setOrders] = useState([])
  const [hubs, setHubs] = useState([])
  const [choice, setChoice] = useState({})
  const [results, setResults] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      fetch(`${API}/orders`).then((r) => r.json()),
      fetch(`${API}/hubs`).then((r) => r.json()),
    ])
      .then(([ordersData, hubsData]) => {
        setOrders(ordersData)
        setHubs(hubsData)
      })
      .catch(() => setError('Could not reach the API. Is the server running?'))
  }, [])

  function hubName(id) {
    const hub = hubs.find((h) => h.id === id)
    return hub ? hub.city : id
  }

  function showPath(path) {
    return path.map(hubName).join(' → ')
  }

  async function requestReroute(orderId) {
    const newAddress = choice[orderId]
    if (!newAddress) {
      setResults((prev) => ({ ...prev, [orderId]: { error: 'Please pick a city first' } }))
      return
    }

    setBusyId(orderId)
    try {
      const postRes = await fetch(`${API}/reroute-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, newAddress }),
      })
      if (!postRes.ok) {
        const err = await postRes.json()
        throw new Error(err.error || 'Request failed')
      }

      const checkRes = await fetch(`${API}/check-reroute/${orderId}`)
      const data = await checkRes.json()
      setResults((prev) => ({ ...prev, [orderId]: data }))
    } catch (e) {
      setResults((prev) => ({ ...prev, [orderId]: { error: e.message } }))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div style={{ maxWidth: 700, margin: '40px auto', padding: '0 16px' }}>
      <h1>SmartReroute</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {orders.map((order) => {
        const result = results[order.id]
        return (
          <div
            key={order.id}
            style={{ border: '1px solid #999', borderRadius: 8, padding: 16, marginBottom: 16 }}
          >
            <h3>Order #{order.id}</h3>
            <p>Destination: {order.destinationAddress}</p>
            <p>Currently at: {order.currentHub ? order.currentHub.name : 'Unknown'}</p>
            <p>Status: {order.status}</p>

            <select
              value={choice[order.id] || ''}
              onChange={(e) => setChoice({ ...choice, [order.id]: e.target.value })}
            >
              <option value="">Change delivery to...</option>
              {hubs.map((hub) => (
                <option key={hub.id} value={hub.city}>{hub.city}</option>
              ))}
            </select>{' '}
            <button onClick={() => requestReroute(order.id)} disabled={busyId === order.id}>
              {busyId === order.id ? 'Checking...' : 'Request reroute'}
            </button>

            {result && result.error && (
              <p style={{ color: 'red' }}>{result.error}</p>
            )}

            {result && !result.error && (
              <div style={{ marginTop: 12 }}>
                <p>
                  <b>Decision:</b>{' '}
                  <span style={{ color: COLORS[result.decision] || 'inherit', fontWeight: 'bold' }}>
                    {result.decision}
                  </span>
                </p>
                {result.fee !== null && result.fee !== undefined && (
                  <p><b>Fee:</b> ₹{result.fee}</p>
                )}
                {result.path && <p><b>New route:</b> {showPath(result.path)}</p>}
                {result.extraKm !== undefined && (
                  <p><b>Extra distance:</b> {result.extraKm} km</p>
                )}
                <p><b>Why:</b> {result.reason}</p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default App