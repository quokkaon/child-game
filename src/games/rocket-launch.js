// 로켓 발사 — 조립 → 연료 채우기(문지르기/톡톡) → 자동 카운트다운 → 발사 → 태양계 탐험으로 자동 전환
KX.games.register({
  id: 'rocket_launch',
  create(ctx) {
    const { h } = KX.util;
    const d = ctx.data, lv = ctx.level;
    const R = KX.art.rocket;
    const ART = { engine: R.engine, body: R.body, fin: R.finL, nose: R.nose };
    const root = ctx.root;
    root.classList.add('kx-g-rocket');
    const work = h('div', { class: 'kx-work kx-space-bg' });
    const pad = h('div', { class: 'kx-rk-pad' });
    const rocket = h('div', { class: 'kx-rk-rocket' });
    const slot = (type, cls, art) => h('div', { class: `kx-slot kx-rk-slot ${cls}`, data: { drop: '', type }, 'aria-label': d.labels[type] }, h('div', { class: 'kx-ghost', html: art() }), h('div', { class: 'kx-fill' }));
    const slots = {
      engine: [slot('engine', 'kx-rk-engine', R.engine)],
      body: [slot('body', 'kx-rk-body', R.body)],
      fin: [slot('fin', 'kx-rk-fin-l', R.finL), slot('fin', 'kx-rk-fin-r', R.finR)],
      nose: [slot('nose', 'kx-rk-nose', R.nose)],
    };
    const flame = h('div', { class: 'kx-rk-flame', html: R.flame() });
    const gauge = h('div', { class: 'kx-gauge', 'aria-hidden': 'true' }, h('div', { class: 'kx-gauge-fill' }));
    rocket.append(flame, ...slots.fin, ...slots.body, ...slots.engine, ...slots.nose, gauge);
    pad.append(rocket);
    const big = h('div', { class: 'kx-countdown', 'aria-live': 'assertive' });
    work.append(pad, big);
    const tray = h('div', { class: 'kx-tray' });
    root.append(work, tray);

    const steps = d.steps.map((s) => ({ ...s, countLine: (n) => s.count_lines[n - 1] || '', distractors: lv.distractors ? ['fin'].filter((t) => t !== s.type) : [] }));
    const asm = KX.createAssembly(ctx, {
      root, tray, slots, steps, labels: d.labels, wrongLine: d.wrong,
      makePart: (t) => ART[t](),
      onAttach: (type, s) => { s.querySelector('.kx-fill').innerHTML = s.querySelector('.kx-ghost').innerHTML; },
    });

    // ---- 연료 채우기: 펌프 위를 문지르거나 톡톡 누르기 (길게 누르기 필수 아님) ----
    function fuel() {
      return new Promise((resolve) => {
        tray.innerHTML = '';
        const pump = h('div', { class: 'kx-pump kx-touch kx-glow', role: 'button', 'aria-label': '연료 펌프', html: R.pump() });
        tray.append(pump);
        const need = lv.fuelTaps || 8;
        let level = 0, rub = 0, said = false, done = false, down = null;
        const fill = gauge.querySelector('.kx-gauge-fill');
        gauge.classList.add('kx-show');
        const hints = KX.createHints(ctx, { highlight: () => pump.classList.add('kx-glow'), clear: () => {}, demo: () => ctx.anim.demoHand(ctx.sc, pump), hint: () => ctx.say(d.fuel_prompt) });
        hints.reset();
        const add = (amt) => {
          if (done) return;
          level = Math.min(need, level + amt);
          fill.style.height = `${(level / need) * 100}%`;
          ctx.audio.play('fuel'); ctx.activity(); hints.activity();
          ctx.anim.bounce(ctx.sc, pump, 1.06);
          if (!said && level >= need / 2) { said = true; ctx.say(d.fuel_half); }
          if (level >= need) { done = true; hints.pause(); pump.classList.remove('kx-glow'); resolve(); }
        };
        ctx.sc.listen(pump, 'pointerdown', (e) => { if (down !== null) return; down = e.pointerId; rub = 0; try { pump.setPointerCapture(e.pointerId); } catch (er) {} add(1); });
        ctx.sc.listen(pump, 'pointermove', (e) => { if (e.pointerId !== down) return; rub += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (rub > 60) { rub = 0; add(0.5); } });
        const up = (e) => { if (e.pointerId === down) down = null; };
        ctx.sc.listen(pump, 'pointerup', up); ctx.sc.listen(pump, 'pointercancel', up);
        ctx.api.fuelAdd = add;
      });
    }

    async function start() {
      ctx.setGuide(d.intro);
      await ctx.say(d.intro);
      await asm.run();
      ctx.setGuide(d.fuel_prompt);
      const filled = fuel();
      await ctx.say(d.fuel_prompt);
      await ctx.sc.guard(filled);
      ctx.react('happy');
      await ctx.say(d.fuel_done);
      tray.innerHTML = '';
      ctx.lockInput(true);
      // 자동 카운트다운
      await ctx.say(d.countdown_intro);
      for (let n = lv.countFrom || 5; n >= 1; n--) {
        big.textContent = String(n);
        big.classList.remove('kx-pop'); void big.offsetWidth; big.classList.add('kx-pop');
        ctx.audio.play('count');
        await Promise.all([ctx.say(String(n), { rate: 1.1 }), ctx.sc.wait(900)]);
      }
      big.textContent = '';
      rocket.classList.add('kx-launch');
      ctx.audio.play('launch');
      ctx.react('cheer', 3000);
      ctx.say(d.launch);
      await ctx.sc.animate(rocket, [{ transform: 'translateY(0)' }, { transform: 'translateY(4%)', offset: 0.15 }, { transform: 'translateY(-160%)' }], { duration: ctx.anim.dur(2400), easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
      ctx.logDone();
      ctx.go('solar_system', { arrival: true });
    }
    const api = {
      start,
      onVoice(r) {
        const words = { 엔진: 'engine', 몸통: 'body', 날개: 'fin', 머리: 'nose', 뾰족: 'nose' };
        for (const [w, t] of Object.entries(words)) if (r.compact.includes(w) && asm.sendType(t)) return true;
        if (/연료|채워|넣어|주유/.test(r.compact) && api.fuelAdd) { api.fuelAdd(2); return true; }
        if (/발사/.test(r.compact)) return true; // 발사는 준비가 끝나면 자동으로 진행
        return false;
      },
      hint() { asm.hints.now(); },
    };
    ctx.api = api;
    return api;
  },
});
