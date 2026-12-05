// Navigation Engine — 페이지 새로고침 없이 화면을 전환합니다.
// 전환 시 이전 화면의 scope(타이머·리스너·애니메이션·대기 흐름), 음성 출력/인식, 효과 레이어를 모두 정리합니다.
KX.createNav = (app) => {
  let current = null;   // { kind: 'home'|'game', id, scope, game }
  let lockUntil = 0, lockId = null;

  function teardown() {
    if (!current) return;
    try { current.scope.dispose(); } catch (e) { console.error('[KX] teardown', e); }
    current = null;
    app.speech.stopAll();
    app.fxLayer.innerHTML = '';
    app.hideSuggestions();
    app.char.setState('default');
    app.char.hideBubble();
    app.scene.className = 'kx-scene';
    app.scene.innerHTML = '';
    app.setGuide('');
    app.root.classList.remove('kx-input-locked');
  }

  function makeCtx(id, meta, params, scope) {
    let guide = '';
    const ctx = {
      id, meta, params: params || {}, data: meta.data || {}, root: app.scene, sc: scope,
      anim: app.anim, audio: app.audio, art: KX.art, api: {},
      settings: app.settings,
      get difficulty() { return app.difficultyOf(id); },
      get level() { return (meta.difficulty && meta.difficulty.levels[app.difficultyOf(id)]) || {}; },
      say: (text, opts) => scope.guard(app.say(text, opts)),
      line: (k, v) => app.dialogue.line(k, v),
      setGuide: (t) => { guide = t; app.setGuide(t); },
      guide: () => guide,
      react: (st, ms) => app.char.react(st, ms),
      async praise(el, text) {
        app.audio.play('success');
        app.anim.sparkle(scope, el);
        app.char.react('happy', 1800);
        await ctx.say(text || app.dialogue.line('praise'));
      },
      activity: () => app.activity(),
      autoListen: () => app.autoListen(),
      lockInput: (v) => app.root.classList.toggle('kx-input-locked', !!v),
      logDone: () => app.storage.logActivity(id, 'done'),
      gameData: (gid) => (KX.games.meta(gid) || {}).data || {},
      go: (gid, p) => go(gid, p),
      // 한 묶음 완료: 기록 → 짧은 마무리 → 다른 놀이 제안 (강제 이동 없음, 오래 반응이 없으면 기지로)
      async complete(opts = {}) {
        ctx.logDone();
        if (app.restDue()) { app.rest(); return; }
        await ctx.say(app.dialogue.line('bundle_done'));
        const next = [...(meta.next || [])];
        if (!opts.stay) next.unshift(id);
        app.showSuggestions(next, { includeHome: true });
        app.autoListen();
        if (!opts.stay) scope.timeout(() => { if (app.screen === 'game') home(); }, 30000);
      },
    };
    return ctx;
  }

  function go(id, params) {
    // 같은 놀이를 연달아 누른 경우(연속 터치)만 무시합니다. 다른 놀이 요청은 바로 처리합니다.
    const now = Date.now();
    if (now < lockUntil && lockId === id) return false;
    lockUntil = now + 800; lockId = id;
    const meta = KX.games.meta(id);
    const mod = KX.games.module(id);
    if (!meta || !mod) return false;
    teardown();
    app.screen = 'game';
    app.root.dataset.screen = 'game';
    const scope = KX.createScope(id);
    const ctx = makeCtx(id, meta, params, scope);
    let game;
    try { game = mod.create(ctx); } catch (e) { return fail(e); }
    current = { kind: 'game', id, scope, game, ctx };
    app.storage.logActivity(id, 'play');
    app.activity();
    Promise.resolve().then(() => game.start()).catch(fail);
    return true;
  }
  function fail(e) {
    console.error('[KX] game error', e);
    // 오류가 나도 아이에게는 부드럽게: 기지로 돌아갑니다.
    home({ silent: true });
    app.say(app.dialogue.line('unknown'));
    return false;
  }
  function home(opts = {}) {
    if (current && current.kind === 'home' && !opts.force) return;
    teardown();
    app.screen = 'home';
    app.root.dataset.screen = 'home';
    const scope = KX.createScope('home');
    current = { kind: 'home', id: 'home', scope };
    app.home.mount(scope, app.scene);
    if (app.restDue()) { app.rest(); return; }
    if (!opts.silent) app.greetHome(scope);
  }
  return {
    go, home, teardown,
    get current() { return current; },
    get gameId() { return current && current.kind === 'game' ? current.id : null; },
  };
};
