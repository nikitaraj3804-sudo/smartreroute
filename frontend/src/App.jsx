import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000'

// Shown in the rules section. Keep these in sync with server.js.
const FEE_PER_KM = 2
const MAX_EXTRA_KM = 1000

const VERDICTS = {
  approved: { tone: 'ok', title: 'Approved, no extra charge' },
  approved_with_fee: { tone: 'fee', title: 'Approved with a fee' },
  rejected: { tone: 'no', title: "This parcel can't be rerouted" },
}

function RouteBoard({ stops, startNote, endNote, pending }) {
  return (
    <div className="board">
      <ol className={pending ? 'strip pending' : 'strip'}>
        {stops.map((city, i) => {
          const first = i === 0
          const last = i === stops.length - 1
          return (
            <li
              key={`${city}-${i}`}
              className={`stop${first ? ' start' : ''}${last ? ' end' : ''}`}
            >
              <span className="dot" />
              <span className="stop-name">{city}</span>
              {first && <span className="stop-note">{startNote}</span>}
              {last && <span className="stop-note">{endNote}</span>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function describeDistance(km) {
  if (km > 0) return `${km.toLocaleString('en-IN')} km longer`
  if (km < 0) return `${Math.abs(km).toLocaleString('en-IN')} km shorter`
  return 'Same distance'
}

function App() {
  const [orders, setOrders] = useState([])
  const [hubs, setHubs] = useState([])
  const [choice, setChoice] = useState({})
  const [results, setResults] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [loading, setLoading] = useState(true)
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
      .catch(() =>
        setError("Can't reach the server yet. It may still be waking up, so wait a minute and refresh.")
      )
      .finally(() => setLoading(false))
  }, [])

  function hubName(id) {
    const hub = hubs.find((h) => h.id === id)
    return hub ? hub.city : id
  }

  async function requestReroute(orderId) {
    const newAddress = choice[orderId]
    if (!newAddress) {
      setResults((prev) => ({ ...prev, [orderId]: { error: 'Pick a city first.' } }))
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
        throw new Error(err.error || 'The request failed.')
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
    <main className="app">
      <header className="intro">
        <h1>SmartReroute</h1>
        <p>
          Moved since you ordered? Pick a new city for a parcel that is already on its
          way, and see whether it can still be redirected, and what that costs.
        </p>
      </header>

      {loading && <p className="status">Loading your orders. The first load can take a minute.</p>}
      {error && <p className="alert">{error}</p>}

      <div className="orders">
        {orders.map((order) => {
          const result = results[order.id]
          const verdict = result && !result.error ? VERDICTS[result.decision] : null
          const here = order.currentHub ? order.currentHub.city : 'Unknown'
          const title =
            result && result.decision === 'approved_with_fee' && result.fee
              ? `Approved with a ₹${result.fee.toLocaleString('en-IN')} fee`
              : verdict && verdict.title

          return (
            <section className="order" key={order.id}>
              <div className="order-head">
                <h2>Order #{order.id}</h2>
                <span className={`pill ${String(order.status).toLowerCase()}`}>{order.status}</span>
              </div>

              {result && result.path ? (
                <RouteBoard
                  stops={result.path.map(hubName)}
                  startNote="Parcel is here"
                  endNote="New delivery"
                />
              ) : (
                <RouteBoard
                  pending
                  stops={[here, order.destinationAddress]}
                  startNote="Parcel is here"
                  endNote="Delivers here"
                />
              )}

              <div className="controls">
                <select
                  aria-label={`New delivery city for order ${order.id}`}
                  value={choice[order.id] || ''}
                  onChange={(e) => setChoice({ ...choice, [order.id]: e.target.value })}
                >
                  <option value="">Change delivery to…</option>
                  {hubs.map((hub) => (
                    <option key={hub.id} value={hub.city}>
                      {hub.city}
                    </option>
                  ))}
                </select>
                <button onClick={() => requestReroute(order.id)} disabled={busyId === order.id}>
                  {busyId === order.id ? 'Checking…' : 'Request reroute'}
                </button>
              </div>

              {result && result.error && <p className="alert">{result.error}</p>}

              {verdict && (
                <div className={`verdict ${verdict.tone}`}>
                  <h3>{title}</h3>
                  <p>{result.reason}</p>

                  {result.extraKm !== undefined && (
                    <dl className="facts">
                      <div>
                        <dt>New route compared with the original</dt>
                        <dd>{describeDistance(result.extraKm)}</dd>
                      </div>
                      {result.fee !== null && result.fee !== undefined && (
                        <div>
                          <dt>Fee</dt>
                          <dd>₹{result.fee.toLocaleString('en-IN')}</dd>
                        </div>
                      )}
                    </dl>
                  )}

                  {result.originalPath && (
                    <p className="original">
                      Original route: {result.originalPath.map(hubName).join(' → ')}
                    </p>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>

      <section className="info">
        <h2>How it works</h2>
        <ol className="steps">
          <li>
            <h3>Pick a city</h3>
            <p>Choose where you want the parcel delivered instead.</p>
          </li>
          <li>
            <h3>We check the route</h3>
            <p>The system searches forward through the hub network from where your parcel is now.</p>
          </li>
          <li>
            <h3>You get a verdict</h3>
            <p>Approved, approved with a fee, or declined, with the reason.</p>
          </li>
        </ol>
      </section>

      <section className="info">
        <h2>How requests are decided</h2>
        <ul className="rules">
          <li className="ok">
            <strong>Free</strong>
            The new route is the same length as the original, or shorter.
          </li>
          <li className="fee">
            <strong>With a fee</strong>
            The new route is longer by up to {MAX_EXTRA_KM.toLocaleString('en-IN')} km. The fee is ₹{FEE_PER_KM} for each extra kilometre.
          </li>
          <li className="no">
            <strong>Declined</strong>
            The parcel has already passed that city, or the new route is more than {MAX_EXTRA_KM.toLocaleString('en-IN')} km longer.
          </li>
        </ul>
      </section>

      <footer className="about">
        <p>
          SmartReroute is a student project by Nikita Raj. The hubs and orders are simulated.
          It is built with React, Node and Express, and PostgreSQL on Neon, and hosted on
          Vercel and Render.
        </p>
        <p>
          <a href="https://github.com/nikitaraj3804-sudo/smartreroute" target="_blank" rel="noreferrer">
            View the code on GitHub
          </a>
        </p>
      </footer>
    </main>
  )
}

export default App
