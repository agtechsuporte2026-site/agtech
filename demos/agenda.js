/* Agenda AG Tech — componente de agendamento reutilizável.
   Uso: <div id="agenda"></div> + window.AGENDA = {...} antes de carregar este arquivo.
   Configuração:
     services: [["Nome", "R$ 40", 30], ...]   (nome, preço, duração em minutos)
     hours:    {0:null, 1:[9,18], 2:[[9,12],[14,18]], ...}  (0=domingo … 6=sábado; null = fechado; vários períodos permitidos)
     step:     30                             (intervalo entre horários, em minutos)
     days:     30                             (quantos dias à frente pode agendar)
     whatsapp: "5593999999999"
     prefix:   ""                             (texto opcional no início da mensagem)
   Cores: usa as variáveis CSS --ag-accent, --ag-on-accent, --ag-card, --ag-line, --ag-text, --ag-muted, --ag-soft
*/
(function () {
  const C = window.AGENDA, root = document.getElementById("agenda");
  if (!C || !root) return;
  const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const WS = ["D", "S", "T", "Q", "Q", "S", "S"];
  const MO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const pad = n => String(n).padStart(2, "0");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const last = new Date(today); last.setDate(last.getDate() + (C.days || 30));
  const S = { svc: null, date: null, time: null, view: new Date(today.getFullYear(), today.getMonth(), 1) };

  const css = document.createElement("style");
  css.textContent = `
  .ag{display:grid;grid-template-columns:1fr 1fr;gap:20px;color:var(--ag-text)}
  .ag-col{display:grid;gap:20px;align-content:start}
  .ag-box{background:var(--ag-card);border:1px solid var(--ag-line);border-radius:20px;padding:22px}
  .ag h4{font-size:15px;font-weight:800;margin:0 0 14px;display:flex;align-items:center;gap:10px;font-family:inherit;letter-spacing:0}
  .ag h4 i{font-style:normal;width:26px;height:26px;border-radius:50%;background:var(--ag-accent);color:var(--ag-on-accent);display:grid;place-items:center;font-size:13px}
  .ag button{font:inherit;cursor:pointer;color:inherit}
  .ag-svcs{display:grid;gap:8px}
  .ag-svc{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;padding:12px 14px;border-radius:12px;border:1px solid var(--ag-line);background:transparent}
  .ag-svc small{display:block;color:var(--ag-muted);font-size:12px}
  .ag-svc b{white-space:nowrap}
  .ag-svc.on,.ag-day.on,.ag-time.on{background:var(--ag-accent);border-color:var(--ag-accent);color:var(--ag-on-accent)}
  .ag-svc.on small{color:inherit;opacity:.8}
  .ag-cal-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-weight:800;text-transform:capitalize}
  .ag-cal-h button{width:34px;height:34px;border-radius:10px;border:1px solid var(--ag-line);background:transparent;font-size:16px}
  .ag-cal-h button:disabled{opacity:.3;cursor:default}
  .ag-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;text-align:center}
  .ag-wd{font-size:12px;color:var(--ag-muted);font-weight:700;padding:4px 0}
  .ag-day{aspect-ratio:1;border-radius:10px;border:1px solid var(--ag-line);background:transparent;font-weight:700;font-size:14px}
  .ag-day:disabled{opacity:.25;cursor:not-allowed;border-color:transparent;text-decoration:line-through}
  .ag-day.today:not(.on){border-color:var(--ag-accent)}
  .ag-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:8px}
  .ag-time{padding:10px 0;border-radius:10px;border:1px solid var(--ag-line);background:transparent;font-weight:700;font-size:14px}
  .ag-empty{color:var(--ag-muted);font-size:14px;padding:6px 0}
  .ag input{width:100%;font:inherit;padding:13px 14px;border-radius:12px;border:1px solid var(--ag-line);background:var(--ag-soft);color:inherit;outline:none}
  .ag input:focus{border-color:var(--ag-accent)}
  .ag-sum{margin:14px 0;padding:14px;border-radius:12px;background:var(--ag-soft);font-size:14px;line-height:1.7}
  .ag-sum span{color:var(--ag-muted)}
  .ag-go{width:100%;display:flex;justify-content:center;align-items:center;gap:10px;padding:15px;border:0;border-radius:14px;background:#25d366;color:#04210f !important;font-weight:800;font-size:16px}
  .ag-go:disabled{opacity:.4;cursor:not-allowed}
  .ag-hint{font-size:12px;color:var(--ag-muted);margin-top:10px;text-align:center}
  @media(max-width:820px){.ag{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  function allowedDay(d) { return d >= today && d <= last && !!C.hours[d.getDay()]; }
  function slots(d) {
    const h = C.hours[d.getDay()]; if (!h) return [];
    const ranges = Array.isArray(h[0]) ? h : [h];   /* aceita [9,18] ou [[9,12],[14,18]] */
    const dur = S.svc ? S.svc[2] : C.step, out = [], now = new Date();
    for (const r of ranges) for (let m = r[0] * 60; m + dur <= r[1] * 60; m += C.step) {
      const t = new Date(d); t.setHours(0, m, 0, 0);
      if (t - now > 30 * 60000) out.push(pad(Math.floor(m / 60)) + ":" + pad(m % 60));
    }
    return out;
  }
  const same = (a, b) => a && b && a.getTime() === b.getTime();

  function calendar() {
    const v = S.view, y = v.getFullYear(), mo = v.getMonth();
    const first = new Date(y, mo, 1).getDay(), n = new Date(y, mo + 1, 0).getDate();
    const prevOk = new Date(y, mo, 0) >= today, nextOk = new Date(y, mo + 1, 1) <= last;
    let g = WS.map(w => `<div class="ag-wd">${w}</div>`).join("") + "<div></div>".repeat(first);
    for (let i = 1; i <= n; i++) {
      const d = new Date(y, mo, i), ok = allowedDay(d);
      g += `<button class="ag-day${same(d, S.date) ? " on" : ""}${same(d, today) ? " today" : ""}" data-day="${i}" ${ok ? "" : "disabled"} aria-label="${i} de ${MO[mo]}">${i}</button>`;
    }
    return `<div class="ag-cal-h"><button data-nav="-1" ${prevOk ? "" : "disabled"} aria-label="Mês anterior">‹</button><span>${MO[mo]} ${y}</span><button data-nav="1" ${nextOk ? "" : "disabled"} aria-label="Próximo mês">›</button></div><div class="ag-grid">${g}</div>`;
  }
  function times() {
    if (!S.date) return `<div class="ag-empty">Escolha um dia no calendário.</div>`;
    const s = slots(S.date);
    if (!s.length) return `<div class="ag-empty">Sem horários disponíveis nesse dia. Escolha outro.</div>`;
    return `<div class="ag-times">${s.map(t => `<button class="ag-time${t === S.time ? " on" : ""}" data-time="${t}">${t}</button>`).join("")}</div>`;
  }
  function summary() {
    const d = S.date ? `${WD[S.date.getDay()]}, ${pad(S.date.getDate())}/${pad(S.date.getMonth() + 1)}` : "—";
    return `<span>Serviço:</span> ${S.svc ? S.svc[0] + " (" + S.svc[1] + ")" : "—"}<br><span>Dia:</span> ${d}<br><span>Horário:</span> ${S.time || "—"}`;
  }
  function render() {
    const name = (root.querySelector(".ag input") || {}).value || "";
    root.innerHTML = `<div class="ag">
      <div class="ag-col">
        <div class="ag-box"><h4><i>1</i>Escolha o serviço</h4><div class="ag-svcs">${C.services.map((s, i) =>
          `<button class="ag-svc${S.svc === s ? " on" : ""}" data-svc="${i}"><span>${s[0]}<small>${s[2]} min</small></span><b>${s[1]}</b></button>`).join("")}</div></div>
      </div>
      <div class="ag-col">
        <div class="ag-box"><h4><i>2</i>Escolha o dia</h4>${calendar()}</div>
        <div class="ag-box"><h4><i>3</i>Escolha o horário</h4>${times()}</div>
        <div class="ag-box"><h4><i>4</i>Seu nome</h4><input type="text" placeholder="Como podemos te chamar?" value="${name.replace(/"/g, "&quot;")}" maxlength="60">
          <div class="ag-sum">${summary()}</div>
          <button class="ag-go" disabled>Confirmar pelo WhatsApp</button>
          <div class="ag-hint">Você vai confirmar o agendamento numa conversa no WhatsApp.</div></div>
      </div></div>`;
    check();
  }
  function check() {
    const b = root.querySelector(".ag-go"), name = root.querySelector(".ag input").value.trim();
    b.disabled = !(S.svc && S.date && S.time && name);
  }
  root.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t || t.disabled) return;
    if (t.dataset.svc) { S.svc = C.services[+t.dataset.svc]; if (S.time && S.date && !slots(S.date).includes(S.time)) S.time = null; }
    else if (t.dataset.nav) { S.view = new Date(S.view.getFullYear(), S.view.getMonth() + +t.dataset.nav, 1); }
    else if (t.dataset.day) { S.date = new Date(S.view.getFullYear(), S.view.getMonth(), +t.dataset.day); S.time = null; }
    else if (t.dataset.time) { S.time = t.dataset.time; }
    else if (t.classList.contains("ag-go")) {
      const name = root.querySelector(".ag input").value.trim(), d = S.date;
      const msg = `${C.prefix || ""}Olá! Gostaria de agendar:\n• Serviço: ${S.svc[0]} (${S.svc[1]})\n• Dia: ${WD[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}\n• Horário: ${S.time}\n• Nome: ${name}`;
      window.open("https://wa.me/" + C.whatsapp + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
      return;
    } else return;
    render();
    const focus = t.dataset.day ? ".ag-times" : null;
    if (focus && window.innerWidth < 820) { const el = root.querySelector(focus); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });
  root.addEventListener("input", e => { if (e.target.matches(".ag input")) check(); });
  render();
})();
