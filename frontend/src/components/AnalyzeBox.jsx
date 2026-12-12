import { useState } from 'react'
import { upload } from '../api.js'

// "Count people in a photo or video": sends the file to the backend, which runs the crowd model,
// updates this mob's headcount and sends back the photo with a box around every person it found.
export default function AnalyzeBox({ mob, onDone }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function onPick(e) {
    const file = e.target.files[0]
    e.target.value = ''                       // lets you pick the same file again later
    if (!file) return
    setBusy(true)
    setError('')
    try {
      setResult(await upload(`/mobs/${mob.id}/analyze`, file))
      if (onDone) onDone()                    // reload the page data so the new headcount shows up
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <div style={{ marginTop: 10 }}>
      <label className="btn primary" style={{ display: 'block', textAlign: 'center', boxSizing: 'border-box' }}>
        {busy ? 'Counting people… (first run can take a minute)' : `Count people for Mob ${mob.label} (photo or video)`}
        <input type="file" accept="image/*,video/*" hidden disabled={busy} onChange={onPick} />
      </label>
      {error && <p className="error">{error}</p>}
      {result && (
        <div style={{ marginTop: 10 }}>
          <img src={`/api${result.annotated_url}`} alt="People found by the model" style={{ width: '100%', borderRadius: 12 }} />
          <p className="tiny">
            Model counted <b>{result.count}</b> people (was {result.previous}) · engine: {result.engine === 'yolo' ? 'YOLOv8' : 'basic OpenCV'}
          </p>
        </div>
      )}
    </div>
  )
}
