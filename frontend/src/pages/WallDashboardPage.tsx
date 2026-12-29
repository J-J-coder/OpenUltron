import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpRight, Cloud, GraduationCap, Mail, Mic, Monitor, Sun, Moon, Clock3 } from 'lucide-react';
import { runCommand } from '../lib/commands';

type Weather = { temperature: number; weathercode: number; city: string };
const weatherText = (code: number) => {
  if (code === 0) return 'Clear sky';
  if ([1, 2].includes(code)) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if ([45, 48].includes(code)) return 'Fog';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
  if ([95, 96, 99].includes(code)) return 'Thunderstorm';
  return 'Weather';
};

export function WallDashboardPage() {
  const navigate = useNavigate();
  const [now, setNow] = useState(new Date());
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherNote, setWeatherNote] = useState('Allow location to show local weather');
  const [launching, setLaunching] = useState('');
  const [wakeSupported, setWakeSupported] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Keep the dashboard awake while it is visible. Android may still require
  // the user to keep the phone plugged in and disable battery restrictions.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    let active = true;
    const request = async () => {
      const api = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (!api || document.visibilityState !== 'visible') return;
      try {
        lock = await api.request('screen');
        if (active) setWakeSupported(true);
      } catch { setWakeSupported(false); }
    };
    void request();
    const onVisible = () => { if (document.visibilityState === 'visible') void request(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      if (lock) void lock.release();
    };
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) { setWeatherNote('Location is not available on this device'); return; }
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=temperature_2m,weather_code&timezone=auto`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Weather unavailable');
        const data = await response.json();
        setWeather({ temperature: Math.round(data.current.temperature_2m), weathercode: data.current.weather_code, city: 'Local weather' });
        setWeatherNote('');
      } catch { setWeatherNote('Weather could not be loaded'); }
    }, () => setWeatherNote('Enable location for local weather'), { timeout: 10000, maximumAge: 900000 });
  }, []);

  const openApp = async (name: string) => {
    setLaunching(name);
    const result = await runCommand({ action: 'open', text: name });
    setLaunching('');
    if (!result) setWeatherNote(`Could not find ${name}. Check that it is installed.`);
  };

  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const date = now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <main className="wall-dashboard">
      <style>{`
        .wall-dashboard{height:100%;width:100%;overflow:auto;background:radial-gradient(ellipse at 18% 0%,#172b43 0%,#0a111d 46%,#070b12 100%);color:#f4f7fb;padding:clamp(18px,4vw,48px);display:flex;flex-direction:column;font-family:system-ui,sans-serif}
        .wall-top{display:flex;justify-content:space-between;align-items:center;gap:16px;color:#a8b7c9;font-size:13px;letter-spacing:.14em;text-transform:uppercase}
        .wall-brand{display:flex;align-items:center;gap:10px;font-weight:700;color:#eaf4ff}
        .wall-dot{width:8px;height:8px;border-radius:50%;background:#48dfb0;box-shadow:0 0 16px #48dfb0}
        .wall-main{flex:1;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(240px,.65fr);align-items:center;gap:clamp(20px,5vw,72px);max-width:1250px;width:100%;margin:auto}
        .wall-clock{font-size:clamp(76px,16vw,190px);font-weight:300;letter-spacing:-.085em;line-height:1;color:#f5f8fc;font-variant-numeric:tabular-nums}
        .wall-date{font-size:clamp(16px,2.1vw,25px);color:#aabbd0;margin-top:16px}
        .wall-weather{display:flex;align-items:center;gap:14px;margin-top:clamp(24px,5vh,52px);color:#d8e5f4}
        .wall-temp{font-size:34px;font-weight:500}
        .wall-side{display:grid;gap:14px}
        .wall-card{border:1px solid #ffffff18;background:#ffffff0a;border-radius:22px;padding:20px;backdrop-filter:blur(16px)}
        .wall-card-title{color:#92a7bf;font-size:12px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:12px}
        .wall-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .wall-action{min-height:84px;border:1px solid #ffffff18;background:#ffffff0b;border-radius:16px;color:#eef5fc;display:flex;align-items:center;gap:12px;padding:14px;text-align:left;font-size:14px}
        .wall-action:active{background:#ffffff20}
        .wall-action svg{color:#8edbff;flex:none}
        .wall-talk{width:100%;border:0;border-radius:17px;padding:17px;background:linear-gradient(100deg,#49b8ff,#6a8bff);color:#06111e;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;gap:10px}
        .wall-foot{display:flex;justify-content:space-between;gap:12px;color:#71849a;font-size:12px}
        @media(max-width:700px){.wall-main{grid-template-columns:1fr;align-content:center;gap:28px}.wall-clock{font-size:clamp(76px,22vw,130px)}.wall-side{grid-template-columns:1fr}.wall-dashboard{padding:20px}.wall-foot{flex-wrap:wrap}}
        @media(orientation:landscape) and (min-width:701px){.wall-main{grid-template-columns:minmax(0,1.4fr) minmax(270px,.6fr)}}
      `}</style>
      <header className="wall-top">
        <div className="wall-brand"><span className="wall-dot" /> OPENULTRON</div>
        <div>WALL DASHBOARD</div>
      </header>

      <section className="wall-main">
        <div>
          <div className="wall-clock">{time}</div>
          <div className="wall-date">{date}</div>
          <div className="wall-weather">
            <Cloud size={30} strokeWidth={1.5} />
            {weather ? <><span className="wall-temp">{weather.temperature}°</span><span>{weatherText(weather.weathercode)}<br /><small style={{ color: '#91a5bc' }}>{weather.city}</small></span></> : <span style={{ color: '#91a5bc' }}>{weatherNote || 'Loading weather…'}</span>}
          </div>
        </div>

        <div className="wall-side">
          <div className="wall-card">
            <div className="wall-card-title">Your shortcuts</div>
            <div className="wall-actions">
              <button className="wall-action" onClick={() => void openApp('Untis')} disabled={!!launching}><GraduationCap size={23}/><span>{launching === 'Untis' ? 'Opening…' : 'School timetable'}</span></button>
              <button className="wall-action" onClick={() => void openApp('Outlook')} disabled={!!launching}><Mail size={23}/><span>{launching === 'Outlook' ? 'Opening…' : 'Outlook'}</span></button>
            </div>
          </div>
          <button className="wall-talk" onClick={() => navigate('/ultron')}><Mic size={20}/> Talk to Ultron <ArrowUpRight size={18}/></button>
          <div className="wall-card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Monitor size={20} color="#8edbff" />
            <div><div style={{ fontSize: 14 }}>Always-on display</div><small style={{ color: '#91a5bc' }}>{wakeSupported ? 'Screen wake lock active while visible' : 'Use Samsung “Stay awake” while charging for best results'}</small></div>
          </div>
        </div>
      </section>

      <footer className="wall-foot">
        <span><Clock3 size={13} style={{ display: 'inline', verticalAlign: '-2px' }}/> Updates live</span>
        <span>Assistant, Untis and Outlook remain one tap away</span>
      </footer>
    </main>
  );
}
