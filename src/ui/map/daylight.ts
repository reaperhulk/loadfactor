// A visual equinox, independent of the deterministic quarter clock. The
// subsolar point travels west, giving eastern cities sunrise first.
export const DAY_MS = 240_000

export function sunlight(lon: number, lat: number, elapsed: number) {
  const rad = Math.PI / 180
  const hour = (-100 - lon - 360 * ((elapsed % DAY_MS) / DAY_MS)) * rad
  const meridian = Math.cos(hour)
  return {
    x: Math.sin(hour),
    y: -Math.sin(lat * rad) * meridian,
    z: Math.cos(lat * rad) * meridian,
  }
}

// On an orthographic disc the terminator is half an ellipse. Start with
// the dark half on the left, then point the lit half toward the sun.
export function nightShape(sun: ReturnType<typeof sunlight>) {
  return {
    path: `M0 -1A1 1 0 0 0 0 1A${Math.abs(sun.z)} 1 0 0 ${sun.z > 0 ? 1 : 0} 0 -1Z`,
    rotation: `rotate(${Math.atan2(-sun.y, sun.x) * 180 / Math.PI})`,
  }
}

// Sample only when visible. The shader interpolates twilight across a broad
// band, so a half-second step moves its edge by less than 1% of the radius.
export function watchSun(paint: () => void) {
  let timer: number | undefined
  function visibility() {
    window.clearInterval(timer)
    if (document.hidden) return
    paint()
    timer = window.setInterval(paint, 500)
  }
  visibility()
  document.addEventListener('visibilitychange', visibility)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', visibility)
  }
}
