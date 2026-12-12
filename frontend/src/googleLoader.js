// Loads the Google Maps script once and gives back a promise.
// The promise fails when there is no internet or the script is blocked, and MapView then uses the SVG map.

let promise = null

export function loadGoogleMaps(key) {
  if (!key) return Promise.reject(new Error('No Google Maps key'))
  if (window.google && window.google.maps) return Promise.resolve(window.google.maps)
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      window.__mobtrackMapsReady = () => resolve(window.google.maps)   // Google calls this when it is ready
      const s = document.createElement('script')
      s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&callback=__mobtrackMapsReady`
      s.async = true
      s.onerror = () => reject(new Error('Could not reach Google Maps (no internet?)'))
      document.head.appendChild(s)
    })
  }
  return promise
}
