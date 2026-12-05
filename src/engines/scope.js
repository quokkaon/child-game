// Scope — 화면/게임 단위 수명 관리. 타이머·이벤트 리스너·애니메이션·비동기 흐름을 한 번에 정리합니다.
// 게임 이동 시 이전 scope.dispose()가 호출되어 남은 타이머/리스너/대기 중인 흐름이 모두 중단됩니다.
KX.createScope = (name) => {
  let alive = true;
  const disposers = new Set();
  const sc = {
    name,
    get alive() { return alive; },
    onDispose(fn) { if (!alive) { try { fn(); } catch (e) {} return () => {}; } disposers.add(fn); return () => disposers.delete(fn); },
    timeout(fn, ms) { const t = setTimeout(() => { off(); if (alive) fn(); }, ms); const off = sc.onDispose(() => clearTimeout(t)); return () => { clearTimeout(t); off(); }; },
    interval(fn, ms) { const t = setInterval(() => alive && fn(), ms); const off = sc.onDispose(() => clearInterval(t)); return () => { clearInterval(t); off(); }; },
    listen(target, ev, fn, opts) { target.addEventListener(ev, fn, opts); return sc.onDispose(() => target.removeEventListener(ev, fn, opts)); },
    raf(fn) { let id = requestAnimationFrame(function loop(t) { if (!alive) return; if (fn(t) !== false) id = requestAnimationFrame(loop); }); sc.onDispose(() => cancelAnimationFrame(id)); },
    // scope가 살아있을 때만 이어지는 Promise. 정리되면 영원히 대기(이후 코드 실행 안 됨).
    guard(p) { return new Promise((resolve, reject) => { Promise.resolve(p).then((v) => alive && resolve(v), (e) => alive && reject(e)); }); },
    wait(ms) { return new Promise((resolve) => sc.timeout(resolve, ms)); },
    animate(el, frames, opts) {
      if (!el || !el.animate) return Promise.resolve();
      const a = el.animate(frames, opts);
      const off = sc.onDispose(() => { try { a.cancel(); } catch (e) {} });
      return sc.guard(a.finished.then(() => off(), () => off()));
    },
    child(n) { const c = KX.createScope(n); sc.onDispose(() => c.dispose()); return c; },
    dispose() {
      if (!alive) return; alive = false;
      for (const fn of [...disposers].reverse()) { try { fn(); } catch (e) { console.error('[KX] dispose', e); } }
      disposers.clear();
    },
  };
  return sc;
};
