// Live multi-hazard scoring from free, open data sources.
//
//   Weather (heat, lightning, rain, dryness) : Open-Meteo forecast API      — free, no key
//   River discharge (flood)                  : Open-Meteo Flood API (GloFAS) — free, no key
//   Earthquakes                              : USGS FDSN event service      — free, no key
//   Active fires (optional)                  : NASA FIRMS area API          — free key (FIRMS_MAP_KEY)
//
// Every score is 0–100 and comes with plain-language factors so people can see
// why a number is what it is. Scores are advisory only; IMD / NDMA warnings
// always take priority.

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v))
const r1 = (v) => Math.round(v * 10) / 10
const max = (arr) => (arr && arr.length ? Math.max(...arr.filter((x) => x != null)) : null)
const sum = (arr) => (arr || []).reduce((a, b) => a + (b || 0), 0)
const median = (arr) => {
  const a = (arr || []).filter((x) => x != null).sort((x, y) => x - y)
  if (!a.length) return null
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371, toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// ---------------------------------------------------------------- scoring --

// IMD declares a heatwave in the plains at 40°C+ (severe well above 45°C).
export function scoreHeat(daily) {
  const tmax = max(daily?.temperature_2m_max)
  const feels = max(daily?.apparent_temperature_max)
  if (tmax == null) return null
  const score = Math.round(clamp(((Math.max(tmax, (feels ?? tmax) - 2) - 32) / (46 - 32)) * 100))
  const factors = [`Max temperature ${r1(tmax)}°C in the next 3 days`]
  if (feels != null) factors.push(`Feels like up to ${r1(feels)}°C`)
  factors.push(tmax >= 40 ? 'At or above the IMD heatwave threshold (40°C)' : 'Below the IMD heatwave threshold (40°C)')
  return { score, factors }
}

// CAPE (storm energy) plus forecast thunderstorm hours.
export function scoreLightning(hourly) {
  const cape = max(hourly?.cape) ?? 0
  const stormHours = (hourly?.weather_code || []).filter((c) => c === 95 || c === 96 || c === 99).length
  const score = Math.round(clamp((cape / 3000) * 75 + Math.min(stormHours, 5) * 5))
  return {
    score,
    factors: [
      `Peak CAPE ${Math.round(cape)} J/kg (storms likely above ~1500)`,
      stormHours ? `${stormHours} thunderstorm hour(s) forecast` : 'No thunderstorm hours forecast',
    ],
  }
}

// Heavy rain in the next 3 days, and river discharge rising well above its recent normal.
export function scoreFlood(daily, discharge) {
  const rain3 = sum(daily?.precipitation_sum)
  const rainScore = clamp((rain3 / 150) * 100)
  const factors = [`${r1(rain3)} mm of rain forecast over 3 days`]
  let dischargeScore = 0
  const q = discharge?.daily?.river_discharge
  const times = discharge?.daily?.time
  if (q && times) {
    const today = new Date().toISOString().slice(0, 10)
    const past = q.filter((_, i) => times[i] < today)
    const future = q.filter((_, i) => times[i] >= today)
    const base = median(past)
    const peak = max(future)
    if (base != null && peak != null && base >= 1) {
      const ratio = peak / base
      dischargeScore = clamp(((ratio - 1) / 3) * 100)
      factors.push(`River discharge peak ${r1(peak)} m³/s vs ${r1(base)} m³/s recent normal (×${r1(ratio)})`)
    } else if (peak != null) {
      factors.push('Nearest modelled river is very low or dry')
    }
  }
  return { score: Math.round(Math.max(rainScore, dischargeScore)), factors }
}

// With a FIRMS key: real satellite fire detections nearby.
// Without one: a weather-based fire danger estimate (hot + dry + windy).
export function scoreFire(daily, firms) {
  const tmax = max(daily?.temperature_2m_max) ?? 25
  const rhMin = Math.min(...(daily?.relative_humidity_2m_min || [60]))
  const wind = max(daily?.wind_speed_10m_max) ?? 0
  const rain3 = sum(daily?.precipitation_sum)
  let danger = clamp(((tmax - 25) / 20) * 40) + clamp(((60 - rhMin) / 50) * 40, 0, 40) + clamp((wind / 40) * 20, 0, 20)
  if (rain3 > 10) danger *= 0.4
  const factors = [`Driest humidity ${Math.round(rhMin)}%, max wind ${r1(wind)} km/h, max ${r1(tmax)}°C`]
  if (firms) {
    factors.unshift(firms.count ? `${firms.count} satellite fire detection(s) within ${firms.radiusKm} km (last 48h)` : `No satellite fire detections within ${firms.radiusKm} km (last 48h)`)
    return { score: Math.round(clamp(firms.count * 12 + danger * 0.5)), factors, method: 'NASA FIRMS + weather' }
  }
  factors.push('Weather-based estimate (add FIRMS_MAP_KEY for satellite detections)')
  return { score: Math.round(clamp(danger)), factors, method: 'weather estimate' }
}

// Earthquakes cannot be predicted: this only reflects recent nearby activity.
export function scoreQuake(lat, lon, quakes, radiusKm = 300) {
  const near = (quakes || [])
    .map((q) => ({ ...q, km: haversineKm(lat, lon, q.lat, q.lon) }))
    .filter((q) => q.km <= radiusKm)
    .sort((a, b) => b.mag - a.mag)
  if (!near.length) return { score: 5, factors: [`No M2.5+ earthquakes within ${radiusKm} km in the last 90 days`] }
  const top = near[0]
  const score = Math.round(clamp(5 + (top.mag - 2.5) * 15 * (1 - top.km / (radiusKm * 1.5)) + near.length * 2, 5, 60))
  return {
    score,
    factors: [
      `Largest recent: M${top.mag} ${Math.round(top.km)} km away (${top.place})`,
      `${near.length} M2.5+ event(s) within ${radiusKm} km in the last 90 days`,
    ],
  }
}

// --------------------------------------------------------------- fetching --

const CACHE_MS = 15 * 60 * 1000
const cache = globalThis.__kheatLiveCache || (globalThis.__kheatLiveCache = new Map())

async function getJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'KhetAlert/1.0 (open-source early warning)' } })
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`)
    const ct = res.headers.get('content-type') || ''
    return ct.includes('json') ? res.json() : res.text()
  } finally { clearTimeout(t) }
}

const list = (v) => (Array.isArray(v) ? v : [v])

function bbox(points, padDeg) {
  const lats = points.map((p) => p.lat), lons = points.map((p) => p.lon)
  return { s: Math.min(...lats) - padDeg, n: Math.max(...lats) + padDeg, w: Math.min(...lons) - padDeg, e: Math.max(...lons) + padDeg }
}

export function parseFirmsCsv(csv) {
  const lines = String(csv || '').trim().split(/\r?\n/)
  if (lines.length < 2) return []
  const head = lines[0].split(',')
  const iLat = head.indexOf('latitude'), iLon = head.indexOf('longitude')
  if (iLat < 0 || iLon < 0) return []
  return lines.slice(1).map((l) => l.split(',')).map((c) => ({ lat: parseFloat(c[iLat]), lon: parseFloat(c[iLon]) })).filter((p) => Number.isFinite(p.lat))
}

/**
 * Live hazard scores for a list of points: [{ id, lat, lon }].
 * Makes one request per data source for the whole list, and caches for 15 minutes.
 */
export async function liveHazards(points, { firmsKey = process.env.FIRMS_MAP_KEY, fetcher = getJson } = {}) {
  const key = JSON.stringify(points.map((p) => [p.id, r1(p.lat), r1(p.lon)])) + (firmsKey ? ':firms' : '')
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return { ...hit.value, cached: true }

  const lats = points.map((p) => p.lat.toFixed(3)).join(',')
  const lons = points.map((p) => p.lon.toFixed(3)).join(',')
  const box = bbox(points, 3)
  const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10)

  const urls = {
    weather: `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&daily=temperature_2m_max,apparent_temperature_max,precipitation_sum,relative_humidity_2m_min,wind_speed_10m_max&hourly=cape,weather_code&forecast_days=3&timezone=Asia%2FKolkata`,
    flood: `https://flood-api.open-meteo.com/v1/flood?latitude=${lats}&longitude=${lons}&daily=river_discharge&past_days=60&forecast_days=7`,
    quakes: `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=${box.s}&maxlatitude=${box.n}&minlongitude=${box.w}&maxlongitude=${box.e}&starttime=${since}&minmagnitude=2.5&limit=500`,
  }
  if (firmsKey) {
    const fb = bbox(points, 0.5)
    urls.firms = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(firmsKey)}/VIIRS_SNPP_NRT/${fb.w},${fb.s},${fb.e},${fb.n}/2`
  }

  const names = Object.keys(urls)
  const settled = await Promise.allSettled(names.map((n) => fetcher(urls[n])))
  const got = Object.fromEntries(names.map((n, i) => [n, settled[i]]))
  const ok = (n) => got[n]?.status === 'fulfilled'
  if (!ok('weather')) throw new Error('Open-Meteo forecast unavailable: ' + (got.weather.reason?.message || 'unknown error'))

  const weather = list(got.weather.value)
  const flood = ok('flood') ? list(got.flood.value) : []
  const quakes = ok('quakes')
    ? (got.quakes.value.features || []).map((f) => ({ mag: f.properties.mag, place: f.properties.place, time: f.properties.time, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }))
    : null
  const fires = ok('firms') ? parseFirmsCsv(got.firms.value) : null

  const results = points.map((p, i) => {
    const w = weather[i] || {}
    const firms = fires ? { radiusKm: 25, count: fires.filter((f) => haversineKm(p.lat, p.lon, f.lat, f.lon) <= 25).length } : null
    const parts = {
      heatwave: scoreHeat(w.daily),
      lightning: scoreLightning(w.hourly),
      flood: scoreFlood(w.daily, flood[i]),
      fire: scoreFire(w.daily, firms),
      earthquake: quakes ? scoreQuake(p.lat, p.lon, quakes) : null,
    }
    const risks = {}, factors = {}
    for (const [h, v] of Object.entries(parts)) if (v) { risks[h] = v.score; factors[h] = v.factors }
    return { id: p.id, lat: p.lat, lon: p.lon, risks, factors }
  })

  const value = {
    updatedAt: new Date().toISOString(),
    points: results,
    sources: {
      'open-meteo-forecast': 'ok',
      'open-meteo-flood': ok('flood') ? 'ok' : 'unavailable',
      'usgs-earthquakes': ok('quakes') ? 'ok' : 'unavailable',
      'nasa-firms': firmsKey ? (ok('firms') ? 'ok' : 'unavailable') : 'not configured',
    },
  }
  cache.set(key, { at: Date.now(), value })
  return value
}
