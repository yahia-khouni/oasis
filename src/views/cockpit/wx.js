// Cockpit logic with no DOM: weather (Open-Meteo, cache, simulation), heatstroke risk, geo helpers.
export const CAMP = { lat: -24.73, lon: 15.29 };
const KEY = 'cockpit:wx';
const TZ_H = 2; // mission local time (Namibia, UTC+2)
const URL_WX = 'https://api.open-meteo.com/v1/forecast?latitude=-24.73&longitude=15.29'
  + '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,weather_code,soil_temperature_0cm'
  + '&hourly=temperature_2m,relative_humidity_2m,weather_code,wind_gusts_10m,uv_index'
  + '&daily=temperature_2m_max,temperature_2m_min,wind_speed_10m_max,uv_index_max,weather_code'
  + '&forecast_days=4&timezone=Africa%2FWindhoek';

// Mission-local "YYYY-MM-DDTHH:MM" for a timestamp.
export const localIso = (ms) => new Date(ms + TZ_H * 3600e3).toISOString().slice(0, 16);

function normalize(j) {
  const c = j.current, h = j.hourly, d = j.daily;
  const hours = h.time.map((time, i) => ({
    time, t: h.temperature_2m[i], rh: h.relative_humidity_2m[i],
    code: h.weather_code[i], gust: h.wind_gusts_10m[i], uv: h.uv_index ? h.uv_index[i] : 0,
  }));
  const days = d.time.map((date, i) => {
    const hs = hours.filter((x) => x.time.startsWith(date));
    return {
      date, tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i],
      rhmin: hs.length ? Math.min(...hs.map((x) => x.rh)) : null, rhmax: hs.length ? Math.max(...hs.map((x) => x.rh)) : null,
      wind: d.wind_speed_10m_max[i], uv: d.uv_index_max[i], code: d.weather_code[i],
    };
  });
  return {
    cur: {
      t: c.temperature_2m, tg: c.soil_temperature_0cm, rh: c.relative_humidity_2m,
      wind: c.wind_speed_10m, gust: c.wind_gusts_10m, dir: c.wind_direction_10m,
      uv: c.uv_index, code: c.weather_code,
    },
    days, hours,
  };
}

// Plausible Namib summer weather for any moment (labelled "simulated" in the UI).
export function simulate(now = Date.now(), peakAt = null) {
  const temp = (ms) => {
    const h = new Date(ms + TZ_H * 3600e3).getUTCHours() + new Date(ms).getUTCMinutes() / 60;
    const day = Math.floor((ms + TZ_H * 3600e3) / 864e5);
    const peak = peakAt ?? 44 + (day % 4) - 1;  // 43..46 °C (or a forced peak for the demo)
    const low = 21 + (day % 3);                 // 21..23 °C
    const x = h >= 5 && h <= 15 ? (1 - Math.cos(Math.PI * (h - 5) / 10)) / 2 : (1 + Math.cos(Math.PI * ((h - 15 + 24) % 24) / 14)) / 2;
    return { t: +(low + (peak - low) * x).toFixed(1), rh: Math.round(28 - 20 * x), day };
  };
  const start = Math.floor(now / 3600e3) * 3600e3;
  const hours = [];
  for (let i = 0; i < 96; i++) {
    const ms = start + i * 3600e3, v = temp(ms), hh = +localIso(ms).slice(11, 13);
    const storm = v.day % 3 === 1 && hh >= 16 && hh <= 18;  // a sand storm every 3rd afternoon
    hours.push({ time: localIso(ms), t: v.t, rh: v.rh, code: storm ? 95 : 0, gust: storm ? 70 : 18 + (hh % 5) * 3,
      uv: hh >= 7 && hh <= 17 ? Math.round(11 * Math.sin((hh - 6) / 12 * Math.PI)) : 0 });
  }
  const dates = [...new Set(hours.map((x) => x.time.slice(0, 10)))].slice(0, 4);
  const days = dates.map((date) => {
    const hs = hours.filter((x) => x.time.startsWith(date));
    const t = hs.map((x) => x.t), rh = hs.map((x) => x.rh);
    return { date, tmax: Math.max(...t), tmin: Math.min(...t), rhmin: Math.min(...rh), rhmax: Math.max(...rh),
      wind: Math.max(...hs.map((x) => x.gust)) * 0.6, uv: Math.max(...hs.map((x) => x.uv)), code: Math.max(...hs.map((x) => x.code)) };
  });
  const c = temp(now), h0 = hours[0];
  return {
    at: now, src: 'sim', days, hours,
    cur: { t: c.t, tg: +(c.t * 1.45).toFixed(0), rh: c.rh, wind: Math.round(h0.gust * 0.6), gust: h0.gust, dir: 230, uv: h0.uv, code: h0.code },
  };
}

// Instant first paint: last stored forecast, else simulated. No network.
export async function quickWeather(ctx) {
  const cached = await ctx.store.get(KEY).catch(() => null);
  return cached && Date.now() - cached.at < 48 * 3600e3 ? { ...cached, src: 'cache' } : simulate();
}

// Live, else last stored (with its time), else simulated. Never throws.
export async function loadWeather(ctx, force = false) {
  const cached = await ctx.store.get(KEY).catch(() => null);
  const fresh = cached && Date.now() - cached.at < 15 * 60e3;
  if (cached && fresh && !force && ctx.net.state() === 'online') return { ...cached, src: 'live' };
  if (ctx.net.state() !== 'offline') {
    try {
      // Sober (EROOM lite) version: 48 h of hourly data is enough for the verdict and the best start.
      const url = ctx.mode === 'lite' ? URL_WX + '&forecast_hours=48' : URL_WX;
      const wx = { at: Date.now(), ...normalize(await ctx.net.json(url, { timeout: 5000 })) };
      await ctx.store.set(KEY, wx).catch(() => {});
      return { ...wx, src: 'live' };
    } catch { /* offline, timeout or bad data: fall back */ }
  }
  if (cached && Date.now() - cached.at < 48 * 3600e3) return { ...cached, src: 'cache' };
  return simulate();
}

// Upcoming storm: thunderstorm codes or sand-storm gusts in the next 48 h.
export function nextStorm(wx, now = Date.now()) {
  const nowIso = localIso(now - 3600e3);
  const h = wx.hours.find((x) => x.time >= nowIso && x.time <= localIso(now + 48 * 3600e3) && (x.code >= 95 || x.gust >= 55));
  if (!h) return null;
  const ms = Date.parse(h.time + ':00Z') - TZ_H * 3600e3;
  return { time: h.time, inMin: Math.max(0, Math.round((ms - now) / 60e3)), gust: h.gust, thunder: h.code >= 95 };
}

// Heat index (NOAA Rothfusz), °C in, °C out. In dry heat we keep the air temperature as a floor.
export function heatIndex(t, rh) {
  const T = t * 9 / 5 + 32;
  let hi = 0.5 * (T + 61 + (T - 68) * 1.2 + rh * 0.094);
  if ((hi + T) / 2 >= 80) {
    hi = -42.379 + 2.04901523 * T + 10.14333127 * rh - 0.22475541 * T * rh - 0.00683783 * T * T
      - 0.05481717 * rh * rh + 0.00122874 * T * T * rh + 0.00085282 * T * rh * rh - 0.00000199 * T * T * rh * rh;
    if (rh < 13 && T <= 112) hi -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    else if (rh > 85 && T <= 87) hi += ((rh - 85) / 10) * ((87 - T) / 5);
  }
  return Math.max(t, (hi - 32) * 5 / 9);
}

// Heatstroke risk for the next outing (now and the next 6 hours).
// Returns { level 0..4, verdict 'go'|'caution'|'postpone', feels, reasons: [{key, vars}], window }
export function heatRisk(wx, vitals, now = Date.now()) {
  const nowIso = localIso(now - 3600e3), endIso = localIso(now + 6 * 3600e3);
  const next = wx.hours.filter((x) => x.time >= nowIso && x.time <= endIso);
  const pts = [{ t: wx.cur.t, rh: wx.cur.rh, uv: wx.cur.uv }, ...next];
  const feel = (p) => heatIndex(p.t, p.rh) + ((p.uv || 0) >= 8 ? 2 : 0);   // + full-sun load
  const feels = Math.max(...pts.map(feel));
  const peak = pts.find((p) => feel(p) === feels);
  const peakAt = peak && peak.time ? peak.time.slice(11, 16) : null;   // null = now
  const reasons = [];
  let level = feels < 27 ? 0 : feels < 32 ? 1 : feels < 41 ? 2 : feels < 54 ? 3 : 4;
  reasons.push(peakAt ? { key: 'rFeelsAt', vars: { t: Math.round(feels), h: peakAt } } : { key: 'rFeels', vars: { t: Math.round(feels) } });
  const v = vitals || {};
  if (v.temp >= 39) { level += 2; reasons.push({ key: 'rBody', vars: { t: v.temp } }); }
  else if (v.temp >= 38) { level += 1; reasons.push({ key: 'rBody', vars: { t: v.temp } }); }
  if (v.hydration < 60) { level += 2; reasons.push({ key: 'rHydr', vars: { n: v.hydration } }); }
  else if (v.hydration < 75) { level += 1; reasons.push({ key: 'rHydr', vars: { n: v.hydration } }); }
  if (v.alertness < 60) { level += 1; reasons.push({ key: 'rAlert', vars: { n: v.alertness } }); }
  if (v.hr > 120) { level += 1; reasons.push({ key: 'rHr', vars: { n: v.hr } }); }
  level = Math.min(4, level);
  const verdict = level <= 1 ? 'go' : level === 2 ? 'caution' : 'postpone';
  // Next cooler start within 48 h (feels-like under 32 °C) when we advise to wait.
  let window = null, backBy = null;
  if (verdict !== 'go' && feel(pts[0]) < 32) {
    // Cool now, hot later: a short outing now is possible if back before the heat.
    const hot = next.find((x) => x.time > localIso(now) && feel(x) >= 32);
    if (hot) backBy = hot.time.slice(11, 16);
  } else if (verdict !== 'go') {
    const h = wx.hours.find((x) => x.time > localIso(now) && x.time <= localIso(now + 48 * 3600e3) && feel(x) < 32);
    if (h) window = h.time;
  }
  return { level, verdict, feels, peakAt, reasons, window, backBy };
}

// Distance (km) and initial bearing (deg) between two points.
export function distBearing(a, b) {
  const r = Math.PI / 180, R = 6371;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  const km = 2 * R * Math.asin(Math.sqrt(s));
  const y = Math.sin(dLon) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos(dLon);
  return { km, deg: (Math.atan2(y, x) / r + 360) % 360 };
}
