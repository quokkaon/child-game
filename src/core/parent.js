// Parent Settings — 보호자 확인(간단한 덧셈) 후 진입. 설정은 기기 내부에만 저장됩니다.
// 활동 기록은 '놀이 횟수'일 뿐이며 발달 평가나 진단이 아닙니다.
KX.createParent = (app) => {
  const { h, rand } = KX.util;

  function gate(onPass) {
    const a = rand(6, 9), b = rand(4, 8);
    let typed = '';
    const shown = h('div', { class: 'kx-pg-input' }, '?');
    const pad = h('div', { class: 'kx-pg-pad' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => h('button', { class: 'kx-pg-key', type: 'button', data: { n: String(n) } }, String(n))));
    const box = h('div', { class: 'kx-panel kx-pg', role: 'dialog', 'aria-label': '보호자 확인' },
      h('div', { class: 'kx-pg-title' }, '보호자 확인'),
      h('div', { class: 'kx-pg-q' }, `${a} + ${b} = `, shown),
      pad,
      h('button', { class: 'kx-btn kx-btn-ghost', type: 'button', data: { act: 'close' } }, '닫기'));
    const ov = app.openOverlay(box, 'parent-gate');
    box.addEventListener('click', (e) => {
      const k = e.target.closest('.kx-pg-key');
      if (e.target.closest('[data-act="close"]')) { app.closeOverlay(ov); return; }
      if (!k) return;
      typed += k.dataset.n;
      shown.textContent = typed;
      if (typed.length >= String(a + b).length) {
        if (Number(typed) === a + b) { app.closeOverlay(ov); onPass(); }
        else { typed = ''; shown.textContent = '?'; box.classList.add('kx-shake'); setTimeout(() => box.classList.remove('kx-shake'), 400); }
      }
    });
  }

  function panel() {
    const s = app.settings();
    const p = app.storage.getParentSettings();
    const field = (label, control, help) => h('label', { class: 'kx-field' }, h('span', { class: 'kx-field-label' }, label), control, help ? h('span', { class: 'kx-help' }, help) : null);
    const check = (key, val) => h('input', { type: 'checkbox', data: { key }, checked: !!val });
    const select = (key, val, opts) => { const el = h('select', { data: { key } }, ...opts.map(([v, l]) => h('option', { value: v }, l))); el.value = String(val); return el; };

    const chars = KX.content.characters.list.map((c) => [c.id, c.name]);
    if (app.bm.context.property?.characterImage) chars.push(['custom', '블록 설정 이미지 캐릭터']);
    const voices = app.speech.koreanVoices().map((v) => [v.voiceURI, `${v.name}${v.localService ? '' : ' (온라인)'}`]);

    const sttNote = !app.speech.sttSupported()
      ? '이 브라우저는 음성인식을 지원하지 않아요. 터치로 모든 놀이를 할 수 있어요.'
      : '켜면 아이가 마이크 버튼을 누르거나 캐릭터가 질문할 때만 잠깐 듣습니다. 상시 녹음은 하지 않고, 음성 원본·대화 내용을 이 앱이 저장하지 않아요. 단, 브라우저의 음성인식은 브라우저 제조사(예: Google, Apple) 서버에서 처리될 수 있으니 각 회사의 아동 데이터 정책을 확인한 뒤 켜 주세요.';

    const gamesReady = KX.games.all().filter((g) => g.status === 'ready' && app.isAreaVisible(g.area, true));
    const diffRows = gamesReady.map((g) => field(g.title, select(`difficulty.${g.id}`, (s.difficulty || {})[g.id] || g.difficulty.default, [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']])));
    const enableRows = gamesReady.map((g) => field(g.title, h('input', { type: 'checkbox', data: { key: `enabled.${g.id}` }, checked: !(s.disabledGames || []).includes(g.id) })));

    const act = app.storage.getActivity();
    const days = Object.keys(act.days).sort().reverse().slice(0, 7);
    const titleOf = (id) => (KX.games.meta(id) || {}).title || id;
    const logTable = days.length
      ? h('table', { class: 'kx-log' }, h('tr', {}, h('th', {}, '날짜'), h('th', {}, '놀이'), h('th', {}, '시작'), h('th', {}, '끝까지')),
        ...days.flatMap((d) => Object.entries(act.days[d]).map(([gid, v]) => h('tr', {}, h('td', {}, d), h('td', {}, titleOf(gid)), h('td', {}, String(v.played)), h('td', {}, String(v.done))))))
      : h('p', { class: 'kx-help' }, '아직 기록이 없어요.');
    const usedMin = Math.floor(app.storage.getPlaySeconds() / 60);

    const sc = KX.content.science_contents;
    const box = h('div', { class: 'kx-panel kx-parent', role: 'dialog', 'aria-label': '보호자 설정' },
      h('div', { class: 'kx-parent-head' }, h('strong', {}, '보호자 설정'), h('button', { class: 'kx-btn', type: 'button', data: { act: 'close' } }, '닫기')),
      h('section', {}, h('h3', {}, '캐릭터'),
        field('캐릭터', select('characterId', app.characterId(), chars)),
        field('캐릭터 이름', h('input', { type: 'text', maxlength: '8', data: { key: 'characterName' }, value: p.characterName || '', placeholder: app.character().name }), '비워 두면 기본 이름을 사용해요.')),
      h('section', {}, h('h3', {}, '음성'),
        field('음성 안내', check('voiceGuide', s.voiceGuide)),
        field('말 빠르기', select('speechRate', s.speechRate, [['0.8', '천천히'], ['0.9', '조금 천천히'], ['1', '보통'], ['1.1', '조금 빠르게']])),
        voices.length ? field('목소리', select('voiceURI', s.voiceURI || voices[0][0], voices)) : h('p', { class: 'kx-help' }, app.speech.ttsAvailable() ? '한국어 음성을 찾는 중이에요. 기기 설정에서 한국어 음성을 설치하면 더 자연스러워요.' : '이 브라우저는 음성 출력을 지원하지 않아요. 말풍선으로 안내합니다.'),
        app.micAllowedByBlock() ? h('div', {},
          field('마이크(음성인식) 사용', check('micEnabled', s.micEnabled && s.micConsent), sttNote),
          field('캐릭터가 물어본 뒤 자동으로 듣기', check('autoListen', s.autoListen), '꺼져 있으면 아이가 마이크 버튼을 누를 때만 들어요.'),
          field('기기 안에서만 인식 (지원 브라우저만)', check('onDeviceOnly', s.onDeviceOnly), '지원하지 않는 브라우저에서는 이 옵션이 무시될 수 있어요(미검증).')) : h('p', { class: 'kx-help' }, '사이트 관리자가 음성인식을 꺼 두었어요.')),
      h('section', {}, h('h3', {}, '소리'), field('효과음', check('sfx', s.sfx)), field('배경음악(잔잔한 소리)', check('bgm', s.bgm))),
      h('section', {}, h('h3', {}, '놀이 난이도'), ...diffRows),
      h('section', {}, h('h3', {}, '켜 둘 놀이'), ...enableRows),
      h('section', {}, h('h3', {}, '하루 놀이 시간'),
        field('놀이 시간', select('dailyMinutes', s.dailyMinutes, [['0', '제한 없음'], ['15', '15분'], ['20', '20분'], ['30', '30분'], ['45', '45분'], ['60', '60분']])),
        h('p', { class: 'kx-help' }, `오늘 논 시간: 약 ${usedMin}분`),
        h('button', { class: 'kx-btn', type: 'button', data: { act: 'extend' } }, '오늘 놀이 시간 다시 시작')),
      h('section', {}, h('h3', {}, '활동 기록 (최근 7일)'), h('p', { class: 'kx-help' }, '어떤 놀이를 했는지 보여 주는 기록일 뿐, 발달 평가나 진단이 아니에요.'), logTable,
        h('button', { class: 'kx-btn kx-btn-warn', type: 'button', data: { act: 'reset' } }, '기록 초기화')),
      h('section', {}, h('h3', {}, '개인정보와 과학 정보'),
        h('p', { class: 'kx-help' }, '회원가입·광고·결제가 없어요. 설정과 놀이 기록은 이 기기의 브라우저 저장소에만 저장돼요. 이름, 생년월일, 음성 녹음, 대화 내용은 저장하지 않아요.'),
        h('p', { class: 'kx-help' }, sc.planet_parent_note), h('p', { class: 'kx-help' }, sc.earth_parent_note),
        h('p', { class: 'kx-help' }, `참고 자료: NASA Science(science.nasa.gov) 행성 페이지, National Geographic Education(지구 내부 구조).`),
        h('p', { class: 'kx-help' }, `앱 버전 ${KX.version}`)));

    const ov = app.openOverlay(box, 'parent');
    box.addEventListener('change', (e) => {
      const key = e.target.dataset.key; if (!key) return;
      const cur = app.storage.getParentSettings();
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (key.startsWith('difficulty.')) { cur.difficulty = { ...(cur.difficulty || {}), [key.slice(11)]: v }; }
      else if (key.startsWith('enabled.')) { const id = key.slice(8); const set = new Set(cur.disabledGames || []); if (v) set.delete(id); else set.add(id); cur.disabledGames = [...set]; }
      else if (key === 'micEnabled') { cur.micEnabled = v; cur.micConsent = v; }
      else if (key === 'speechRate') cur.speechRate = Number(v);
      else if (key === 'dailyMinutes') cur.dailyMinutes = Number(v);
      else cur[key] = v;
      app.storage.setParentSettings(cur);
      app.applySettings();
    });
    box.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'close') { app.closeOverlay(ov); app.afterParent(); }
      else if (a.dataset.act === 'extend') { app.storage.resetPlaySecondsToday(); app.clearRest(); a.textContent = '다시 시작했어요'; }
      else if (a.dataset.act === 'reset') { if (window.confirm('놀이 기록과 오늘 놀이 시간을 지울까요?')) { app.storage.resetRecords(); app.closeOverlay(ov); panel(); } }
    });
  }
  return { open: () => gate(panel) };
};
