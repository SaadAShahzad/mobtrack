// The backend stores every position on a simple 0-100 grid (x = left to right, y = top to bottom).
// This file turns a grid point into a real latitude / longitude so Google Maps can draw it.
//
// TO MOVE THE DEMO TO YOUR OWN CITY: change TOP_LEFT (the real-world spot of grid point 0,0).
// SPAN is how many degrees the whole 100 x 100 grid covers (0.03 degrees of latitude is about 3.3 km).

export const TOP_LEFT = { lat: 33.700, lng: 73.030 }   // Islamabad, Blue Area (change me)
export const SPAN = { lat: 0.030, lng: 0.036 }

export function toLatLng(x, y) {
  return {
    lat: TOP_LEFT.lat - (y / 100) * SPAN.lat,   // y grows downwards, latitude grows upwards
    lng: TOP_LEFT.lng + (x / 100) * SPAN.lng,
  }
}

export const MAP_CENTER = toLatLng(50, 50)
