/**
 * Onyx Klar Dashboard 1.8.0 – ruhige, dunkle Startseite für Home Assistant.
 * Zeigt nur, was gerade wichtig ist, dazu vier große Kacheln (Licht, Rollläden, Wärme, Musik),
 * Szenen und eine Raumklima-Seite mit Tagesverlauf (RoomMind) und Komfortanzeige.
 * Keine Abhängigkeiten. Alle Entitäten kommen aus der Dashboard-YAML.
 */
(() => {
  'use strict';
  const VERSION = '1.8.0';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = x => x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x);
  const fmt = (v, d = 1) => num(v) === null ? '–' : Number(v).toLocaleString('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d});
  const fmt0 = v => num(v) === null ? '–' : Math.round(Number(v)).toLocaleString('de-DE');
  const errText = e => e?.message || e?.body?.message || String(e);
  const safeColor = v => /^#[0-9a-fA-F]{3,8}$/.test(String(v || '')) ? String(v) : '#C9A96E';
  const hhmm = d => d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'});
  const mins = m => m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min`;
  const ago = iso => { const t = Date.parse(iso); if (!Number.isFinite(t)) return ''; const m = (Date.now() - t) / 60000; return m < 1 ? 'gerade eben' : m < 60 ? `seit ${Math.round(m)} Minuten` : `seit ${mins(m)}`; };
  const WEATHER = {'clear-night': 'klar', cloudy: 'bewölkt', exceptional: 'Unwetter', fog: 'Nebel', hail: 'Hagel', lightning: 'Gewitter', 'lightning-rainy': 'Gewitter', partlycloudy: 'teils bewölkt', pouring: 'Starkregen', rainy: 'Regen', snowy: 'Schnee', 'snowy-rainy': 'Schneeregen', sunny: 'sonnig', windy: 'windig', 'windy-variant': 'windig'};
  const WICON = {'clear-night': 'mdi:weather-night', cloudy: 'mdi:weather-cloudy', exceptional: 'mdi:alert-circle-outline', fog: 'mdi:weather-fog', hail: 'mdi:weather-hail', lightning: 'mdi:weather-lightning', 'lightning-rainy': 'mdi:weather-lightning-rainy', partlycloudy: 'mdi:weather-partly-cloudy', pouring: 'mdi:weather-pouring', rainy: 'mdi:weather-rainy', snowy: 'mdi:weather-snowy', 'snowy-rainy': 'mdi:weather-snowy-rainy', sunny: 'mdi:weather-sunny', windy: 'mdi:weather-windy', 'windy-variant': 'mdi:weather-windy-variant'};
  const wicon = (c, size = 22) => `<ha-icon icon="${esc(WICON[c] || 'mdi:weather-partly-cloudy')}" style="--mdc-icon-size:${size}px;width:${size}px;height:${size}px"></ha-icon>`;
  // Heizplan: Zeitblöcke der Zeitplan-Helfer (schedule.*), Zeiten intern in Minuten seit Mitternacht
  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const DAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const DAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const PLAN_MIN = 8, PLAN_MAX = 28, PLAN_STEP = 0.5;
  const toMin = v => { const s = String(v ?? ''); if (s.startsWith('23:59:59') || s.startsWith('24:00')) return 1440; const m = /^(\d{1,2}):(\d{2})/.exec(s); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN; };
  const fromMin = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const todayIdx = () => (new Date().getDay() + 6) % 7;
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  // Sofortanzeige der Raumklima-Seite: letzter Stand im Browser, höchstens zwei Tage alt
  const STORE_KEY = 'onyx-klar-raumklima-v1', STORE_MAX = 2 * 86400000, WARM_AGE = 15 * 60000;
  const round2 = v => num(v) === null ? null : Math.round(Number(v) * 100) / 100;
  // Kurze Hinweise zu den Standard-Wartungen von WashData, eigene Aufgaben erscheinen ohne Hinweis
  const MACHINES = [['washdata', 'Waschmaschine'], ['dishwasher', 'Spülmaschine'], ['dryer', 'Trockner']];
  const TASK_HINT = {
    descale: 'Leer mit Entkalker laufen lassen, Dosierung laut Packung.',
    filter_clean: 'Sieb herausnehmen, ausspülen und wieder fest einsetzen.',
    drum_clean: 'Leer bei hoher Temperatur laufen lassen, Dichtung auswischen.',
    lint_filter: 'Flusen vom Sieb abnehmen, bei Belag mit Wasser ausspülen.',
    condenser_clean: 'Kondensator laut Anleitung reinigen und trocknen lassen.',
    salt: 'Regeneriersalz bis zum Rand auffüllen, Verschüttetes abwischen.',
    rinse_aid: 'Klarspüler bis zur Markierung auffüllen.'
  };
  const ICON = {
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6 5h2v14H6zM20 5.5v13a1 1 0 0 1-1.5.86L9 13.5v-3l9.5-5.86A1 1 0 0 1 20 5.5z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16 5h2v14h-2zM4 5.5v13a1 1 0 0 0 1.5.86L15 13.5v-3L5.5 4.64A1 1 0 0 0 4 5.5z"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>'
  };

  const CSS = `
    :host{display:block;--acc:#C9A96E;--bg:#0E0E0F;--card:#151517;--line:#232326;--line2:#2E2E32;--tx:#EDEAE4;--mut:#9A968F;--mut2:#B3AEA5;--warm:#1E1A12;--warmline:#4A3D24;--serif:'Cormorant Garamond',Georgia,'Times New Roman',serif;--sans:Inter,'Open Sans',system-ui,sans-serif}
    *{box-sizing:border-box}
    button,input,a{font:inherit;color:inherit}
    button{cursor:pointer;-webkit-tap-highlight-color:transparent}
    button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
    .app{container-type:inline-size;min-height:100dvh;background:var(--bg);color:var(--tx);font-family:var(--sans);-webkit-font-smoothing:antialiased}
    .page{max-width:1400px;margin:0 auto;padding:40px 20px 28px;min-height:100dvh;display:flex;flex-direction:column;gap:24px}
    .serif{font-family:var(--serif);font-weight:500}
    .label{margin:0;font-size:12px;font-weight:500;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
    .muted{color:var(--mut)}
    h1,h2,p{margin:0}
    .hello h1{font-family:var(--serif);font-weight:500;font-size:46px;line-height:1}
    .hello p{margin-top:8px;font-size:14px;color:var(--mut)}
    .home-page{position:relative}
    .menu{position:absolute;top:6px;left:12px;width:36px;height:36px;display:none;place-items:center;border-radius:12px;border:0;background:transparent;color:var(--mut)}
    .menu svg{width:22px;height:22px}
    @media (max-width: 812px){.menu{display:grid}}
    .clock{display:none}
    .side{display:flex;flex-direction:column;gap:12px}
    .now{display:flex;flex-direction:column;gap:10px}
    .now .list{display:flex;flex-direction:column;gap:8px}
    @container (max-width: 899px){.note{padding:12px 16px}.note b{font-size:15px}}
    .note{border-radius:20px;padding:16px 18px;display:flex;align-items:center;gap:14px;background:var(--card);border:1px solid var(--line);text-align:left;width:100%}
    .note.hot{background:var(--warm);border-color:var(--warmline)}
    .note .dot{width:10px;height:10px;border-radius:50%;background:#5C5A55;flex-shrink:0}
    .note.hot .dot{background:var(--acc)}
    .note.calm .dot{background:#6F8F74}
    .note b{display:block;font-size:16px;font-weight:500}
    .note small{display:block;margin-top:3px;font-size:13px;color:var(--mut2)}
    .note>span:nth-child(2){flex:1;min-width:0}
    .note .go{flex-shrink:0;width:18px;height:18px;color:var(--mut);transform:rotate(-90deg)}
    .mt.due{background:var(--warm);border-color:var(--warmline)}
    .mt-top{display:flex;align-items:center;gap:12px}
    .mt-top>div{flex:1;min-width:0}
    .mt b{display:block;font-size:16px;font-weight:500}
    .mt small{display:block;margin-top:3px;font-size:13px;color:var(--mut2)}
    .mt p{font-size:13px;line-height:1.45;color:var(--mut)}
    .mt-bar{height:4px;border-radius:2px;background:#2E2E32;overflow:hidden}
    .mt-bar i{display:block;height:100%;border-radius:2px;background:#6F6B65}
    .mt.due .mt-bar i{background:var(--acc)}
    .mt button{min-height:44px;flex-shrink:0}
    .mt-do{padding:0 18px;border:0;border-radius:12px;background:var(--acc);color:#141210;font-size:14px;font-weight:500}
    .tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .tile{min-height:132px;border-radius:24px;padding:18px;display:flex;flex-direction:column;text-align:left;background:var(--card);border:1px solid var(--line);color:var(--tx)}
    .tile.on{background:var(--acc);border-color:var(--acc);color:#141210}
    .tile .k{font-size:13px;color:var(--mut)}
    .tile.on .k,.tile.on .s{color:rgba(20,18,16,.72)}
    .tile .v{margin-top:auto;font-family:var(--serif);font-weight:500;font-size:34px;line-height:1}
    .tile .v.long{font-size:26px}
    .tile .s{margin-top:6px;font-size:13px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .meal{font-size:14px;color:var(--mut)}
    .meal span{color:var(--acc)}
    .scenes{margin-top:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:10px}
    .scene{min-height:60px;border-radius:18px;background:transparent;border:1px solid var(--line2);font-size:15px;color:var(--tx);padding:0 12px}
    .scene:active,.scene.busy{border-color:var(--acc);color:var(--acc)}
    .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#2A1A16;border:1px solid #6B3A2E;color:#F2D6CF;border-radius:14px;padding:12px 16px;font-size:14px;z-index:20;max-width:90vw}
    /* Ebene von unten (Licht, Rollläden, Musik) */
    .veil{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:10;display:flex;align-items:flex-end;justify-content:center}
    .sheet{width:min(560px,100%);max-height:88dvh;overflow:auto;background:#17171A;border:1px solid #2A2A2E;border-bottom:0;border-radius:28px 28px 0 0;padding:12px 20px calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}
    .sheet:focus{outline:none}
    .grip{align-self:center;width:40px;height:4px;border-radius:2px;background:#3A3A3E}
    .sheet-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:0 4px}
    .sheet-head h2{font-family:var(--serif);font-weight:500;font-size:34px}
    .pill{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid #3A3A3E;background:transparent;font-size:14px;white-space:nowrap}
    .row{border-radius:18px;padding:14px 16px;background:var(--card);border:1px solid var(--line);display:flex;flex-direction:column;gap:12px}
    .row.on{background:#1F1C16;border-color:#3E3424}
    .row-top{display:flex;align-items:center;gap:12px;width:100%;background:none;border:0;padding:0;text-align:left;min-height:44px}
    .row-top>span:first-child{flex:1;min-width:0}
    .row-top b{display:block;font-size:15px;font-weight:500}
    .row-top small{display:block;font-size:12px;margin-top:2px;color:var(--mut)}
    .val{font-size:14px;color:#6F6B65}
    .row.on .val{color:var(--acc)}
    .switch{width:44px;height:26px;border-radius:13px;background:#3A3A3E;position:relative;flex-shrink:0}
    .switch::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#F4F1EA;transition:left .15s}
    .row.on .switch{background:var(--acc)}
    .row.on .switch::after{left:21px}
    input[type=range]{width:100%;height:28px;margin:0;background:transparent;-webkit-appearance:none;appearance:none;accent-color:var(--acc)}
    input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--acc) var(--p,50%),#2E2A22 var(--p,50%))}
    input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;margin-top:-8px;border-radius:50%;background:#F4F1EA;border:0}
    input[type=range]::-moz-range-track{height:6px;border-radius:3px;background:#2E2A22}
    input[type=range]::-moz-range-progress{height:6px;border-radius:3px;background:var(--acc)}
    input[type=range]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:#F4F1EA;border:0}
    .cover-ctl{display:flex;gap:8px;flex-shrink:0}
    .round{width:44px;height:44px;border-radius:50%;border:1px solid var(--line2);background:transparent;display:grid;place-items:center;padding:0}
    .round svg{width:18px;height:18px}
    .round.acc{background:var(--acc);border-color:var(--acc);color:#141210}
    .close{align-self:center;min-height:44px;padding:0 20px;background:none;border:0;color:var(--acc);font-size:14px}
    .media{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;padding:6px 0}
    .media img{width:min(220px,60vw);aspect-ratio:1;object-fit:cover;border-radius:20px;background:var(--card)}
    .media b{font-size:17px;font-weight:500}
    .media small{display:block;margin-top:4px;font-size:13px;color:var(--mut)}
    .media-ctl{display:flex;gap:14px;align-items:center}
    .media-ctl .round.xl{width:64px;height:64px}
    .media-ctl .round.xl svg{width:22px;height:22px}
    .vol{display:flex;align-items:center;gap:12px;width:100%}
    .vol span{font-size:13px;color:var(--mut);min-width:42px;text-align:right}
    .sheet a{color:var(--acc);font-size:14px}
    .chips{display:flex;gap:8px;flex-wrap:wrap}
    .chip{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--line2);background:transparent;font-size:14px;color:#CFCAC1;display:flex;align-items:center;gap:8px}
    .chip ha-icon{color:var(--acc)}
    .chip b{font-weight:500;color:var(--tx)}
    .meal{background:none;border:0;padding:0;text-align:left;cursor:pointer}
    .sub-h{margin:8px 4px 0;font-size:12px;font-weight:500;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
    .wx-now{display:flex;align-items:center;gap:16px;padding:0 4px}
    .wx-now ha-icon{color:var(--acc)}
    .wx-now .serif{font-size:56px;line-height:1}
    .hours{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;padding:2px 0 6px}
    .hour{min-width:0;border-radius:14px;background:var(--card);border:1px solid var(--line);padding:8px 2px;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;color:var(--mut)}
    .hour b{font-size:15px;font-weight:500;color:var(--tx)}
    .hour ha-icon{color:#CFCAC1}
    .rain{color:#8FA9C9}
    .day{display:grid;grid-template-columns:44px 30px minmax(0,1fr) auto;align-items:center;gap:10px;min-height:52px;padding:0 4px;border-bottom:1px solid #1F1F22;font-size:14px}
    .day ha-icon{color:#CFCAC1}
    .day .tmp{font-variant-numeric:tabular-nums}
    .day .tmp span{color:var(--mut)}
    .meal-row{display:flex;gap:14px;align-items:baseline;min-height:48px;padding:10px 4px;border-bottom:1px solid #1F1F22}
    .meal-row small{flex:0 0 74px;font-size:12px;color:var(--mut)}
    .meal-row.today small{color:var(--acc)}
    .meal-row b{font-family:var(--serif);font-weight:500;font-size:20px;line-height:1.15;flex:1;min-width:0}
    button.meal-row{width:100%;background:none;border:0;border-bottom:1px solid #1F1F22;text-align:left;color:var(--tx);align-items:center}
    .meal-row b.none{font-family:inherit;font-size:15px;font-weight:400;color:var(--mut)}
    .plan-hint{font-size:12px;color:var(--acc);flex-shrink:0}
    .planner{display:flex;flex-direction:column;gap:12px}
    .back{align-self:flex-start;min-height:40px;padding:0 4px;background:none;border:0;color:var(--acc);font-size:14px}
    .plan-day{margin:0 4px;font-size:26px;font-weight:500}
    .plan-now{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:16px;background:var(--card)}
    .plan-now>div{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .plan-now small{display:block;font-size:12px;color:var(--mut)}
    .plan-now b{font-family:var(--serif);font-weight:500;font-size:19px}
    .plan-now p{margin:0;font-size:12px}
    .ghost{min-height:40px;padding:0 14px;border-radius:12px;background:transparent;border:1px solid var(--line2);color:var(--tx);font-size:13px}
    .wide-btn{min-height:48px;width:100%}
    .recipes{display:flex;flex-direction:column;max-height:340px;overflow:auto}
    .recipe{display:flex;align-items:baseline;justify-content:space-between;gap:12px;min-height:50px;padding:8px 4px;background:none;border:0;border-bottom:1px solid #1F1F22;text-align:left;color:var(--tx);font-size:15px}
    .recipe b{font-weight:500}
    .recipe small{color:var(--mut);font-size:12px;flex-shrink:0}
    button:disabled{opacity:.5}
    .lists{display:flex;gap:8px;flex-wrap:wrap}
    .add{display:flex;gap:8px}
    .add input{flex:1;min-width:0;min-height:48px;border-radius:14px;border:1px solid var(--line2);background:var(--card);color:var(--tx);padding:0 14px;font-size:16px}
    .add button{min-height:48px;padding:0 18px;border-radius:14px;border:0;background:var(--acc);color:#141210;font-weight:500}
    .item{display:flex;align-items:center;gap:14px;width:100%;min-height:52px;padding:6px 4px;background:none;border:0;border-bottom:1px solid #1F1F22;text-align:left;font-size:15px}
    .item .box{width:24px;height:24px;border-radius:8px;border:1.5px solid #5C5A55;flex-shrink:0;display:grid;place-items:center}
    .item.done{color:var(--mut);text-decoration:line-through}
    .item.done .box{background:var(--acc);border-color:var(--acc);color:#141210}
    .item .box svg{width:14px;height:14px}
    .item small{display:block;font-size:12px;color:var(--mut);text-decoration:none}
    /* Raumklima */
    .back{align-self:flex-start;min-height:44px;display:flex;align-items:center;gap:6px;background:none;border:0;padding:0;color:var(--acc);font-size:15px}
    .klima{display:flex;flex-direction:column;gap:16px}
    .rooms{display:flex;gap:8px;overflow-x:auto;margin:0 -20px;padding:0 20px;scrollbar-width:none}
    .rooms::-webkit-scrollbar{display:none}
    .room{min-height:44px;padding:0 16px;border-radius:999px;white-space:nowrap;font-size:14px;background:transparent;color:#CFCAC1;border:1px solid var(--line2);display:flex;align-items:center;gap:8px}
    .room.sel{background:var(--tx);color:var(--bg);border-color:var(--tx)}
    .room i{width:7px;height:7px;border-radius:50%;background:var(--acc);font-style:normal}
    .room .rt,.room .rs{display:none}
    .big{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 16px;padding:0 4px}
    .big .t{font-family:var(--serif);font-weight:500;font-size:72px;line-height:.9}
    .big .sub{margin-top:8px;font-size:14px;color:var(--mut)}
    .big .sub b{color:#CFCAC1;font-weight:400}
    .setp{display:flex;align-items:center;gap:8px;margin-left:auto}
    .setp .round{width:48px;height:48px;font-size:22px}
    .setp .round.acc{border:0}
    .setp .sv{font-family:var(--serif);font-size:28px;min-width:64px;text-align:center}
    .override{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;color:var(--mut2);padding:0 4px}
    .override button{min-height:40px}
    .mode{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:0 4px}
    .mode-now{margin:0;display:flex;align-items:center;gap:10px;font-size:13px;color:var(--mut2)}
    .mode-now b{font-weight:500;color:var(--tx)}
    .mode-now i{width:8px;height:8px;border-radius:50%;background:#5C5A55;flex-shrink:0}
    .mode-now i.on{background:var(--acc)}
    .mode .ranges{flex-wrap:wrap}
    .card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px 14px 12px}
    .card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0 4px 10px}
    .ranges{display:flex;gap:6px}
    .range{min-height:36px;padding:0 14px;border-radius:999px;font-size:13px;background:transparent;color:#CFCAC1;border:1px solid var(--line2)}
    .range.sel{background:var(--tx);color:var(--bg);border-color:var(--tx)}
    .chart{position:relative}
    .chart svg{display:block;width:100%;height:auto;overflow:visible}
    .legend{display:flex;flex-wrap:wrap;gap:6px 14px;padding:10px 4px 0;font-size:11px;color:var(--mut)}
    .legend span{display:flex;align-items:center;gap:6px}
    .legend i{display:inline-block;width:14px;height:2px;font-style:normal}
    .readout{min-height:18px;padding:6px 4px 0;font-size:12px;color:var(--mut2)}
    .empty{padding:40px 10px;text-align:center;font-size:14px;color:var(--mut)}
    .lower{display:flex;flex-direction:column;gap:16px}
    .comfort{display:flex;gap:18px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px 18px}
    .ring{width:132px;height:132px;border-radius:50%;border:1px solid var(--line2);position:relative;flex-shrink:0}
    .ring .zone{position:absolute;inset:40px;border-radius:50%;background:color-mix(in srgb,var(--acc) 14%,transparent);border:1px solid color-mix(in srgb,var(--acc) 45%,transparent)}
    .ring .ball{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--acc);box-shadow:0 0 0 5px color-mix(in srgb,var(--acc) 22%,transparent);transition:left .4s,top .4s}
    .ring em{position:absolute;font-style:normal;font-size:9px;color:#8C8880}
    .comfort .serif{font-size:30px;line-height:1;margin-top:6px}
    .comfort p.d{margin-top:6px;font-size:13px;line-height:1.4;color:var(--mut2)}
    .stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px 18px}
    .stats small{display:block;font-size:12px;color:var(--mut)}
    .stats b{display:block;margin-top:4px;font-size:17px;font-weight:400}
    .err{font-size:13px;color:#E0A493;padding:0 4px}
    /* Heizplan */
    .hp-card{display:flex;flex-direction:column;gap:10px;padding:16px 18px}
    .hp-card .card-head{padding:0}
    .hp-now{font-size:14px;color:var(--mut2)}
    .hp-now b{font-weight:500;color:var(--tx)}
    .hp-bar{display:block;position:relative;height:34px;border-radius:10px;overflow:hidden;background:#222226}
    .hp-seg{position:absolute;top:0;bottom:0;display:grid;place-items:center;overflow:hidden;border-radius:6px;font-size:12px;font-weight:500;font-variant-numeric:tabular-nums;color:var(--tx);box-shadow:inset 0 0 0 1px #17171A}
    .hp-seg.dark{color:#141210}
    .hp-mark{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--tx)}
    .hp-ticks{display:flex;justify-content:space-between;font-size:11px;color:var(--mut);font-variant-numeric:tabular-nums}
    .hp-week .hp-ticks{padding:0 4px 4px 48px}
    .hp-day{display:grid;grid-template-columns:32px minmax(0,1fr);align-items:center;gap:12px;width:100%;min-height:50px;padding:0 4px;background:none;border:0;text-align:left;font-size:14px;color:var(--mut)}
    .hp-day.today{color:var(--acc);font-weight:500}
    .hp-hint{padding:0 4px;font-size:13px;line-height:1.45;color:var(--mut)}
    .hp-edit{display:flex;flex-direction:column;gap:12px}
    .hp-block{display:flex;flex-direction:column;gap:12px;padding:14px 16px;border-radius:18px;background:var(--card);border:1px solid var(--line)}
    .hp-times{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--mut)}
    .hp-times input{min-width:0;flex:1;min-height:44px;padding:0 10px;border-radius:12px;border:1px solid var(--line2);background:var(--bg);color:var(--tx);font-size:16px;color-scheme:dark}
    .hp-temp{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:14px;color:var(--mut)}
    .hp-temp div{display:flex;align-items:center;gap:8px}
    .hp-temp .sv{font-family:var(--serif);font-size:26px;min-width:84px;text-align:center;color:var(--tx)}
    .hp-temp .round{font-size:20px}
    .hp-also{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
    .hp-also .range{min-height:44px;padding:0}
    .hp-also .range:disabled{opacity:1;border-color:var(--acc);color:var(--acc);cursor:default}
    .hp-foot{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .hp-foot button{min-height:48px;font-size:15px}
    .hp-save{border:0;border-radius:12px;background:var(--acc);color:#141210;font-weight:500}
    .err:empty{display:none}
    /* Tablet und PC */
    @container (min-width: 900px){
      .page{padding:56px;display:grid;grid-template-columns:360px minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:56px;row-gap:28px}
      .side{grid-row:1 / span 3;display:flex;flex-direction:column;gap:20px}
      .clock{display:block;font-family:var(--serif);font-size:120px;line-height:.85}
      .hello h1{font-size:44px}
      .hello p{font-size:16px}
      .meal{padding:0;font-size:15px}
      .scenes{grid-template-columns:1fr;margin-top:auto}
      .scene{min-height:64px;text-align:left;padding:0 22px;font-size:17px}
      .now .list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      .note{padding:20px 22px}
      .note b{font-size:18px}
      .note small{font-size:14px}
      .tiles{flex:1;grid-template-rows:repeat(2,minmax(150px,1fr));gap:14px}
      .tile{border-radius:28px;padding:26px 28px}
      .tile .k,.tile .s{font-size:15px}
      .tile .v,.tile .v.long{font-size:56px}
      .klima-page{grid-template-columns:300px minmax(0,1fr);column-gap:40px;padding:40px 56px}
      .klima-page .side{gap:8px}
      .klima-page .side h1{font-family:var(--serif);font-weight:500;font-size:40px;margin:0 0 14px}
      .rooms{flex-direction:column;overflow:visible;margin:0;padding:0;gap:8px}
      .room{min-height:76px;border-radius:20px;padding:0 20px;white-space:normal;text-align:left;background:var(--card);border-color:var(--line);color:var(--tx);justify-content:space-between}
      .room.sel{background:var(--warm);border-color:var(--warmline);color:var(--tx)}
      .room .rn{flex:1}
      .room .rn b{display:block;font-size:16px;font-weight:500}
      .room .rs{display:block;margin-top:3px;font-size:13px;color:var(--mut)}
      .room .rs.w{color:var(--acc)}
      .room .rt{display:block;font-family:var(--serif);font-size:32px}
      .room i{display:none}
      .big .t{font-size:84px}
      .lower{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:14px}
      .ring{width:140px;height:140px}
      .ring .zone{inset:42px}
    }
  `;

  class OnyxKlarDashboard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode: 'open'});
      this._view = 'home';
      this._sheet = null;
      this._room = 0;
      this._range = '24h';
      this._rm = {};        // RoomMind-Verlauf je Bereich|Zeitraum
      this._out = {};       // Außentemperatur-Verlauf je Zeitraum
      this._busy = {};
      this._target = {};    // gewünschte Solltemperatur, bevor RoomMind sie bestätigt
      this._meal = null;
      this._mealAt = 0;
      this._sig = '';
      this._dragging = false;
      this._fc = null; this._week = null; this._todo = {}; this._list = 0; this._draft = '';
      this._rmRooms = null; this._rmRoomsAt = 0; this._mode = {};  // RoomMind-Raumdaten (Eco/Komfort), gewählter Modus
      this._plans = {}; this._planIds = {}; this._plansAt = 0; this._plansErr = '';  // Heizpläne je schedule-Entität
      this._hp = null;      // offener Tag im Heizplan {idx, orig, blocks, also, dirty, busy, err}
      this._maint = null;   // offene Wartungsansicht {k, order, done, busy, err}
      this._plan = null;    // offener Essensplaner {day, q, note, results, busy, err}
    }

    setConfig(cfg) {
      if (!cfg || !Array.isArray(cfg.rooms) || !cfg.rooms.length) throw new Error('Onyx Klar: Bitte mindestens einen Raum unter rooms: eintragen.');
      this._cfg = cfg;
      this._accent = safeColor(cfg.accent);
      if (cfg.load_fonts !== false) this._fonts();
      this._restore();
      this._render();
    }

    set hass(h) {
      this._hass = h;
      this._warmSoon();
      const sig = this._signature();
      if (sig === this._sig || this._dragging || this._hp) return;  // beim Bearbeiten des Heizplans nicht neu zeichnen, sonst schließt die Uhrzeitauswahl
      this._sig = sig;
      if (this._sheet === 'shopping') { const l = this._lists()[this._list]; if (l) void this._loadTodo(l.entity); }
      this._render();
      if (Date.now() - this._mealAt > 30 * 60000) void this._loadMeal();
      if (this._cfg.waste && Date.now() - (this._wasteAt || 0) > 30 * 60000) void this._loadWaste();
    }

    getCardSize() { return 12; }

    connectedCallback() {
      this._tick = setInterval(() => { if (!this._dragging && !this._sheet) this._render(); }, 30000);
      this.shadowRoot.addEventListener('click', e => this._click(e));
      this.shadowRoot.addEventListener('input', e => this._input(e));
      this.shadowRoot.addEventListener('change', e => this._change(e));
      this.shadowRoot.addEventListener('submit', e => { e.preventDefault(); const f = e.target.dataset.f; if (f === 'plan-q') void this._planSearch(); else if (f === 'plan-note') void this._planSave({note: true}); else void this._addTodo(); });
      this.shadowRoot.addEventListener('pointerdown', e => { if (e.target.matches?.('input[type=range]')) this._dragging = true; this._chartHover(e); });
      const release = () => setTimeout(() => { if (!this._dragging) return; this._dragging = false; const sig = this._signature(); if (sig !== this._sig) { this._sig = sig; this._render(); } }, 400);
      this.shadowRoot.addEventListener('pointerup', release);
      this.shadowRoot.addEventListener('pointercancel', release);
      this.shadowRoot.addEventListener('pointermove', e => this._chartHover(e));
      this._keys = e => { if (e.key === 'Escape' && this._sheet) { if (this._hp?.busy) return; if (this._hp) this._hp = null; else if (this._plan) this._plan = null; else this._sheet = null; this._render(); } };
      window.addEventListener('keydown', this._keys);
    }

    disconnectedCallback() {
      clearInterval(this._tick);
      clearInterval(this._rmTimer);
      clearTimeout(this._warmT); this._warmT = 0;
      window.removeEventListener('keydown', this._keys);
    }

    _fonts() {
      if (document.getElementById('onyx-klar-fonts')) return;
      const l = document.createElement('link');
      l.id = 'onyx-klar-fonts';
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Inter:wght@400;500;600&display=swap';
      document.head.appendChild(l);
    }

    // ---------- Daten ----------
    _st(id) { return id ? this._hass?.states?.[id] : undefined; }
    _on(id) { const s = this._st(id)?.state; return s === 'on' || s === 'open' || s === 'playing'; }
    _entities() {
      const c = this._cfg || {}, ids = [];
      for (const r of c.rooms || []) { ids.push(r.temperature, r.humidity, r.climate); (r.windows || []).forEach(w => ids.push(w.entity)); (r.covers || []).forEach(x => ids.push(x.entity)); }
      (c.lights || []).forEach(l => ids.push(l.entity));
      for (const k of ['washdata', 'dishwasher', 'dryer']) if (c[k]) ids.push(c[k].running, c[k].state, c[k].remaining, c[k].maintenance);
      ids.push(c.music?.entity, c.weather, c.outdoor_temperature, c.vacuum);
      (c.shopping_lists || []).forEach(l => ids.push(l.entity));
      (c.alerts || []).forEach(x => ids.push(x.entity));
      (c.plants || []).forEach(x => ids.push(x.entity));
      return ids.filter(Boolean);
    }
    _signature() {
      if (!this._hass) return '';
      return this._entities().map(id => { const s = this._st(id); if (!s) return '-'; const a = s.attributes || {}; return s.state + '|' + (a.brightness ?? '') + '|' + (a.current_position ?? '') + '|' + (a.temperature ?? '') + '|' + (a.hvac_action ?? '') + '|' + (a.volume_level ?? '') + '|' + (a.media_title ?? '') + '|' + (a.tasks ? JSON.stringify(a.tasks) : ''); }).join(';');
    }
    _lights() { return (this._cfg.lights || []).filter(l => this._st(l.entity)).map(l => ({...l, room: l.room || (this._cfg.rooms || []).find(r => r.id === l.area)?.name || ''})); }
    _covers() { return (this._cfg.rooms || []).flatMap(r => (r.covers || []).map(c => ({...c, room: r.name}))).filter(c => this._st(c.entity)); }
    _area(r) { return String(r.roommind_area || r.climate?.replace(/^climate\.roommind_/, '').replace(/_override$/, '') || r.id || ''); }
    _roomTemp(r) { return num(this._st(r.temperature)?.state) ?? num(this._st(r.climate)?.attributes?.current_temperature); }
    _roomHum(r) { return num(this._st(r.humidity)?.state) ?? num(this._st(r.climate)?.attributes?.current_humidity); }
    _outdoor() { return num(this._st(this._cfg.outdoor_temperature)?.state) ?? num(this._st(this._cfg.weather)?.attributes?.temperature); }
    _openWindows(r) { return (r.windows || []).filter(w => this._on(w.entity)); }

    // "Heute Abend gibt es …" nur bis meal_until (Standard 20:30)
    _mealVisible() {
      const [h, m] = String(this._cfg.meal_until || '20:30').split(':').map(Number), now = new Date();
      return now.getHours() * 60 + now.getMinutes() < (h || 0) * 60 + (m || 0);
    }
    _hm(v, d) { const [h, m] = String(v || d).split(':').map(Number); return (h || 0) * 60 + (m || 0); }
    // Müllabfuhr aus einem Kalender (z. B. Waste Collection Schedule / MyMüll): ganztägige Termine
    async _loadWaste() {
      const w = this._cfg.waste, id = w?.calendar;
      this._wasteAt = Date.now();
      if (!id || !this._hass?.callWS) return;
      try {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const end = new Date(start); end.setDate(end.getDate() + 2);
        const r = await this._svc('calendar', 'get_events', {entity_id: id}, {start_date_time: start.toISOString(), end_date_time: end.toISOString()});
        const ev = (r?.[id]?.events || []).map(e => { const st = String(e.start || ''); return {day: /^\d{4}-\d{2}-\d{2}$/.test(st) ? st : this._dayKey(new Date(st)), what: String(e.summary || '').trim()}; }).filter(e => e.what && !(w.ignore || []).includes(e.what));
        const sig = JSON.stringify(ev);
        if (sig !== JSON.stringify(this._waste)) { this._waste = ev; this._render(); }
      } catch (e) { console.debug('Onyx Klar Müll', e); }
    }
    _wasteNote() {
      const w = this._cfg.waste; if (!w || !this._waste?.length) return null;
      const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
      const today = this._dayKey(now), t = new Date(now); t.setDate(t.getDate() + 1);
      const tomorrow = this._dayKey(t);
      const names = day => [...new Set(this._waste.filter(e => e.day === day).map(e => e.what))].join(', ');
      if (mins >= this._hm(w.evening_from, '16:00')) { const n = names(tomorrow); if (n) return {hot: true, title: 'Mülltonnen rausstellen', sub: `Morgen wird abgeholt: ${n}`}; }
      if (mins < this._hm(w.morning_until, '09:00')) { const n = names(today); if (n) return {hot: true, title: 'Heute ist Müllabfuhr', sub: `${n}, falls noch nicht draußen`}; }
      return null;
    }

    _important() {
      const out = [], c = this._cfg;
      const waste = this._wasteNote(); if (waste) out.push(waste);
      for (const r of c.rooms) {
        for (const w of this._openWindows(r)) {
          const paused = this._st(r.climate)?.attributes?.window_open;
          out.push({hot: true, title: `${w.name || 'Fenster'} offen`, sub: [ago(this._st(w.entity)?.last_changed), paused ? 'Heizung pausiert' : ''].filter(Boolean).join(' · ')});
        }
      }
      for (const [k, name] of MACHINES) {
        const m = c[k]; if (!m) continue;
        const state = this._st(m.state)?.state, running = this._on(m.running);
        if (running) {
          const rem = num(this._st(m.remaining)?.state);
          out.push({title: name, sub: rem !== null && rem > 0 ? `fertig um ${hhmm(new Date(Date.now() + rem * 60000))} (noch ${mins(rem)})` : 'läuft'});
        } else if (state === 'finished' || state === 'anti_wrinkle') {
          out.push({hot: true, title: `${name} ist fertig`, sub: ago(this._st(m.state)?.last_changed)});
        }
        if (this._on(m.maintenance)) {
          const due = this._tasks(k).filter(t => t.due);
          out.push({act: 'maint', key: k, title: due.length === 1 ? `${name}: ${due[0].name}` : due.length ? `${name}: ${due.length} Wartungen fällig` : `${name}: Wartung fällig`, sub: due.length > 1 ? due.map(t => t.name).join(', ') : due.length ? 'Wartung fällig' : 'Pflegeprogramm oder Reinigung'});
        }
      }
      // Pflanzen (plant-Integration): nur Gießen melden, Licht ist im Winter dauerhaft knapp.
      for (const pl of c.plants || []) {
        const a = this._st(pl.entity)?.attributes || {};
        if (String(a.moisture_status).toLowerCase() === 'low') { const pr = (a.problems || []).find(x => x.sensor_type === 'moisture'); out.push({title: `${pl.name || a.friendly_name || 'Pflanze'} gießen`, sub: pr?.current ? `Erde nur noch ${fmt0(pr.current)} % feucht` : 'Erde ist zu trocken'}); }
      }
      // Frei konfigurierbare Hinweise: erscheinen, wenn die Entität den Zustand "state" hat.
      for (const al of c.alerts || []) {
        const st = this._st(al.entity);
        if (st && String(st.state) === String(al.state ?? 'on')) out.push({hot: !!al.hot, title: al.title || al.name || st.attributes?.friendly_name || al.entity, sub: al.sub || ago(st.last_changed)});
      }
      const vac = this._st(c.vacuum);
      if (vac && vac.state === 'error') out.push({hot: true, title: 'Robi braucht Hilfe', sub: 'Saugroboter meldet einen Fehler'});
      else if (vac && vac.state === 'cleaning') out.push({title: 'Robi saugt gerade', sub: ''});
      return out;
    }

    // ---------- Wartungen (WashData: Attribut "tasks" am Sensor "Wartung fällig") ----------
    _tasks(k) { const t = this._st(this._cfg[k]?.maintenance)?.attributes?.tasks; return (Array.isArray(t) ? t : []).filter(x => x?.id).map(x => ({...x, id: String(x.id), name: String(x.name || x.id)})); }
    _maintOpen(k) {
      if (!this._cfg[k]?.maintenance) return;
      // Reihenfolge beim Öffnen festhalten, damit eine abgehakte Aufgabe nicht unter dem Finger wegspringt
      const order = this._tasks(k).sort((a, b) => !!b.due - !!a.due).map(t => t.id);
      this._maint = {k, order, done: {}, busy: '', err: ''};
      this._sheet = 'maintenance'; this._render(); this.shadowRoot.querySelector('.sheet')?.focus();
    }
    async _maintLog(entry) {
      if (!entry) return null;
      try { const r = await this._hass.callWS({type: 'ha_washdata/get_maintenance_log', entry_id: entry}); return Array.isArray(r?.log) ? r.log : null; }
      catch (e) { console.debug('Onyx Klar Wartung', e); return null; }
    }
    async _maintDone(id) {
      const m = this._maint; if (!m || m.busy || m.done[id]) return;
      const device = this._hass.entities?.[this._cfg[m.k].maintenance]?.device_id, dev = this._hass.devices?.[device];
      const entry = dev?.primary_config_entry || dev?.config_entries?.[0];
      m.busy = id; m.err = ''; this._render();
      try {
        if (!device) throw new Error('Das Gerät zur Wartung wurde nicht gefunden.');
        const before = await this._maintLog(entry);
        await this._svc('ha_washdata', 'mark_maintenance_done', undefined, {device_id: device, task_id: id}, false);
        m.done[id] = {};
        // Nur der eben angelegte Protokolleintrag darf zurückgenommen werden, sonst kein "Rückgängig" anbieten
        const after = before && await this._maintLog(entry), fresh = (after || []).filter(x => x.event_type === id && !before.some(o => o.id === x.id));
        if (fresh.length === 1) m.done[id] = {entry, event: fresh[0].id};
      } catch (e) { m.err = 'Nicht abgehakt: ' + errText(e); }
      finally { m.busy = ''; this._render(); }
    }
    async _maintUndo(id) {
      const m = this._maint, d = m?.done[id]; if (!d?.event || m.busy) return;
      m.busy = id; m.err = ''; this._render();
      try { await this._hass.callWS({type: 'ha_washdata/delete_maintenance_event', entry_id: d.entry, event_id: d.event}); delete m.done[id]; }
      catch (e) { m.err = 'Nicht rückgängig gemacht: ' + errText(e); }
      finally { m.busy = ''; this._render(); }
    }
    _maintBody() {
      const m = this._maint, tasks = this._tasks(m.k), pos = t => { const i = m.order.indexOf(t.id); return i < 0 ? 999 : i; };
      if (!tasks.length) return '<p class="empty">Keine Einzelheiten zu dieser Wartung verfügbar</p>';
      const days = d => d === 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${fmt0(d)} Tagen`;
      return tasks.sort((a, b) => pos(a) - pos(b)).map(t => {
        const done = m.done[t.id], busy = m.busy === t.id, dis = m.busy ? 'disabled' : '', due = t.due && !done;
        const c = num(t.cycles_since), ci = num(t.cycles_interval), d = num(t.days_since), di = num(t.days_interval);
        const pct = Math.min(100, Math.max(ci > 0 ? (c || 0) / ci : 0, di > 0 ? (d || 0) / di : 0) * 100);
        const info = [ci > 0 && c !== null ? `${fmt0(c)} Läufe seit der letzten Wartung, fällig nach ${fmt0(ci)}` : '', di > 0 ? `fällig alle ${fmt0(di)} Tage` : '', d !== null ? `zuletzt ${days(d)}` : ''].filter(Boolean).join(' · ');
        const btn = done ? (done.event ? `<button class="ghost" data-act="maint-undo" data-id="${esc(t.id)}" ${dis}>${busy ? 'Moment …' : 'Rückgängig'}</button>` : '')
          : `<button class="${due ? 'mt-do' : 'ghost'}" data-act="maint-done" data-id="${esc(t.id)}" aria-label="${esc(t.name)} als erledigt abhaken" ${dis}>${busy ? 'Moment …' : 'Erledigt'}</button>`;
        return `<div class="row mt ${due ? 'due' : ''}"><div class="mt-top"><div><b>${esc(t.name)}</b><small>${done ? '✓ Als erledigt eingetragen' : due ? 'Jetzt fällig' : 'Noch nicht fällig'}</small></div>${btn}</div>
          ${done ? '' : `<div class="mt-bar" aria-hidden="true"><i style="width:${pct.toFixed(0)}%"></i></div>${info ? `<p>${esc(info)}</p>` : ''}${due && TASK_HINT[t.id] ? `<p>${esc(TASK_HINT[t.id])}</p>` : ''}`}</div>`;
      }).join('') + (m.err ? `<p class="err" role="alert">${esc(m.err)}</p>` : '');
    }

    async _loadMeal() {
      const id = this._cfg?.meal_calendar;
      this._mealAt = Date.now();
      if (!this._hass?.callWS) return;
      if (this._cfg.mealie !== false && await this._mealieId()) {
        try {
          const r = await this._mealie('get_mealplan', {start_date: this._dayKey(new Date()), end_date: this._dayKey(new Date())});
          if (Array.isArray(r?.mealplan)) {
            const m = r.mealplan.filter(x => !x.entry_type || x.entry_type === 'dinner').map(x => String(x.recipe?.name || x.title || '')).filter(Boolean);
            const meal = m.length ? m.join(' · ') : null;
            if (meal !== this._meal) { this._meal = meal; this._render(); }
            return;
          }
        } catch (e) { console.debug('Onyx Klar Mealie', e); }
      }
      if (!id) return;
      try {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const end = new Date(start); end.setDate(end.getDate() + 1);
        const r = await this._hass.callWS({type: 'call_service', domain: 'calendar', service: 'get_events', target: {entity_id: id}, service_data: {start_date_time: start.toISOString(), end_date_time: end.toISOString()}, return_response: true});
        const ev = (r?.response || r)?.[id]?.events || [];
        const meal = ev[0]?.summary ? String(ev[0].summary) : null;
        if (meal !== this._meal) { this._meal = meal; this._render(); }
      } catch (e) { console.debug('Onyx Klar Abendessen', e); }
    }

    _lists() { return (this._cfg.shopping_lists || []).filter(l => this._st(l.entity)); }
    _openCount() { return this._lists().reduce((a, l) => a + (num(this._st(l.entity)?.state) || 0), 0); }
    // resp=false für Aktionen ohne Rückgabe (todo.add_item/update_item, mealie.delete_mealplan), sonst lehnt HA den Aufruf ab
    async _svc(domain, service, target, data = {}, resp = true) {
      const r = await this._hass.callWS({type: 'call_service', domain, service, target, service_data: data, ...(resp ? {return_response: true} : {})});
      return r?.response || r;
    }
    async _loadForecast() {
      const id = this._cfg.weather; if (!id || !this._hass?.callWS || this._busy.fc) return;
      if (this._fc && Date.now() - this._fc.at < 15 * 60000) return;
      this._busy.fc = true; this._render();
      try {
        const [h, d] = await Promise.all(['hourly', 'daily'].map(type => this._svc('weather', 'get_forecasts', {entity_id: id}, {type}).then(r => r?.[id]?.forecast || []).catch(() => [])));
        this._fc = {at: Date.now(), hourly: h, daily: d};
      } finally { delete this._busy.fc; this._render(); }
    }
    _dayKey(d) { return d.toLocaleDateString('sv-SE'); }
    async _mealieId() {
      const own = String(this._cfg.mealie_config_entry_id || '').trim();
      if (own) return own;
      if (this._mealieEntry !== undefined) return this._mealieEntry;
      try {
        const r = await this._hass.callWS({type: 'config_entries/get', domain: 'mealie'});
        const ok = (Array.isArray(r) ? r : []).filter(x => x?.entry_id && x.state !== 'not_loaded');
        this._mealieEntry = ok.length === 1 ? ok[0].entry_id : null;
      } catch (_) { this._mealieEntry = null; }
      return this._mealieEntry;
    }
    async _mealie(service, data = {}) {
      const id = await this._mealieId();
      if (!id) throw new Error('Mealie-Integration nicht gefunden (mealie_config_entry_id in der YAML eintragen).');
      return this._svc('mealie', service, undefined, {config_entry_id: id, ...data}, service !== 'delete_mealplan');
    }
    async _loadWeek(force = false) {
      if (!this._hass?.callWS || this._busy.week) return;
      if (!force && this._week && Date.now() - this._week.at < 10 * 60000) return;
      this._busy.week = true;
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setDate(end.getDate() + 6);
      try {
        let events = null, fromMealie = false;
        if (this._cfg.mealie !== false && await this._mealieId()) {
          try {
            const r = await this._mealie('get_mealplan', {start_date: this._dayKey(start), end_date: this._dayKey(end)});
            const plan = Array.isArray(r?.mealplan) ? r.mealplan : null;
            if (plan) fromMealie = true;
            if (plan) events = plan.filter(m => !m.entry_type || m.entry_type === 'dinner').map(m => ({id: m.mealplan_id, day: String(m.mealplan_date || '').slice(0, 10), summary: String(m.recipe?.name || m.title || ''), recipe: m.recipe?.recipe_id || m.recipe?.id || ''}));
          } catch (e) { console.debug('Onyx Klar Mealie-Essensplan', e); }
        }
        if (!events && this._cfg.meal_calendar) {
          const id = this._cfg.meal_calendar, e2 = new Date(end); e2.setDate(e2.getDate() + 1);
          const r = await this._svc('calendar', 'get_events', {entity_id: id}, {start_date_time: start.toISOString(), end_date_time: e2.toISOString()});
          events = (r?.[id]?.events || []).map(e => { const st = String(e.start || ''); return {day: /^\d{4}-\d{2}-\d{2}$/.test(st) ? st : this._dayKey(new Date(st)), summary: String(e.summary || '')}; });
        }
        this._week = {at: Date.now(), events: events || [], ids: fromMealie};
        const today = this._week.events.filter(e => e.day === this._dayKey(start)).map(e => e.summary).filter(Boolean).join(' · ') || null;
        if (events && today !== this._meal) this._meal = today;
      } catch (e) { this._week = {at: Date.now(), events: this._week?.events || [], err: errText(e)}; }
      finally { delete this._busy.week; this._render(); }
    }

    // ---------- Essen planen (über die Mealie-Integration) ----------
    _planOpen(day) {
      this._plan = {day, q: '', note: '', results: null, busy: '', err: ''};
      this._render();
      const sh = this.shadowRoot.querySelector('.sheet'); if (sh) sh.scrollTop = 0;
      void this._planSearch();
    }
    async _planSearch() {
      const p = this._plan; if (!p || p.busy) return;
      p.busy = 'search'; p.err = ''; this._render();
      try {
        const terms = p.q.trim();
        const r = await this._mealie('get_recipes', {...(terms ? {search_terms: terms} : {}), result_limit: 20});
        const raw = r?.recipes?.items || r?.recipes || r?.items || [];
        if (this._plan !== p) return;
        p.results = (Array.isArray(raw) ? raw : []).map(x => ({id: String(x.recipe_id || x.id || x.slug || ''), name: String(x.name || x.slug || ''), mins: num(x.total_time_seconds) ? Math.round(x.total_time_seconds / 60) : null})).filter(x => x.id && x.name);
        if (!p.results.length) p.err = terms ? `Kein Rezept zu „${terms}“ gefunden. Du kannst es unten frei eintragen.` : 'Keine Rezepte in Mealie gefunden.';
      } catch (e) { if (this._plan === p) { p.results = []; p.err = 'Rezeptsuche: ' + errText(e); } }
      finally { if (this._plan === p) { p.busy = ''; this._render(); } }
    }
    _planExisting(day) { return (this._week?.events || []).filter(e => e.day === day && e.id !== undefined); }
    _dayName(key) {
      const d = new Date(key + 'T12:00:00'), t = new Date(); t.setHours(12, 0, 0, 0);
      const diff = Math.round((d - t) / 86400000);
      return diff === 0 ? 'heute' : diff === 1 ? 'morgen' : d.toLocaleDateString('de-DE', {weekday: 'long'});
    }
    async _planSave({recipe = null, note = false, random = false} = {}) {
      const p = this._plan; if (!p || p.busy) return;
      const title = note ? p.note.trim() : '';
      if (note && !title) return;
      const old = this._planExisting(p.day);
      const base = {date: p.day, entry_type: 'dinner'}, what = recipe ? {recipe_id: recipe.id} : note ? {note_title: title, note_text: ''} : null;
      p.busy = 'save'; p.err = ''; this._render();
      try {
        if (random) {
          await this._mealie('set_random_mealplan', base);
          for (const e of old) await this._mealie('delete_mealplan', {mealplan_id: e.id});
        } else if (old.length) {
          // Vorhandenes Abendessen ersetzen statt ein zweites anzulegen
          await this._mealie('update_mealplan', {mealplan_id: old[0].id, ...base, ...what});
        } else {
          await this._mealie('set_mealplan', {...base, ...what});
        }
        const name = recipe ? recipe.name : note ? title : 'Ein Zufallsrezept';
        const day = this._dayName(p.day);
        this._plan = null; this._mealAt = 0;
        await this._loadWeek(true);
        this._toast(`${random ? name + ' ist' : '„' + name + '“ ist'} für ${day} eingeplant.`);
      } catch (e) { if (this._plan === p) { p.busy = ''; p.err = 'Speichern fehlgeschlagen: ' + errText(e); this._render(); } }
    }
    async _planRemove(id) {
      const p = this._plan; if (!p || p.busy) return;
      p.busy = 'save'; this._render();
      try { await this._mealie('delete_mealplan', {mealplan_id: id}); this._plan = null; await this._loadWeek(true); this._toast('Eintrag entfernt.'); }
      catch (e) { if (this._plan === p) { p.busy = ''; p.err = 'Entfernen fehlgeschlagen: ' + errText(e); this._render(); } }
    }
    async _loadTodo(id) {
      if (!id || !this._hass?.callWS || this._busy['todo|' + id]) return;
      this._busy['todo|' + id] = true;
      try {
        const r = await this._svc('todo', 'get_items', {entity_id: id}, {status: ['needs_action', 'completed']});
        this._todo[id] = {at: Date.now(), items: (r?.[id]?.items || []).map(x => ({uid: String(x.uid || ''), summary: String(x.summary || ''), status: x.status === 'completed' ? 'completed' : 'needs_action', description: String(x.description || '')}))};
      } catch (e) { this._todo[id] = {at: Date.now(), items: this._todo[id]?.items || [], err: errText(e)}; }
      finally { delete this._busy['todo|' + id]; this._render(); }
    }
    async _addTodo() {
      const l = this._lists()[this._list], text = this._draft.trim();
      if (!l || !text) return;
      this._draft = '';
      const list = this._todo[l.entity];
      if (list) list.items.unshift({uid: '', summary: text, status: 'needs_action', description: '', local: true});
      this._render();
      try { await this._svc('todo', 'add_item', {entity_id: l.entity}, {item: text}, false); }
      catch (e) { this._toast('Einkaufsliste: ' + errText(e)); }
      void this._loadTodo(l.entity);
    }
    async _toggleTodo(uid) {
      const l = this._lists()[this._list], it = this._todo[l?.entity]?.items.find(x => x.uid === uid);
      if (!l || !it || !uid) return;
      it.status = it.status === 'completed' ? 'needs_action' : 'completed';
      this._render();
      try { await this._svc('todo', 'update_item', {entity_id: l.entity}, {item: uid, status: it.status}, false); }
      catch (e) { this._toast('Einkaufsliste: ' + errText(e)); }
      void this._loadTodo(l.entity);
    }

    // RoomMind-Verlauf (dieselbe Schnittstelle wie im bisherigen Dashboard)
    // Ein Abruf je Bereich und Zeitraum, gleichzeitige Anfragen teilen sich dasselbe Promise.
    _fetchRm(area, range) {
      const key = area + '|' + range;
      return this._busy[key] ??= this._hass.callWS({type: 'roommind/analytics/get', area_id: area, range}).then(data => {
        const map = new Map();
        for (const p of [...(data?.history || []), ...(data?.detail || [])]) if (Number.isFinite(Number(p?.ts))) map.set(Number(p.ts), p);
        const hit = this._rm[key] = {at: Date.now(), pts: [...map.values()].sort((a, b) => a.ts - b.ts), err: ''};
        if (hit.pts.length) this._persist(s => { s.rm[key] = {at: hit.at, rows: hit.pts.map(p => [Math.round(Number(p.ts)), round2(p.room_temp), round2(p.target_temp ?? p.heat_target), round2(p.humidity), p.window_open ? 1 : 0, p.mode === 'heating' ? 1 : 0])}; });
      }).catch(e => { this._rm[key] = {at: Date.now(), pts: this._rm[key]?.pts || [], err: errText(e)}; }).finally(() => { delete this._busy[key]; });
    }
    _fetchOut(range) {
      const oid = this._cfg.outdoor_temperature, hours = range === '7d' ? 168 : 24;
      return this._busy['out|' + range] ??= this._hass.callWS({type: 'history/history_during_period', start_time: new Date(Date.now() - hours * 3600000).toISOString(), entity_ids: [oid], minimal_response: true, no_attributes: true, significant_changes_only: false}).then(res => {
        const hit = this._out[range] = {at: Date.now(), pts: (res?.[oid] || []).map(x => ({ts: Number(x.lu ?? x.lc ?? Date.parse(x.last_updated) / 1000), v: num(x.s ?? x.state)})).filter(p => Number.isFinite(p.ts) && p.v !== null)};
        if (hit.pts.length) this._persist(s => { s.out[range] = {at: hit.at, id: oid, rows: hit.pts.map(p => [Math.round(p.ts), round2(p.v)])}; });
      }).catch(() => { this._out[range] = {at: Date.now(), pts: this._out[range]?.pts || []}; }).finally(() => { delete this._busy['out|' + range]; });
    }
    // Aus dem Browser wiederhergestellte Werte werden immer einmal frisch geladen
    _stale(hit, age) { return !hit || hit.restored || Date.now() - hit.at > age; }
    async _loadHistory() {
      const r = this._cfg.rooms[this._room]; if (!r || !this._hass?.callWS) return;
      const area = this._area(r), range = this._range, key = area + '|' + range, jobs = [];
      if (this._busy[key] || this._stale(this._rm[key], 5 * 60000)) jobs.push(this._fetchRm(area, range));
      if (this._cfg.outdoor_temperature && (this._busy['out|' + range] || this._stale(this._out[range], 10 * 60000))) jobs.push(this._fetchOut(range));
      if (!jobs.length) return;
      this._renderKlima();
      await Promise.all(jobs);
      this._renderKlima();
    }
    // Beim Bearbeiten des Heizplans nicht neu zeichnen, sonst schließt die Uhrzeitauswahl
    _renderKlima() { if (this._view === 'klima' && !this._hp && !this._dragging) this._render(); }

    // ---------- Sofortanzeige ----------
    _readStore() {
      let s = null;
      try { s = JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null'); } catch (_) {}
      const obj = v => v && typeof v === 'object' ? v : {};
      return {rm: obj(s?.rm), out: obj(s?.out), rooms: obj(s?.rooms), plans: obj(s?.plans)};
    }
    _persist(change) {
      try {
        const s = this._readStore();
        change(s);
        for (const part of [s.rm, s.out]) for (const [k, v] of Object.entries(part)) if (!(Date.now() - v?.at < STORE_MAX)) delete part[k];
        window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      } catch (_) { /* Browserspeicher voll oder gesperrt: dann ohne Sofortanzeige. */ }
    }
    _restore() {
      const s = this._readStore(), ok = v => Array.isArray(v?.rows) && Date.now() - v.at < STORE_MAX;
      for (const r of this._cfg.rooms) {
        const area = this._area(r);
        for (const range of ['24h', '7d']) {
          const key = area + '|' + range, v = s.rm[key];
          if (!this._rm[key] && ok(v)) this._rm[key] = {at: v.at, restored: true, err: '', pts: v.rows.map(([ts, room_temp, target_temp, humidity, open, heat]) => ({ts, room_temp, target_temp, humidity, window_open: !!open, mode: heat ? 'heating' : ''}))};
        }
        if (r.schedule && !this._plans[r.schedule] && s.plans[r.schedule]) this._plans[r.schedule] = s.plans[r.schedule];
      }
      for (const range of ['24h', '7d']) { const v = s.out[range]; if (!this._out[range] && ok(v) && v.id === this._cfg.outdoor_temperature) this._out[range] = {at: v.at, restored: true, pts: v.rows.map(([ts, t]) => ({ts, v: t}))}; }
      if (!this._rmRooms && Object.keys(s.rooms).length) this._rmRooms = s.rooms;
    }
    // Vorladen im Leerlauf, auch auf der Startseite: Heizplan und 24-h-Verlauf aller Räume.
    // Nacheinander und je Raum höchstens alle 15 Minuten, weil RoomMind den Verlauf aufwendig berechnet.
    _warmSoon() {
      if (this._warmT || !this.isConnected || !this._cfg || !this._hass?.callWS) return;
      this._warmT = setTimeout(() => {
        const run = () => void this._warm().finally(() => { if (this.isConnected) this._warmT = setTimeout(() => { this._warmT = 0; this._warmSoon(); }, 60000); });
        if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, {timeout: 5000}); else run();
      }, 4000);
    }
    async _warm() {
      const go = () => this.isConnected && !document.hidden && !!this._hass?.callWS;
      if (!go()) return;
      if (Date.now() - this._rmRoomsAt > WARM_AGE) await this._loadRmRooms();
      if (go() && Date.now() - this._plansAt > WARM_AGE) await this._loadPlans();
      if (go() && this._cfg.outdoor_temperature && this._stale(this._out['24h'], WARM_AGE)) await this._fetchOut('24h');
      for (const area of new Set(this._cfg.rooms.map(r => this._area(r)))) {
        if (!go()) return;
        if (!area || (this._rmRooms && !this._rmRooms[area]) || !this._stale(this._rm[area + '|24h'], WARM_AGE)) continue;
        await this._fetchRm(area, '24h');
        if (area === this._area(this._cfg.rooms[this._room])) this._renderKlima();
      }
    }

    // ---------- Aktionen ----------
    async _call(domain, service, data) {
      try { await this._hass.callService(domain, service, data); }
      catch (e) { this._toast('Aktion fehlgeschlagen: ' + errText(e)); }
    }
    _toast(msg) { this._msg = msg; this._render(); clearTimeout(this._msgT); this._msgT = setTimeout(() => { this._msg = ''; this._render(); }, 5000); }

    async _scene(i) {
      const s = (this._cfg.scenes || [])[i]; if (!s) return;
      this._sceneBusy = i; this._render();
      const acts = Array.isArray(s.actions) ? s.actions : [];
      for (const a of acts) {
        const [domain, service] = String(a.action || '').split('.');
        if (!domain || !service) continue;
        let target = a.target || {};
        if (target.entity_id === 'lights') target = {entity_id: this._lights().map(l => l.entity)};
        if (target.entity_id === 'covers') target = {entity_id: this._covers().map(c => c.entity)};
        await this._call(domain, service, {...(a.data || {}), ...target});
      }
      setTimeout(() => { this._sceneBusy = null; this._render(); }, 700);
    }

    async _setTarget(r, delta) {
      const area = this._area(r), cl = this._st(r.climate)?.attributes || {};
      const step = num(cl.target_temp_step) || 0.5;
      const base = this._target[area]?.v ?? num(cl.temperature) ?? 20;
      const v = Math.min(num(cl.max_temp) ?? 28, Math.max(num(cl.min_temp) ?? 8, Math.round((base + delta * step) * 10) / 10));
      this._target[area] = {v, at: Date.now()};
      this._mode[area] = {type: 'custom', at: Date.now()};
      this._render();
      clearTimeout(this._targetT);
      this._targetT = setTimeout(async () => {
        try {
          await this._hass.callWS({type: 'roommind/override/set', area_id: area, override_type: 'custom', heat: v, until_schedule_change: true, duration: 6});
        } catch (e) { delete this._target[area]; this._toast('Heizung: ' + errText(e)); }
      }, 1200);
    }
    // Eco-/Komfort-Temperaturen und aktiver Override aus RoomMind
    async _loadRmRooms(force = false) {
      if (!this._hass?.callWS || this._busy.rooms || (!force && Date.now() - this._rmRoomsAt < 60000)) return;
      this._busy.rooms = true;
      try {
        const r = await this._hass.callWS({type: 'roommind/rooms/list'});
        const out = {};
        for (const [k, v] of Object.entries(r?.rooms || {})) out[k] = {comfort: num(v.comfort_heat ?? v.comfort_temp), eco: num(v.eco_heat ?? v.eco_temp), type: v.live?.override_type || null, until: v.live?.override_until || null, heat: num(v.live?.override_heat)};
        this._rmRooms = out; this._rmRoomsAt = Date.now();
        // Nur die festen Temperaturen merken, ein gespeicherter Override wäre beim nächsten Öffnen überholt
        this._persist(s => { s.rooms = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, {comfort: v.comfort, eco: v.eco}])); });
      } catch (e) { console.debug('Onyx Klar RoomMind-Räume', e); this._rmRoomsAt = Date.now(); }
      finally { delete this._busy.rooms; this._renderKlima(); }
    }
    // Aktiver Modus: 'schedule' | 'custom' | 'boost' (Komfort) | 'eco'
    _modeOf(r) {
      const area = this._area(r), m = this._mode[area];
      if (m && Date.now() - m.at < 15000) return m.type;
      const cl = this._st(r.climate)?.attributes || {}, rm = this._rmRooms?.[area];
      const p = String(cl.preset_mode || 'none');
      if (p === 'comfort') return 'boost';
      if (p === 'eco') return 'eco';
      if (p === 'manual') return 'custom';
      if (cl.override_until) return rm?.type === 'boost' || rm?.type === 'eco' ? rm.type : 'custom';
      return 'schedule';
    }
    async _setMode(r, type) {
      const area = this._area(r);
      if (type === 'schedule') return this._clearOverride(r);
      delete this._target[area]; clearTimeout(this._targetT);
      this._mode[area] = {type, at: Date.now()}; this._render();
      try { await this._hass.callWS({type: 'roommind/override/set', area_id: area, override_type: type, until_schedule_change: true, duration: 6}); }
      catch (e) { delete this._mode[area]; this._toast('Heizung: ' + errText(e)); }
      setTimeout(() => void this._loadRmRooms(true), 2000);
    }
    async _clearOverride(r) {
      const area = this._area(r);
      delete this._target[area]; clearTimeout(this._targetT);
      this._mode[area] = {type: 'schedule', at: Date.now()}; this._render();
      setTimeout(() => void this._loadRmRooms(true), 2000);
      try { await this._hass.callWS({type: 'roommind/override/clear', area_id: area}); }
      catch (e) { this._toast('Heizung: ' + errText(e)); }
    }

    // ---------- Heizplan (Zeitplan-Helfer von Home Assistant, rooms[].schedule) ----------
    _canEditPlan() { return this._hass?.user?.is_admin !== false; }
    async _fetchPlans() {
      const list = await this._hass.callWS({type: 'schedule/list'});
      if (!Array.isArray(list)) throw new Error('Unerwartete Antwort von Home Assistant.');
      // Die interne Helfer-ID kann nach einer Umbenennung von der Entity-ID abweichen, das Register kennt sie.
      const ids = [...new Set((this._cfg.rooms || []).map(r => r.schedule).filter(Boolean))];
      await Promise.all(ids.filter(id => !this._planIds[id]).map(async id => {
        try { const e = await this._hass.callWS({type: 'config/entity_registry/get', entity_id: id}); if (e?.unique_id) this._planIds[id] = String(e.unique_id); }
        catch (e) { console.debug('Onyx Klar Heizplan', id, e); }
      }));
      return Object.fromEntries(ids.map(id => [id, list.find(x => x.id === (this._planIds[id] || id.replace(/^schedule\./, ''))) || null]));
    }
    async _loadPlans(force = false) {
      if (!this._hass?.callWS || this._busy.plans || !this._cfg.rooms.some(r => r.schedule)) return;
      if (!force && Date.now() - this._plansAt < 60000) return;
      this._busy.plans = true;
      try { this._plans = await this._fetchPlans(); this._plansErr = ''; this._persist(s => { s.plans = this._plans; }); }
      catch (e) { this._plansErr = errText(e); }
      finally { this._plansAt = Date.now(); delete this._busy.plans; this._renderKlima(); }
    }
    _blocks(r, i) {
      const raw = this._plans[r?.schedule]?.[DAYS[i]];
      return (Array.isArray(raw) ? raw : []).map(b => ({from: toMin(b.from), to: toMin(b.to), temp: num(b.data?.temperature), raw: b})).filter(b => b.from < b.to).sort((a, b) => a.from - b.from);
    }
    _ecoTxt(r) { const v = this._rmRooms?.[this._area(r)]?.eco; return 'Eco' + (v != null ? ` ${fmt(v)}°` : ''); }
    _planTemp(t) { return t === null ? 'Komfort' : fmt(t) + '°'; }
    // "Laut Plan jetzt 19,0°, ab 19:00 Uhr 20,0°"
    _planNow(r) {
      const t = todayIdx(), now = nowMin();
      const at = (d, m) => { const b = this._blocks(r, (t + d) % 7).find(x => m >= x.from && m < x.to); return b ? this._planTemp(b.temp) : this._ecoTxt(r); };
      const cur = at(0, now);
      for (let d = 0; d <= 7; d++) {
        const marks = [...new Set([0, ...this._blocks(r, (t + d) % 7).flatMap(b => [b.from, b.to])])].filter(m => m < 1440 && (d > 0 || m > now)).sort((a, b) => a - b);
        for (const m of marks) { const v = at(d, m); if (v !== cur) return `Laut Plan jetzt <b>${cur}</b>, ab ${d === 0 ? '' : d === 1 ? 'morgen ' : DAY_LONG[(t + d) % 7] + ' '}${fromMin(m)} Uhr ${v}`; }
      }
      return `Laut Plan durchgehend <b>${cur}</b>`;
    }
    _planBar(r, blocks, mark = false) {
      const segs = blocks.filter(b => b.from < b.to).map(b => {
        const t = b.temp ?? this._rmRooms?.[this._area(r)]?.comfort ?? 20, pct = Math.max(25, Math.min(100, 25 + (t - 18) * 25)), w = (b.to - b.from) / 14.4;
        return `<span class="hp-seg ${pct >= 60 ? 'dark' : ''}" style="left:${(b.from / 14.4).toFixed(2)}%;width:${w.toFixed(2)}%;background:color-mix(in srgb,var(--acc) ${Math.round(pct)}%,#222226)">${w >= 10 ? (b.temp === null ? 'Komfort' : Number(b.temp).toLocaleString('de-DE') + '°') : ''}</span>`;
      }).join('');
      return segs + (mark ? `<span class="hp-mark" style="left:${(nowMin() / 14.4).toFixed(2)}%"></span>` : '');
    }
    _planTicks() { return `<div class="hp-ticks" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>`; }
    _planSpoken(r, blocks) { return blocks.length ? blocks.map(b => `${fromMin(b.from)} bis ${fromMin(b.to)} ${this._planTemp(b.temp)}`).join(', ') : `ganztags ${this._ecoTxt(r)}`; }
    _planCard(r) {
      if (!r.schedule) return '';
      const rec = this._plans[r.schedule];
      const body = rec ? `<p class="hp-now">${this._planNow(r)}</p><div><div class="hp-bar" role="img" aria-label="Heute: ${esc(this._planSpoken(r, this._blocks(r, todayIdx())))}">${this._planBar(r, this._blocks(r, todayIdx()), true)}</div></div>${this._planTicks()}`
        : this._plansErr ? `<p class="err">Heizplan: ${esc(this._plansErr)}</p>` : `<p class="muted">${this._plansAt ? 'Kein Zeitplan-Helfer gefunden: ' + esc(r.schedule) : 'Heizplan wird geladen …'}</p>`;
      return `<section class="card hp-card"><div class="card-head"><h2 class="label">Heizplan heute</h2>${rec ? `<button class="range" data-act="sheet" data-s="heatplan">${this._canEditPlan() ? 'Woche ändern' : 'Woche ansehen'}</button>` : ''}</div>${body}</section>`;
    }
    _hpOpen(i) {
      const r = this._cfg.rooms[this._room]; if (!this._canEditPlan() || !this._plans[r?.schedule]) return;
      const blocks = this._blocks(r, i);
      this._hp = {idx: i, orig: JSON.stringify(this._plans[r.schedule][DAYS[i]] || []), blocks, also: new Set(), dirty: false, busy: false, err: ''};
      this._render();
      const sh = this.shadowRoot.querySelector('.sheet'); if (sh) sh.scrollTop = 0;
    }
    _hpCheck() {
      const b = [...this._hp.blocks].sort((x, y) => x.from - y.from);
      if (b.some(x => !Number.isFinite(x.from) || !Number.isFinite(x.to))) return 'Bitte alle Uhrzeiten ausfüllen.';
      if (b.some(x => x.from >= x.to)) return 'Das Ende muss nach dem Beginn liegen.';
      if (b.some((x, i) => i && b[i - 1].to > x.from)) return 'Zwei Zeiträume überschneiden sich.';
      return '';
    }
    // Vorschau und Hinweis ohne Neuzeichnen, damit das Uhrzeitfeld beim Tippen den Fokus behält
    _hpRefresh() {
      const bar = this.shadowRoot.querySelector('.hp-prev'), err = this.shadowRoot.querySelector('.hp-err'), btn = this.shadowRoot.querySelector('.hp-save'), msg = this._hpCheck();
      if (bar) bar.innerHTML = this._planBar(this._cfg.rooms[this._room], this._hp.blocks);
      if (err) err.textContent = msg;
      if (btn) btn.disabled = !!msg || !this._hp.dirty;
    }
    _hpGap() {
      const b = [...this._hp.blocks].sort((x, y) => x.from - y.from), gaps = [];
      let pos = 0; for (const x of [...b, {from: 1440, to: 1440}]) { if (x.from - pos >= 30) gaps.push([pos, x.from]); pos = Math.max(pos, x.to); }
      const g = gaps.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0]; if (!g) return null;
      if (!b.length) return {from: 360, to: 1320};
      const len = Math.min(120, g[1] - g[0]);
      return g[0] === 0 ? {from: g[1] - len, to: g[1]} : {from: g[0], to: g[0] + len};
    }
    _hpAct(a, b) {
      const p = this._hp, i = Number(b.dataset.i); if (!p || p.busy) return;
      if (a === 'hp-back') { this._hp = null; this._render(); return; }
      if (a === 'hp-save') { void this._hpSave(); return; }
      p.err = '';
      if (a === 'hp-temp') { const x = p.blocks[i], base = x.temp ?? this._rmRooms?.[this._area(this._cfg.rooms[this._room])]?.comfort ?? 20; x.temp = Math.max(PLAN_MIN, Math.min(PLAN_MAX, Math.round((base + Number(b.dataset.d) * PLAN_STEP) / PLAN_STEP) * PLAN_STEP)); }
      if (a === 'hp-del') p.blocks.splice(i, 1);
      if (a === 'hp-add') { const g = this._hpCheck() ? null : this._hpGap(); if (!g) { p.err = this._hpCheck() || 'Der Tag ist schon voll belegt.'; this._render(); return; } p.blocks.push({...g, temp: 20, raw: null}); p.blocks.sort((x, y) => x.from - y.from); }
      if (a === 'hp-also') { if (p.also.has(i)) p.also.delete(i); else p.also.add(i); }
      p.dirty = true; this._render();
    }
    async _hpSave() {
      const p = this._hp, r = this._cfg.rooms[this._room];
      if (!p || p.busy || !p.dirty || this._hpCheck()) return;
      p.busy = true; p.err = ''; this._render();
      try {
        const fresh = await this._fetchPlans(), rec = fresh[r.schedule];
        if (!rec) throw new Error('Der Zeitplan wurde nicht mehr gefunden.');
        if (JSON.stringify(rec[DAYS[p.idx]] || []) !== p.orig) throw new Error('Der Tag wurde inzwischen an anderer Stelle geändert. Bitte zurückgehen und neu öffnen.');
        const day = [...p.blocks].sort((x, y) => x.from - y.from).map(b => {
          const time = (m, old) => old && m < 1440 && toMin(old) === m ? old : fromMin(m) + ':00';
          return {from: time(b.from, b.raw?.from), to: time(b.to, b.raw?.to), data: {...(b.raw?.data || {}), ...(b.temp === null ? {} : {temperature: b.temp})}};
        });
        // schedule/update ersetzt den ganzen Helfer, daher alle sieben Tage mitschicken
        const days = Object.fromEntries(DAYS.map((k, i) => [k, i === p.idx || p.also.has(i) ? day : rec[k] || []]));
        await this._hass.callWS({type: 'schedule/update', schedule_id: rec.id, name: rec.name, ...(rec.icon ? {icon: rec.icon} : {}), ...days});
        this._plans = {...fresh, [r.schedule]: {...rec, ...days}};
        const names = [p.idx, ...p.also].sort((a, b) => a - b).map(i => p.also.size ? DAY_SHORT[i] : DAY_LONG[i]).join(', ');
        this._hp = null;
        this._toast(`Heizplan gespeichert: ${r.short || r.name}, ${names}`);
        await this._loadPlans(true);
      } catch (e) {
        p.busy = false; p.err = 'Nicht gespeichert: ' + errText(e);
        this._plansAt = 0; void this._loadPlans(true);
        this._render();
      }
    }
    _heatplanBody(r) {
      if (!this._plans[r.schedule]) return `<p class="empty">Heizplan wird geladen …</p>`;
      if (this._hp) return this._hpEditor(r);
      const t = todayIdx(), edit = this._canEditPlan();
      const rows = DAYS.map((_, i) => { const b = this._blocks(r, i); return `<button class="hp-day ${i === t ? 'today' : ''}" data-act="hp-open" data-i="${i}" ${edit ? '' : 'disabled'} aria-label="${DAY_LONG[i]}: ${esc(this._planSpoken(r, b))}"><span>${DAY_SHORT[i]}</span><span class="hp-bar">${this._planBar(r, b, i === t)}</span></button>`; }).join('');
      return `<div class="hp-week">${this._planTicks()}${rows}</div><p class="hp-hint">${edit ? 'Tippe auf einen Tag, um ihn zu ändern. ' : 'Ändern kann nur ein Administrator. '}In den grauen Zeiten gilt ${this._ecoTxt(r)}.</p>`;
    }
    _hpEditor(r) {
      const p = this._hp, dis = p.busy ? 'disabled' : '', msg = p.err || this._hpCheck();
      const blocks = p.blocks.map((b, i) => `<div class="hp-block"><div class="hp-times"><input type="time" data-kind="hp-from-${i}" data-hp="from" data-i="${i}" value="${Number.isFinite(b.from) ? fromMin(b.from) : ''}" aria-label="Beginn Zeitraum ${i + 1}" ${dis}><span>bis</span><input type="time" data-kind="hp-to-${i}" data-hp="to" data-i="${i}" value="${Number.isFinite(b.to) ? fromMin(b.to % 1440) : ''}" aria-label="Ende Zeitraum ${i + 1}" ${dis}></div>
        <div class="hp-temp"><button class="ghost" data-act="hp-del" data-i="${i}" aria-label="Zeitraum ${i + 1} entfernen" ${dis}>Entfernen</button><div><button class="round" data-act="hp-temp" data-i="${i}" data-d="-1" aria-label="Kälter" ${dis}>−</button><span class="sv">${this._planTemp(b.temp)}</span><button class="round" data-act="hp-temp" data-i="${i}" data-d="1" aria-label="Wärmer" ${dis}>+</button></div></div></div>`).join('');
      const also = DAY_SHORT.map((d, i) => `<button class="range ${p.also.has(i) ? 'sel' : ''}" data-act="hp-also" data-i="${i}" aria-label="${DAY_LONG[i]}" aria-pressed="${i === p.idx || p.also.has(i)}" ${i === p.idx ? 'disabled' : dis}>${d}</button>`).join('');
      return `<div class="hp-edit"><h3 class="serif plan-day">${DAY_LONG[p.idx]}</h3>
        <div><div class="hp-bar hp-prev">${this._planBar(r, p.blocks)}</div></div>${this._planTicks()}
        ${blocks || `<p class="hp-hint">Keine Heizzeiten. Den ganzen Tag gilt ${this._ecoTxt(r)}.</p>`}
        <button class="ghost wide-btn" data-act="hp-add" ${dis}>Zeitraum hinzufügen</button>
        <p class="hp-hint">Dazwischen gilt ${this._ecoTxt(r)}. Ende 00:00 bedeutet Mitternacht.</p>
        <p class="sub-h">Auch übernehmen für</p><div class="hp-also">${also}</div>
        ${p.also.size ? '<p class="hp-hint">Die bisherigen Zeiten dieser Tage werden ersetzt.</p>' : ''}
        <p class="err hp-err" role="alert">${esc(msg)}</p>
        <div class="hp-foot"><button class="ghost" data-act="hp-back" ${dis}>Abbrechen</button><button class="hp-save" data-act="hp-save" ${p.busy || !p.dirty || this._hpCheck() ? 'disabled' : ''}>${p.busy ? 'Speichert …' : 'Speichern'}</button></div></div>`;
    }

    _click(e) {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.classList.contains('veil') && e.target !== b) return;
      const a = b.dataset.act, i = Number(b.dataset.i);
      if (a === 'sheet') { this._sheet = b.dataset.s; this._render(); this.shadowRoot.querySelector('.sheet')?.focus(); if (this._sheet === 'weather') void this._loadForecast(); if (this._sheet === 'heatplan') void this._loadPlans(); if (this._sheet === 'meals') { this._plan = null; void this._loadWeek(); } if (this._sheet === 'shopping') { const l = this._lists()[this._list]; if (l) void this._loadTodo(l.entity); } return; }
      if (a === 'maint') { this._maintOpen(b.dataset.k); return; }
      if (a === 'maint-done') { void this._maintDone(b.dataset.id); return; }
      if (a === 'maint-undo') { void this._maintUndo(b.dataset.id); return; }
      if (a === 'list') { this._list = i; this._render(); const l = this._lists()[i]; if (l) void this._loadTodo(l.entity); return; }
      if (a === 'todo') { void this._toggleTodo(b.dataset.uid); return; }
      if (a === 'sidebar') { this.dispatchEvent(new Event('hass-toggle-menu', {bubbles: true, composed: true})); return; }
      if (a === 'hp-open') { this._hpOpen(i); return; }
      if (a.startsWith('hp-')) { this._hpAct(a, b); return; }
      if (a === 'close') { if (this._hp?.busy) return; if (this._hp?.dirty) { this._toast('Der Heizplan ist noch nicht gespeichert.'); return; } this._hp = null; this._sheet = null; this._plan = null; this._render(); return; }
      if (a === 'plan') { this._planOpen(b.dataset.day); return; }
      if (a === 'plan-back') { this._plan = null; this._render(); return; }
      if (a === 'plan-pick') { const r = this._plan?.results?.[i]; if (r) void this._planSave({recipe: r}); return; }
      if (a === 'plan-random') { void this._planSave({random: true}); return; }
      if (a === 'plan-del') { void this._planRemove(Number(b.dataset.id)); return; }
      if (a === 'klima') { this._view = 'klima'; this._render(); void this._loadHistory(); void this._loadRmRooms(); void this._loadPlans(); clearInterval(this._rmTimer); this._rmTimer = setInterval(() => { if (this._view === 'klima' && !document.hidden && !this._sheet) { void this._loadHistory(); void this._loadRmRooms(); void this._loadPlans(); } }, 5 * 60000); return; }
      if (a === 'home') { this._view = 'home'; clearInterval(this._rmTimer); this._render(); return; }
      if (a === 'room') { this._room = i; this._render(); void this._loadHistory(); void this._loadRmRooms(); return; }
      if (a === 'range') { this._range = b.dataset.r === '7d' ? '7d' : '24h'; this._render(); void this._loadHistory(); return; }
      if (a === 'scene') { void this._scene(i); return; }
      if (a === 'light') { const l = this._lights()[i]; if (l) void this._call(l.entity.split('.')[0], 'toggle', {entity_id: l.entity}); return; }
      if (a === 'lights-off') { const on = this._lights().filter(l => this._on(l.entity)).map(l => l.entity); if (on.length) void this._call('homeassistant', 'turn_off', {entity_id: on}); return; }
      if (a === 'cover') { const c = this._covers()[i]; if (c) void this._call('cover', b.dataset.s, {entity_id: c.entity}); return; }
      if (a === 'covers') { const ids = this._covers().map(c => c.entity); if (ids.length) void this._call('cover', b.dataset.s, {entity_id: ids}); return; }
      if (a === 'media') { const id = this._cfg.music?.entity; if (id) void this._call('media_player', b.dataset.s, {entity_id: id}); return; }
      if (a === 'temp') { const r = this._cfg.rooms[this._room]; if (r) void this._setTarget(r, Number(b.dataset.d)); return; }
      if (a === 'schedule') { const r = this._cfg.rooms[this._room]; if (r) void this._clearOverride(r); return; }
      if (a === 'mode') { const r = this._cfg.rooms[this._room]; if (r) void this._setMode(r, b.dataset.m); return; }
    }
    _input(e) {
      const t = e.target;
      if (t.matches('input[data-kind=todo]')) { this._draft = t.value; return; }
      if (t.matches('input[data-kind=plan-q]')) { if (this._plan) this._plan.q = t.value; return; }
      if (t.matches('input[data-kind=plan-note]')) { if (this._plan) this._plan.note = t.value; return; }
      if (t.dataset.hp && this._hp) { const b = this._hp.blocks[Number(t.dataset.i)], m = toMin(t.value); if (b) { b[t.dataset.hp] = t.dataset.hp === 'to' && m === 0 ? 1440 : m; this._hp.dirty = true; this._hp.err = ''; this._hpRefresh(); } return; }
      if (!t.matches('input[type=range]')) return;
      t.style.setProperty('--p', t.value + '%');
      const out = t.closest('.row,.vol')?.querySelector('[data-out]'); if (out) out.textContent = t.value + ' %';
    }
    _change(e) {
      const t = e.target; if (!t.matches('input[type=range]')) return;
      this._dragging = false;
      const v = Number(t.value);
      if (t.dataset.kind === 'light') { const l = this._lights()[Number(t.dataset.i)]; if (l) void this._call('light', v > 0 ? 'turn_on' : 'turn_off', v > 0 ? {entity_id: l.entity, brightness_pct: v} : {entity_id: l.entity}); }
      if (t.dataset.kind === 'volume') { const id = this._cfg.music?.entity; if (id) void this._call('media_player', 'volume_set', {entity_id: id, volume_level: v / 100}); }
      this._sig = '';
    }

    // ---------- Darstellung ----------
    _greeting() { const h = new Date().getHours(); return h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : h < 22 ? 'Guten Abend' : 'Gute Nacht'; }
    _weatherLine() {
      const w = this._st(this._cfg.weather), t = this._outdoor();
      const parts = [];
      if (t !== null) parts.push(`draußen ${fmt0(t)}°`);
      if (w && WEATHER[w.state]) parts.push(WEATHER[w.state]);
      return parts.join(', ');
    }

    _tilesData() {
      const lights = this._lights(), on = lights.filter(l => this._on(l.entity));
      const covers = this._covers(), closed = covers.filter(c => { const s = this._st(c.entity); const p = num(s?.attributes?.current_position); return s?.state === 'closed' || p === 0; });
      const temps = this._cfg.rooms.map(r => this._roomTemp(r)).filter(t => t !== null);
      const avg = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null;
      const heating = this._cfg.rooms.filter(r => this._st(r.climate)?.attributes?.hvac_action === 'heating').map(r => r.short || r.name);
      const m = this._st(this._cfg.music?.entity), playing = m?.state === 'playing';
      const tiles = [
        {act: 'sheet', s: 'lights', on: on.length > 0, k: 'Licht', v: on.length ? `${on.length} an` : 'Alle aus', sub: on.length ? on.map(l => l.short || l.name).join(', ') : `${lights.length} Lampen`},
        {act: 'sheet', s: 'covers', on: false, k: 'Rollläden', v: !covers.length ? '–' : closed.length === covers.length ? 'Alle zu' : closed.length === 0 ? 'Alle offen' : `${closed.length} von ${covers.length} zu`, sub: 'Tippen zum Steuern'},
        {act: 'klima', on: false, k: 'Wärme', v: avg === null ? '–' : `${fmt(avg)}°`, sub: heating.length ? `heizt: ${heating.join(', ')}` : 'im Schnitt · Raumklima ansehen'}
      ];
      if (this._cfg.music?.entity) tiles.push({act: 'sheet', s: 'music', on: playing, k: 'Musik', v: playing ? 'Läuft' : m?.state === 'paused' ? 'Pause' : 'Aus', sub: m?.attributes?.media_title ? `${m.attributes.media_title}${m.attributes.media_artist ? ' · ' + m.attributes.media_artist : ''}` : (this._cfg.music.name || m?.attributes?.friendly_name || '')});
      return tiles;
    }

    _home() {
      const notes = this._important();
      const noteHtml = notes.length ? notes.slice(0, 4).map(n => { const tag = n.act ? 'button' : 'div'; return `<${tag} class="note ${n.hot ? 'hot' : ''}"${n.act ? ` data-act="${n.act}" data-k="${n.key}"` : ''}><span class="dot"></span><span><b>${esc(n.title)}</b>${n.sub ? `<small>${esc(n.sub)}</small>` : ''}</span>${n.act ? `<span class="go">${ICON.down}</span>` : ''}</${tag}>`; }).join('')
        : `<div class="note calm"><span class="dot"></span><div><b>Alles in Ordnung</b><small>Fenster zu, keine Geräte brauchen Aufmerksamkeit</small></div></div>`;
      const tiles = this._tilesData().map(t => `<button class="tile ${t.on ? 'on' : ''}" data-act="${t.act}" ${t.s ? `data-s="${t.s}"` : ''}><span class="k">${esc(t.k)}</span><span class="v ${t.v.length > 8 ? 'long' : ''}">${esc(t.v)}</span><span class="s">${esc(t.sub)}</span></button>`).join('');
      const scenes = (this._cfg.scenes || []).map((s, i) => `<button class="scene ${this._sceneBusy === i ? 'busy' : ''}" data-act="scene" data-i="${i}">${esc(s.name)}</button>`).join('');
      const menu = `<button class="menu" data-act="sidebar" aria-label="Home-Assistant-Seitenleiste öffnen" title="Menü"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>`;
      return `<div class="page home-page">${menu}
        <div class="side">
          <div class="clock">${hhmm(new Date())}</div>
          <div class="hello"><h1>${this._greeting()}</h1><p><span class="phone-time">${hhmm(new Date())} · </span>${esc(this._weatherLine())}</p></div>
          ${this._meal && this._mealVisible() ? `<button class="meal" data-act="sheet" data-s="meals">Heute Abend gibt es <span>${esc(this._meal)}</span>.</button>` : ''}
          <div class="chips">${this._cfg.weather ? `<button class="chip" data-act="sheet" data-s="weather">${wicon(this._st(this._cfg.weather)?.state, 18)}<b>Wetter</b></button>` : ''}${this._cfg.meal_calendar || this._cfg.mealie_config_entry_id ? `<button class="chip" data-act="sheet" data-s="meals"><b>Essensplan</b></button>` : ''}${this._lists().length ? `<button class="chip" data-act="sheet" data-s="shopping"><b>Einkauf</b>${this._openCount() ? `<span>${this._openCount()} offen</span>` : ''}</button>` : ''}</div>
          ${scenes ? `<div class="scenes wide">${scenes}</div>` : ''}
        </div>
        <section class="now"><h2 class="label">Gerade wichtig</h2><div class="list">${noteHtml}</div></section>
        <section class="tiles">${tiles}</section>
        ${scenes ? `<div class="scenes narrow">${scenes}</div>` : ''}
      </div>`;
    }

    _sheetHtml() {
      if (!this._sheet) return '';
      let title = '', head = '', body = '';
      if (this._sheet === 'lights') {
        title = 'Licht';
        head = `<button class="pill" data-act="lights-off">Alle aus</button>`;
        body = this._lights().map((l, i) => {
          const s = this._st(l.entity), on = s?.state === 'on', dim = l.dimmer && l.entity.startsWith('light.');
          const pct = on ? Math.round((num(s?.attributes?.brightness) ?? 255) / 2.55) : 0;
          return `<div class="row ${on ? 'on' : ''}"><button class="row-top" data-act="light" data-i="${i}" aria-pressed="${on}"><span><b>${esc(l.name)}</b><small>${esc(l.room || '')}</small></span><span class="val" data-out>${on ? (dim ? pct + ' %' : 'an') : 'aus'}</span><span class="switch" aria-hidden="true"></span></button>${dim && on ? `<input type="range" min="1" max="100" value="${pct}" style="--p:${pct}%" data-kind="light" data-i="${i}" aria-label="Helligkeit ${esc(l.name)}">` : ''}</div>`;
        }).join('');
      } else if (this._sheet === 'covers') {
        title = 'Rollläden';
        head = `<div class="cover-ctl"><button class="pill" data-act="covers" data-s="open_cover">Alle auf</button><button class="pill" data-act="covers" data-s="close_cover">Alle zu</button></div>`;
        body = this._covers().map((c, i) => {
          const s = this._st(c.entity), p = num(s?.attributes?.current_position);
          const txt = s?.state === 'opening' ? 'fährt hoch' : s?.state === 'closing' ? 'fährt runter' : p === null ? (s?.state === 'closed' ? 'zu' : 'offen') : p === 0 ? 'zu' : p === 100 ? 'offen' : `${p} % offen`;
          return `<div class="row"><div class="row-top"><span><b>${esc(c.name)}</b><small>${esc(c.room)} · ${txt}</small></span><span class="cover-ctl"><button class="round" data-act="cover" data-i="${i}" data-s="open_cover" aria-label="${esc(c.name)} hoch">${ICON.up}</button><button class="round" data-act="cover" data-i="${i}" data-s="stop_cover" aria-label="${esc(c.name)} stopp">${ICON.stop}</button><button class="round" data-act="cover" data-i="${i}" data-s="close_cover" aria-label="${esc(c.name)} runter">${ICON.down}</button></span></div></div>`;
        }).join('');
      } else if (this._sheet === 'music') {
        const m = this._st(this._cfg.music?.entity), a = m?.attributes || {}, playing = m?.state === 'playing';
        const vol = Math.round((num(a.volume_level) ?? 0) * 100);
        const pic = a.entity_picture_local || '';
        title = 'Musik';
        body = `<div class="media">${pic && pic.startsWith('/') ? `<img src="${esc(pic)}" alt="">` : ''}<div><b>${esc(a.media_title || 'Nichts ausgewählt')}</b><small>${esc([a.media_artist, this._cfg.music?.name || a.friendly_name].filter(Boolean).join(' · '))}</small></div>
          <div class="media-ctl"><button class="round" data-act="media" data-s="media_previous_track" aria-label="Zurück">${ICON.prev}</button><button class="round acc xl" data-act="media" data-s="media_play_pause" aria-label="${playing ? 'Pause' : 'Abspielen'}">${playing ? ICON.pause : ICON.play}</button><button class="round" data-act="media" data-s="media_next_track" aria-label="Weiter">${ICON.next}</button></div>
          <div class="vol"><input type="range" min="0" max="100" value="${vol}" style="--p:${vol}%" data-kind="volume" aria-label="Lautstärke"><span data-out>${vol} %</span></div>
          ${this._cfg.music?.url ? `<a href="${esc(this._cfg.music.url)}">Music Assistant öffnen</a>` : ''}</div>`;
      }
      else if (this._sheet === 'weather') { title = 'Wetter'; body = this._weatherBody(); }
      else if (this._sheet === 'meals') { title = 'Essensplan'; body = this._mealsBody(); }
      else if (this._sheet === 'shopping') { title = 'Einkauf'; body = this._shopBody(); }
      else if (this._sheet === 'maintenance') { title = 'Wartung'; head = `<span class="muted">${esc(MACHINES.find(x => x[0] === this._maint.k)?.[1] || '')}</span>`; body = this._maintBody(); }
      else if (this._sheet === 'heatplan') { const r = this._cfg.rooms[this._room]; title = 'Heizplan'; head = `<span class="muted">${esc(r.short || r.name)}</span>`; body = this._heatplanBody(r); }
      return `<div class="veil" data-act="close"><section class="sheet" tabindex="-1" role="dialog" aria-modal="true" aria-label="${esc(title)}"><span class="grip"></span><div class="sheet-head"><h2>${esc(title)}</h2>${head}</div>${body}${this._hp ? '' : '<button class="close" data-act="close">Schließen</button>'}</section></div>`;
    }

    _weatherBody() {
      const w = this._st(this._cfg.weather), t = this._outdoor();
      const now = `<div class="wx-now">${wicon(w?.state, 44)}<div><p class="serif">${fmt0(t)}°</p><p class="muted">${esc(WEATHER[w?.state] || '')}${num(w?.attributes?.humidity) !== null ? ' · ' + fmt0(w.attributes.humidity) + ' % Feuchte' : ''}${num(w?.attributes?.wind_speed) !== null ? ' · Wind ' + fmt0(w.attributes.wind_speed) + ' km/h' : ''}</p></div></div>`;
      if (!this._fc) return now + `<p class="empty">${this._busy.fc ? 'Vorhersage wird geladen …' : 'Keine Vorhersage verfügbar'}</p>`;
      const hours = this._fc.hourly.filter(f => Date.parse(f.datetime) > Date.now() - 3600000).slice(0, 12).map(f => { const p = num(f.precipitation_probability); return `<div class="hour"><span>${hhmm(new Date(f.datetime)).slice(0, 2)}</span>${wicon(f.condition, 22)}<b>${fmt0(f.temperature)}°</b><span class="rain">${p ? p + ' %' : '&nbsp;'}</span></div>`; }).join('');
      const days = this._fc.daily.slice(0, 7).map((f, i) => { const d = new Date(f.datetime), p = num(f.precipitation_probability), mm = num(f.precipitation); return `<div class="day"><b style="font-weight:500">${i === 0 ? 'Heute' : d.toLocaleDateString('de-DE', {weekday: 'short'})}</b>${wicon(f.condition, 22)}<span class="rain">${p ? p + ' %' : mm ? fmt(mm) + ' mm' : ''}</span><span class="tmp">${fmt0(f.temperature)}° <span>/ ${fmt0(f.templow)}°</span></span></div>`; }).join('');
      return now + `<p class="sub-h">Nächste Stunden</p>${hours ? `<div class="hours">${hours}</div>` : '<p class="muted" style="padding:0 4px">Keine stündliche Vorhersage verfügbar</p>'}` + (days ? `<p class="sub-h">Nächste Tage</p><div>${days}</div>` : '');
    }

    _mealsBody() {
      let html = '';
      if (this._cfg.meal_calendar || this._cfg.mealie_config_entry_id) {
        if (this._plan) return this._plannerHtml();
        const ev = this._week?.events || [], today = new Date(); today.setHours(0, 0, 0, 0);
        const canPlan = !!this._week?.ids;
        const rows = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(today); d.setDate(d.getDate() + i);
          const key = this._dayKey(d), dishes = ev.filter(x => x.day === key).map(x => x.summary).filter(Boolean);
          const label = i === 0 ? 'Heute' : i === 1 ? 'Morgen' : d.toLocaleDateString('de-DE', {weekday: 'short'}) + ' ' + d.getDate() + '.';
          const inner = `<small>${label}</small><b class="${dishes.length ? '' : 'none'}">${esc(dishes.join(' · ') || 'Noch nichts geplant')}</b>${canPlan ? `<span class="plan-hint">${dishes.length ? 'Ändern' : 'Planen'}</span>` : ''}`;
          rows.push(canPlan ? `<button class="meal-row ${i === 0 ? 'today' : ''}" data-act="plan" data-day="${key}" aria-label="Abendessen ${label} planen">${inner}</button>` : `<div class="meal-row ${i === 0 ? 'today' : ''}">${inner}</div>`);
        }
        html += `${this._week ? rows.join('') : '<p class="empty">Wird geladen …</p>'}${this._week?.err ? `<p class="err">${esc(this._week.err)}</p>` : ''}`;
      }
      return html;
    }

    _shopBody() {
      let html = '';
      const lists = this._lists();
      if (lists.length) {
        const cur = lists[Math.min(this._list, lists.length - 1)], data = this._todo[cur.entity];
        const pills = lists.map((l, i) => `<button class="range ${l === cur ? 'sel' : ''}" data-act="list" data-i="${i}">${esc(l.name)}${num(this._st(l.entity)?.state) ? ' · ' + num(this._st(l.entity).state) : ''}</button>`).join('');
        const check = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>';
        const open = (data?.items || []).filter(x => x.status !== 'completed'), done = (data?.items || []).filter(x => x.status === 'completed').slice(0, 5);
        const item = x => `<button class="item ${x.status === 'completed' ? 'done' : ''}" data-act="todo" data-uid="${esc(x.uid)}" ${x.uid ? '' : 'disabled'} aria-pressed="${x.status === 'completed'}"><span class="box">${x.status === 'completed' ? check : ''}</span><span>${esc(x.summary)}${x.description ? `<small>${esc(x.description)}</small>` : ''}</span></button>`;
        html += `<div class="lists">${pills}</div>
          <form class="add"><input data-kind="todo" type="text" enterkeyhint="done" autocomplete="on" autocorrect="on" spellcheck="true" placeholder="Was fehlt?" aria-label="Neuer Eintrag für ${esc(cur.name)}" value="${esc(this._draft)}"><button type="submit">Hinzufügen</button></form>
          <div>${!data ? '<p class="empty">Wird geladen …</p>' : open.length ? open.map(item).join('') : '<p class="empty">Alles erledigt</p>'}${done.length ? `<p class="sub-h">Zuletzt erledigt</p>${done.map(item).join('')}` : ''}</div>
          ${data?.err ? `<p class="err">${esc(data.err)}</p>` : ''}`;
      }
      return html;
    }

    _plannerHtml() {
      const p = this._plan, old = this._planExisting(p.day), busy = !!p.busy;
      const d = new Date(p.day + 'T12:00:00');
      const head = `${this._dayName(p.day).replace(/^./, c => c.toUpperCase())}, ${d.toLocaleDateString('de-DE', {day: 'numeric', month: 'long'})}`;
      const now = old.length ? `<div class="plan-now">${old.map(e => `<div><span><small>Geplant</small><b>${esc(e.summary)}</b></span><button class="ghost" data-act="plan-del" data-id="${e.id}" ${busy ? 'disabled' : ''}>Entfernen</button></div>`).join('')}<p class="muted">Wählst du etwas Neues, wird es ersetzt.</p></div>` : '';
      const res = p.results === null ? '<p class="empty">Rezepte werden geladen …</p>' : p.results.map((r, i) => `<button class="recipe" data-act="plan-pick" data-i="${i}" ${busy ? 'disabled' : ''}><b>${esc(r.name)}</b>${r.mins ? `<small>${r.mins} min</small>` : ''}</button>`).join('');
      return `<div class="planner"><button class="back" data-act="plan-back">‹ Zurück zum Essensplan</button>
        <p class="sub-h">Abendessen</p><h3 class="serif plan-day">${esc(head)}</h3>${now}
        <form class="add" data-f="plan-q"><input data-kind="plan-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Rezept suchen" aria-label="Rezept suchen" value="${esc(p.q)}"><button type="submit" ${busy ? 'disabled' : ''}>${p.busy === 'search' ? 'Suche …' : 'Suchen'}</button></form>
        <div class="recipes">${res}</div>
        <p class="sub-h">Oder selbst eintragen</p>
        <form class="add" data-f="plan-note"><input data-kind="plan-note" type="text" enterkeyhint="done" autocomplete="on" autocorrect="on" spellcheck="true" placeholder="z. B. Pizza vom Italiener" aria-label="Gericht frei eintragen" value="${esc(p.note)}"><button type="submit" ${busy ? 'disabled' : ''}>Eintragen</button></form>
        <button class="ghost wide-btn" data-act="plan-random" ${busy ? 'disabled' : ''}>Überrasch mich (Zufallsrezept)</button>
        ${p.busy === 'save' ? '<p class="muted">Wird gespeichert …</p>' : ''}${p.err ? `<p class="err">${esc(p.err)}</p>` : ''}</div>`;
    }

    _klimaRoomState(r) {
      const cl = this._st(r.climate)?.attributes || {}, area = this._area(r);
      const open = this._openWindows(r).length > 0 || cl.window_open;
      const target = this._target[area]?.v ?? num(cl.temperature);
      const heating = cl.hvac_action === 'heating';
      const text = open ? 'Fenster offen, Heizung pausiert' : heating ? `heizt auf ${fmt(target)}°` : target !== null ? `Soll ${fmt(target)}°` : '';
      return {cl, open, target, heating, text};
    }

    // Grenzwerte: Standard, überschreibbar per comfort: in der YAML und je Raum (rooms[].comfort)
    _limits(r) {
      const d = {dry: 35, humid: 70, very_humid: 75, cool: 18, warm: 24};
      const pick = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k in d && num(v) !== null).map(([k, v]) => [k, num(v)]));
      return {...d, ...pick(this._cfg.comfort), ...pick(r?.comfort)};
    }
    _comfort(t, h, r) {
      if (t === null || h === null) return {label: '–', text: 'Keine Messwerte', x: 50, y: 50};
      const L = this._limits(r);
      // Der helle Kreis (30–70 %) entspricht genau dem Wohlfühlbereich dieser Grenzwerte
      const x = Math.max(8, Math.min(92, 30 + (h - L.dry) / Math.max(1, L.humid - L.dry) * 40)), y = Math.max(8, Math.min(92, 30 + (L.warm - t) / Math.max(1, L.warm - L.cool) * 40));
      let label = 'Angenehm', text = 'Temperatur und Luftfeuchte liegen im Wohlfühlbereich.';
      if (h > L.very_humid) { label = 'Feucht'; text = 'Die Luft ist sehr feucht. Kurz stoßlüften hilft gegen Schimmel.'; }
      else if (h > L.humid) { label = 'Etwas feucht'; text = 'Luftfeuchte leicht erhöht. Bald einmal lüften.'; }
      else if (h < L.dry) { label = 'Trocken'; text = 'Die Luft ist trocken. Weniger heizen oder Pflanzen helfen.'; }
      if (t < L.cool) { label = label === 'Angenehm' ? 'Kühl' : label + ' und kühl'; text = t < L.cool - 2 ? 'Es ist kalt im Raum.' : 'Der Raum ist eher kühl. ' + (label.includes('feucht') ? text : ''); }
      else if (t > L.warm) { label = label === 'Angenehm' ? 'Warm' : label + ' und warm'; text = 'Der Raum ist warm. ' + (label.includes('feucht') ? text : ''); }
      return {label, text: text.trim(), x, y};
    }

    _series() {
      const r = this._cfg.rooms[this._room], key = this._area(r) + '|' + this._range;
      return {rm: this._rm[key], out: this._out[this._range], loading: !!this._busy[key]};
    }

    _chartSvg(W, H) {
      const {rm, out} = this._series();
      const pts = (rm?.pts || []).map(p => ({ts: Number(p.ts), t: num(p.room_temp), s: num(p.target_temp ?? p.heat_target), h: num(p.humidity), w: !!p.window_open, heat: p.mode === 'heating'}));
      if (!pts.length) return '';
      const hours = this._range === '7d' ? 168 : 24, now = Date.now() / 1000, t0 = now - hours * 3600;
      const P = pts.filter(p => p.ts >= t0);
      if (P.length < 2) return '';
      const O = (out?.pts || []).filter(p => p.ts >= t0);
      const all = [...P.map(p => p.t), ...P.map(p => p.s)].filter(v => v !== null);
      let lo = Math.floor(Math.min(...all, 18) - 0.5), hi = Math.ceil(Math.max(...all, 22) + 0.5);
      const L = 34, R = W - 6, top = 10, bot = H - 34;
      const x = ts => L + (R - L) * (ts - t0) / (hours * 3600);
      const y = v => bot - (v - lo) / (hi - lo) * (bot - top);
      const yh = v => bot - Math.max(0, Math.min(100, v)) / 100 * (bot - top);
      const oVals = O.map(p => p.v), oLo = Math.min(...oVals, 0), oHi = Math.max(...oVals, 10);
      const yo = v => bot - (v - oLo) / Math.max(1, oHi - oLo) * (bot - top) * 0.45;
      const line = (arr, fy, key) => { let d = '', pen = false; for (const p of arr) { const v = p[key]; if (v === null || v === undefined) { pen = false; continue; } d += (pen ? 'L' : 'M') + x(p.ts).toFixed(1) + ',' + fy(v).toFixed(1); pen = true; } return d; };
      const step = (arr, key) => { let d = '', last = null; for (const p of arr) { const v = p[key]; if (v === null) { last = null; continue; } const X = x(p.ts).toFixed(1), Y = y(v).toFixed(1); d += last === null ? `M${X},${Y}` : `H${X}V${Y}`; last = v; } return d; };
      const hum = P.filter(p => p.h !== null);
      const humPath = hum.length > 1 ? `M${x(hum[0].ts).toFixed(1)},${bot}` + hum.map(p => `L${x(p.ts).toFixed(1)},${yh(p.h).toFixed(1)}`).join('') + `L${x(hum[hum.length - 1].ts).toFixed(1)},${bot}Z` : '';
      const spans = (flag, maxGap = 1800) => { const s = []; let a = null; for (let i = 0; i < P.length; i++) { const p = P[i], n = P[i + 1]; if (p[flag] && a === null) a = p.ts; const end = !n || !n[flag] || n.ts - p.ts > maxGap; if (a !== null && end) { s.push([a, Math.min(n ? n.ts : now, p.ts + maxGap)]); a = null; } } return s; };
      const acc = this._accent;
      const winRects = spans('w').map(([a, b]) => `<rect x="${x(a).toFixed(1)}" y="${top}" width="${Math.max(2, x(b) - x(a)).toFixed(1)}" height="${bot - top}" fill="#5B7FA6" fill-opacity="0.18"/>`).join('');
      const heatRects = spans('heat').map(([a, b]) => `<rect x="${x(a).toFixed(1)}" y="${bot + 8}" width="${Math.max(2, x(b) - x(a)).toFixed(1)}" height="8" rx="2" fill="${acc}"/>`).join('');
      let grid = '';
      const gstep = hi - lo > 8 ? 4 : 2;
      for (let v = Math.ceil(lo / gstep) * gstep; v <= hi; v += gstep) grid += `<line x1="${L}" x2="${R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#26262A"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#8C8880">${v}°</text>`;
      let ticks = '';
      if (hours === 24) { for (let k = 0; k <= 24; k += 6) { const ts = t0 + k * 3600, d = new Date(ts * 1000); ticks += `<text x="${x(ts).toFixed(1)}" y="${H - 2}" text-anchor="middle" font-size="10" fill="#8C8880">${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</text>`; } }
      else { const d0 = new Date(t0 * 1000); d0.setHours(24, 0, 0, 0); for (let ts = d0 / 1000; ts < now; ts += 86400) ticks += `<line x1="${x(ts).toFixed(1)}" x2="${x(ts).toFixed(1)}" y1="${top}" y2="${bot}" stroke="#1F1F22"/><text x="${(x(ts) + (x(ts + 86400) - x(ts)) / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle" font-size="10" fill="#8C8880">${new Date(ts * 1000).toLocaleDateString('de-DE', {weekday: 'short'})}</text>`; }
      const last = [...P].reverse().find(p => p.t !== null);
      const outLine = O.length > 1 ? `<path d="${line(O, yo, 'v')}" fill="none" stroke="#7C8CA3" stroke-width="1.2" stroke-dasharray="3 3"/>` : '';
      this._chartGeo = {L, R, t0, hours, P, O};
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf: Raumtemperatur, Soll, Luftfeuchte, Außentemperatur, Fenster und Heizphasen">${grid}${humPath ? `<path d="${humPath}" fill="#7C8CA3" fill-opacity="0.13"/>` : ''}${winRects}${outLine}<path d="${step(P, 's')}" fill="none" stroke="#6F6B65" stroke-width="1.2"/><path d="${line(P, y, 't')}" fill="none" stroke="#EDEAE4" stroke-width="1.8" stroke-linejoin="round"/>${heatRects}${last ? `<circle cx="${x(last.ts).toFixed(1)}" cy="${y(last.t).toFixed(1)}" r="4" fill="${acc}"/>` : ''}<line class="cursor" x1="0" x2="0" y1="${top}" y2="${bot + 16}" stroke="${acc}" stroke-width="1" opacity="0"/>${ticks}</svg>`;
    }

    _chartHover(e) {
      const svg = e.target.closest?.('.chart svg'); if (!svg || !this._chartGeo) return;
      const {L, R, t0, hours, P, O} = this._chartGeo, box = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const X = (e.clientX - box.left) / box.width * vb.width; if (X < L || X > R) return;
      const ts = t0 + (X - L) / (R - L) * hours * 3600;
      const near = (arr) => arr.reduce((b, p) => Math.abs(p.ts - ts) < Math.abs(b.ts - ts) ? p : b, arr[0]);
      const p = near(P), o = O.length ? near(O) : null;
      const c = svg.querySelector('.cursor'); c.setAttribute('x1', X); c.setAttribute('x2', X); c.setAttribute('opacity', '1');
      const d = new Date(p.ts * 1000);
      const txt = [hours > 24 ? d.toLocaleString('de-DE', {weekday: 'short', hour: '2-digit', minute: '2-digit'}) : hhmm(d), p.t !== null ? `Raum ${fmt(p.t)}°` : '', p.s !== null ? `Soll ${fmt(p.s)}°` : '', p.h !== null ? `${fmt0(p.h)} %` : '', o ? `außen ${fmt(o.v)}°` : '', p.heat ? 'heizt' : '', p.w ? 'Fenster offen' : ''].filter(Boolean).join(' · ');
      const out = this.shadowRoot.querySelector('.readout'); if (out) out.textContent = txt;
    }

    _stats() {
      const {rm, out} = this._series();
      const hours = this._range === '7d' ? 168 : 24, t0 = Date.now() / 1000 - hours * 3600;
      const P = (rm?.pts || []).filter(p => Number(p.ts) >= t0);
      let heat = 0, win = 0;
      for (let i = 0; i < P.length - 1; i++) { const dt = Math.min(1800, P[i + 1].ts - P[i].ts) / 60; if (P[i].mode === 'heating') heat += dt; if (P[i].window_open) win += dt; }
      const hs = P.map(p => num(p.humidity)).filter(v => v !== null);
      const os = (out?.pts || []).filter(p => p.ts >= t0).map(p => p.v);
      return [
        {k: 'Heizphasen', v: P.length ? mins(heat) : '–'},
        {k: 'Fenster offen', v: P.length ? (win ? mins(win) : 'nie') : '–'},
        {k: 'Außen', v: os.length ? `${fmt0(Math.min(...os))}° bis ${fmt0(Math.max(...os))}°` : '–'},
        {k: 'Luftfeuchte', v: hs.length ? `${fmt0(Math.min(...hs))} bis ${fmt0(Math.max(...hs))} %` : '–'}
      ];
    }

    _klima() {
      const rooms = this._cfg.rooms, r = rooms[this._room] || rooms[0];
      const st = this._klimaRoomState(r), t = this._roomTemp(r), h = this._roomHum(r), cf = this._comfort(t, h, r);
      const mode = this._modeOf(r), rmr = this._rmRooms?.[this._area(r)] || {};
      const until = mode !== 'schedule' && (st.cl.override_until || rmr.until) ? new Date(st.cl.override_until || rmr.until) : null;
      const untilTxt = until && Number.isFinite(until.getTime()) ? ' bis ' + hhmm(until) : ' bis zum nächsten Zeitplanwechsel';
      const modeTxt = mode === 'schedule' ? '<b>Zeitplan läuft</b>' : mode === 'boost' ? `<b>Komfort ${fmt(rmr.comfort ?? st.target)}°</b>${untilTxt}` : mode === 'eco' ? `<b>Eco ${fmt(rmr.eco ?? st.target)}°</b>${untilTxt}` : `<b>Eigene Temperatur ${fmt(st.target)}°</b>${untilTxt}`;
      const modeBtns = [['schedule', 'Zeitplan'], ['boost', 'Komfort' + (rmr.comfort != null ? ' ' + fmt(rmr.comfort) + '°' : '')], ['eco', 'Eco' + (rmr.eco != null ? ' ' + fmt(rmr.eco) + '°' : '')]].map(([k, l]) => `<button class="range ${mode === k ? 'sel' : ''}" data-act="mode" data-m="${k}" aria-pressed="${mode === k}">${l}</button>`).join('');
      const {rm, loading} = this._series();
      const svg = this._chartSvg(this._wide ? 800 : 340, this._wide ? 280 : 190);
      const roomBtns = rooms.map((x, i) => { const s = this._klimaRoomState(x); return `<button class="room ${i === this._room ? 'sel' : ''}" data-act="room" data-i="${i}" aria-pressed="${i === this._room}"><span class="rn"><b>${esc(x.short || x.name)}</b><span class="rs ${s.open ? 'w' : ''}">${esc(s.text)}${this._roomHum(x) !== null ? ' · ' + fmt0(this._roomHum(x)) + ' %' : ''}</span></span>${s.heating || s.open ? '<i></i>' : ''}<span class="rt">${fmt(this._roomTemp(x))}°</span></button>`; }).join('');
      const ranges = [['24h', 'Heute'], ['7d', '7 Tage']].map(([k, l]) => `<button class="range ${this._range === k ? 'sel' : ''}" data-act="range" data-r="${k}">${l}</button>`).join('');
      const stats = this._stats().map(s => `<div><small>${esc(s.k)}</small><b>${esc(s.v)}</b></div>`).join('');
      return `<div class="page klima-page">
        <div class="side"><button class="back" data-act="home">‹ Zuhause</button><h1 class="serif" style="display:none">Raumklima</h1><div class="rooms">${roomBtns}</div></div>
        <div class="klima">
          <div class="big"><div><p class="label" style="letter-spacing:.08em;text-transform:none">${esc(r.name)}</p><p class="t">${fmt(t)}°</p><p class="sub">${esc(st.text)}${h !== null ? ` · <b>${fmt0(h)} % Feuchte</b>` : ''}</p></div>
            ${r.climate ? `<div class="setp"><button class="round" data-act="temp" data-d="-1" aria-label="Solltemperatur senken">−</button><span class="sv" aria-live="polite">${fmt(st.target)}°</span><button class="round acc" data-act="temp" data-d="1" aria-label="Solltemperatur erhöhen">+</button></div>` : ''}</div>
          ${r.climate ? `<div class="mode"><p class="mode-now"><i class="${mode === 'schedule' ? '' : 'on'}"></i><span>${modeTxt}</span></p><div class="ranges">${modeBtns}</div></div>` : ''}
          <section class="card"><div class="card-head"><div class="ranges">${ranges}</div><span class="muted" style="font-size:12px">${loading ? (svg ? 'aktualisiert …' : 'lädt …') : ''}</span></div>
            <div class="chart">${svg || `<p class="empty">${loading || !rm ? 'Verlauf wird geladen …' : 'Noch kein Verlauf vorhanden'}</p>`}</div>
            <p class="readout" aria-live="polite">${svg ? 'Tippe oder fahre über den Verlauf für Einzelwerte' : ''}</p>
            <div class="legend"><span><i style="background:#EDEAE4"></i>Raum</span><span><i style="background:#6F6B65"></i>Soll</span><span><i style="border-top:2px dashed #7C8CA3;height:0"></i>Außen</span><span><i style="height:10px;width:10px;background:rgba(124,140,163,.3)"></i>Feuchte</span><span><i style="height:10px;width:10px;background:rgba(91,127,166,.35)"></i>Fenster offen</span><span><i style="height:6px;border-radius:2px;background:var(--acc)"></i>Heizt</span></div>
            ${rm?.err ? `<p class="err">RoomMind: ${esc(rm.err)}</p>` : ''}
          </section>
          ${this._planCard(r)}
          <div class="lower">
            <section class="comfort"><div class="ring" aria-hidden="true"><div class="zone"></div><span class="ball" style="left:${cf.x}%;top:${cf.y}%"></span><em style="top:4px;left:0;right:0;text-align:center">warm</em><em style="bottom:4px;left:0;right:0;text-align:center">kalt</em><em style="left:4px;top:calc(50% - 6px)">trocken</em><em style="right:4px;top:calc(50% - 6px)">feucht</em></div>
              <div><h2 class="label">Raumklima</h2><p class="serif">${esc(cf.label)}</p><p class="d">${esc(cf.text)}</p></div></section>
            <section class="stats" aria-label="Zusammenfassung">${stats}</section>
          </div>
        </div>
      </div>`;
    }

    _render() {
      if (!this._cfg || !this.shadowRoot) return;
      const scrollY = this.shadowRoot.querySelector('.sheet')?.scrollTop || 0;
      const act = this.shadowRoot.activeElement, kind = act?.matches?.('input[data-kind]:not([type=range])') ? act.dataset.kind : null, keep = kind ? act.selectionStart : null;
      this._wide = (this.getBoundingClientRect().width || window.innerWidth) >= 900;
      const body = !this._hass ? '<div class="page"><p class="muted">Warte auf Home Assistant …</p></div>' : this._view === 'klima' ? this._klima() : this._home();
      this.shadowRoot.innerHTML = `<style>${CSS}
        .app{--acc:${this._accent}}
        .phone-time{display:inline}
        .scenes.wide{display:none}
        @container (min-width: 900px){.phone-time{display:none}.scenes.wide{display:grid}.scenes.narrow{display:none}.klima-page .side h1{display:block!important}}
      </style><div class="app">${body}${this._sheetHtml()}${this._msg ? `<div class="toast" role="status">${esc(this._msg)}</div>` : ''}</div>`;
      const sh = this.shadowRoot.querySelector('.sheet'); if (sh && scrollY) sh.scrollTop = scrollY;
      if (kind) { const inp = this.shadowRoot.querySelector(`input[data-kind="${kind}"]`); if (inp) { inp.focus(); try { inp.setSelectionRange(keep, keep); } catch (_) {} } }
    }
  }

  if (!customElements.get('onyx-klar-dashboard')) customElements.define('onyx-klar-dashboard', OnyxKlarDashboard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some(c => c.type === 'onyx-klar-dashboard')) window.customCards.push({type: 'onyx-klar-dashboard', name: 'Onyx Klar Dashboard', description: 'Ruhige Startseite mit Raumklima (RoomMind).'});
  console.info(`%c ONYX KLAR %c ${VERSION} `, 'background:#C9A96E;color:#141210;font-weight:600', 'background:#151517;color:#EDEAE4');
})();
