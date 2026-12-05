// 임시 그래픽 리소스 (SVG 문자열). 실제 일러스트가 준비되면 이미지 URL로 교체합니다 (ASSET_LIST.md 참고).
// 모든 그래픽은 배경과 분리된 독립 레이어로 사용합니다.
KX.art = (() => {
  let uid = 0;
  const id = (p) => `kx${p}${++uid}`;
  const svg = (vb, body, cls = '') => `<svg class="kx-svg ${cls}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`;

  // ---------- 캐릭터 (상태별 표정은 data-state + CSS로 전환) ----------
  const MOUTHS = `
    <g class="kx-m kx-m-default"><path d="M82 128 Q100 140 118 128" stroke="#2B2D42" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <g class="kx-m kx-m-talk"><ellipse cx="100" cy="131" rx="12" ry="8" fill="#2B2D42"/><ellipse cx="100" cy="134" rx="6" ry="3" fill="#FF7A8A"/></g>
    <g class="kx-m kx-m-happy"><path d="M78 124 Q100 152 122 124 Z" fill="#2B2D42"/><path d="M90 136 Q100 144 110 136" fill="#FF7A8A"/></g>
    <g class="kx-m kx-m-think"><path d="M86 132 L114 128" stroke="#2B2D42" stroke-width="5" stroke-linecap="round"/></g>
    <g class="kx-m kx-m-rest"><path d="M88 130 Q100 136 112 130" stroke="#2B2D42" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    <g class="kx-m kx-m-listen"><circle cx="100" cy="131" r="7" fill="#2B2D42"/></g>`;
  const EYES = (y, r, gap = 26) => `
    <g class="kx-eyes kx-eyes-open"><circle cx="${100 - gap}" cy="${y}" r="${r}" fill="#2B2D42"/><circle cx="${100 + gap}" cy="${y}" r="${r}" fill="#2B2D42"/>
      <circle cx="${100 - gap + 4}" cy="${y - 4}" r="${r / 3}" fill="#fff"/><circle cx="${100 + gap + 4}" cy="${y - 4}" r="${r / 3}" fill="#fff"/></g>
    <g class="kx-eyes kx-eyes-happy"><path d="M${100 - gap - r} ${y + 3} Q${100 - gap} ${y - r - 4} ${100 - gap + r} ${y + 3}" stroke="#2B2D42" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M${100 + gap - r} ${y + 3} Q${100 + gap} ${y - r - 4} ${100 + gap + r} ${y + 3}" stroke="#2B2D42" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <g class="kx-eyes kx-eyes-closed"><path d="M${100 - gap - r} ${y} Q${100 - gap} ${y + r} ${100 - gap + r} ${y}" stroke="#2B2D42" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M${100 + gap - r} ${y} Q${100 + gap} ${y + r} ${100 + gap + r} ${y}" stroke="#2B2D42" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
  const ARMS = (c) => `
    <g class="kx-arm kx-arm-l"><path d="M44 150 Q22 160 20 182" stroke="${c}" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="20" cy="184" r="10" fill="${c}"/></g>
    <g class="kx-arm kx-arm-r"><path d="M156 150 Q178 160 180 182" stroke="${c}" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="180" cy="184" r="10" fill="${c}"/></g>`;

  function robot(theme) {
    const p = theme.primary || '#4F7CFF', s = theme.secondary || '#FFB547';
    return svg('0 0 200 230', `
      <g class="kx-char-body">
        <line x1="100" y1="22" x2="100" y2="44" stroke="#8D99AE" stroke-width="6"/><circle class="kx-antenna" cx="100" cy="18" r="10" fill="${s}"/>
        ${ARMS(p)}
        <rect x="46" y="140" width="108" height="72" rx="26" fill="${p}"/>
        <rect x="80" y="160" width="40" height="30" rx="10" fill="#fff" opacity="0.85"/><circle cx="100" cy="175" r="8" fill="${s}"/>
        <rect x="28" y="42" width="144" height="112" rx="46" fill="#EDF2FB" stroke="${p}" stroke-width="8"/>
        <rect x="18" y="80" width="16" height="36" rx="8" fill="${s}"/><rect x="166" y="80" width="16" height="36" rx="8" fill="${s}"/>
        <ellipse cx="62" cy="116" rx="11" ry="7" fill="#FF9FB0" opacity="0.6"/><ellipse cx="138" cy="116" rx="11" ry="7" fill="#FF9FB0" opacity="0.6"/>
        ${EYES(92, 12)}${MOUTHS}
      </g>`, 'kx-char-svg');
  }
  function alien(theme) {
    const p = theme.primary || '#33B679', s = theme.secondary || '#B57BFF';
    return svg('0 0 200 230', `
      <g class="kx-char-body">
        <line x1="70" y1="50" x2="56" y2="18" stroke="${p}" stroke-width="6"/><circle class="kx-antenna" cx="54" cy="14" r="9" fill="${s}"/>
        <line x1="130" y1="50" x2="144" y2="18" stroke="${p}" stroke-width="6"/><circle class="kx-antenna" cx="146" cy="14" r="9" fill="${s}"/>
        ${ARMS(p)}
        <path d="M52 212 Q48 140 100 138 Q152 140 148 212 Z" fill="${p}"/>
        <circle cx="100" cy="182" r="14" fill="${s}" opacity="0.8"/>
        <ellipse cx="100" cy="96" rx="78" ry="64" fill="${p}"/>
        <ellipse cx="100" cy="96" rx="64" ry="50" fill="#E9FFF3" opacity="0.35"/>
        <ellipse cx="60" cy="118" rx="11" ry="7" fill="#FF9FB0" opacity="0.6"/><ellipse cx="140" cy="118" rx="11" ry="7" fill="#FF9FB0" opacity="0.6"/>
        ${EYES(92, 15, 30)}${MOUTHS}
      </g>`, 'kx-char-svg');
  }

  // ---------- 아이콘 ----------
  const icons = {
    home: svg('0 0 64 64', '<path d="M10 30 L32 10 L54 30" stroke="currentColor" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 28 V54 H48 V28" fill="currentColor" opacity="0.9"/><rect x="27" y="38" width="10" height="16" rx="3" fill="#fff"/>'),
    mic: svg('0 0 64 64', '<rect x="22" y="6" width="20" height="34" rx="10" fill="currentColor"/><path d="M14 30 Q14 48 32 48 Q50 48 50 30" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/><line x1="32" y1="48" x2="32" y2="58" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'),
    micOff: svg('0 0 64 64', '<rect x="22" y="6" width="20" height="34" rx="10" fill="currentColor" opacity="0.5"/><path d="M14 30 Q14 48 32 48 Q50 48 50 30" stroke="currentColor" stroke-width="5" fill="none" opacity="0.5"/><line x1="10" y1="10" x2="54" y2="56" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>'),
    speaker: svg('0 0 64 64', '<path d="M8 24 H20 L34 12 V52 L20 40 H8 Z" fill="currentColor"/><path d="M42 22 Q50 32 42 42" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M48 14 Q62 32 48 50" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/>'),
    gear: svg('0 0 64 64', '<circle cx="32" cy="32" r="12" fill="none" stroke="currentColor" stroke-width="6"/><g stroke="currentColor" stroke-width="7" stroke-linecap="round"><line x1="32" y1="6" x2="32" y2="14"/><line x1="32" y1="50" x2="32" y2="58"/><line x1="6" y1="32" x2="14" y2="32"/><line x1="50" y1="32" x2="58" y2="32"/><line x1="13" y1="13" x2="19" y2="19"/><line x1="45" y1="45" x2="51" y2="51"/><line x1="13" y1="51" x2="19" y2="45"/><line x1="45" y1="19" x2="51" y2="13"/></g>'),
    hand: svg('0 0 64 64', '<path d="M24 34 V12 a5 5 0 0 1 10 0 V30 l2-1 V24 a5 5 0 0 1 10 0 V32 a5 5 0 0 1 10 0 V44 Q56 60 40 60 H34 Q24 60 18 50 L10 38 a5 5 0 0 1 8-6 Z" fill="#FFE0BD" stroke="#5C4033" stroke-width="3" stroke-linejoin="round"/>'),
    sun: svg('0 0 64 64', '<circle cx="32" cy="32" r="14" fill="#FFC93C"/><g stroke="#FFC93C" stroke-width="5" stroke-linecap="round"><line x1="32" y1="4" x2="32" y2="12"/><line x1="32" y1="52" x2="32" y2="60"/><line x1="4" y1="32" x2="12" y2="32"/><line x1="52" y1="32" x2="60" y2="32"/></g>'),
    star: (c = '#FFD166') => svg('0 0 64 64', `<path d="M32 4 L40 24 L62 25 L45 39 L51 60 L32 48 L13 60 L19 39 L2 25 L24 24 Z" fill="${c}" stroke="#E0A800" stroke-width="2" stroke-linejoin="round"/>`),
    lock: svg('0 0 64 64', '<rect x="14" y="28" width="36" height="28" rx="6" fill="currentColor"/><path d="M22 28 V20 a10 10 0 0 1 20 0 V28" stroke="currentColor" stroke-width="6" fill="none"/>'),
    cone: svg('0 0 64 64', '<path d="M26 8 H38 L52 54 H12 Z" fill="#FF8C42"/><path d="M22 24 H42 L45 34 H19 Z" fill="#fff"/><rect x="6" y="52" width="52" height="8" rx="3" fill="#5C5C5C"/>'),
  };

  // ---------- 탐험기지 건물 ----------
  const places = {
    robot_lab: (c) => svg('0 0 240 200', `<rect x="20" y="60" width="200" height="130" rx="20" fill="#DCE6FF" stroke="#4F7CFF" stroke-width="6"/><path d="M20 80 Q120 0 220 80" fill="#4F7CFF"/>
      <rect x="92" y="96" width="56" height="94" rx="12" fill="#4F7CFF"/><circle cx="120" cy="54" r="16" fill="#FFB547"/>
      <g transform="translate(36 98)"><rect width="44" height="40" rx="10" fill="#fff"/><circle cx="14" cy="18" r="5" fill="#2B2D42"/><circle cx="30" cy="18" r="5" fill="#2B2D42"/><rect x="12" y="28" width="20" height="4" rx="2" fill="#2B2D42"/></g>
      <g transform="translate(160 98)"><circle cx="22" cy="20" r="18" fill="#fff"/><g stroke="#8D99AE" stroke-width="5"><line x1="22" y1="0" x2="22" y2="40"/><line x1="2" y1="20" x2="42" y2="20"/></g><circle cx="22" cy="20" r="8" fill="#8D99AE"/></g>`),
    space_center: () => svg('0 0 240 200', `<rect x="10" y="150" width="220" height="40" rx="12" fill="#B8C4D9"/><path d="M120 10 Q150 50 150 110 L150 150 H90 L90 110 Q90 50 120 10 Z" fill="#fff" stroke="#E63946" stroke-width="6"/>
      <circle cx="120" cy="80" r="14" fill="#7EC8E3" stroke="#457B9D" stroke-width="4"/><path d="M90 120 L66 152 H90 Z M150 120 L174 152 H150 Z" fill="#E63946"/><path d="M104 150 Q120 190 136 150 Z" fill="#FFB547"/>
      <rect x="180" y="60" width="16" height="92" fill="#8D99AE"/><rect x="174" y="52" width="28" height="12" rx="4" fill="#5C677D"/>`),
    earth_lab: () => svg('0 0 240 200', `<rect x="30" y="110" width="180" height="80" rx="18" fill="#E3F6E8" stroke="#2E9E5B" stroke-width="6"/>
      <circle cx="120" cy="76" r="62" fill="#3A86FF"/><path d="M84 40 Q110 46 104 70 Q96 92 120 100 Q134 120 116 136 Q90 128 76 104 Q66 78 84 40 Z" fill="#38B000"/><path d="M146 30 Q170 48 160 70 Q148 84 152 104 Q170 96 180 80 Q182 50 146 30 Z" fill="#38B000"/>
      <path d="M120 76 L120 14 A62 62 0 0 1 182 76 Z" fill="#E85D04"/><path d="M120 76 L120 44 A32 32 0 0 1 152 76 Z" fill="#FFBA08"/><circle cx="120" cy="76" r="12" fill="#FFF3B0"/>
      <rect x="96" y="140" width="48" height="50" rx="10" fill="#2E9E5B"/>`),
    numbers: () => svg('0 0 240 200', `<rect x="40" y="20" width="160" height="170" rx="20" fill="#FFF1D6" stroke="#FF9F1C" stroke-width="6"/>
      <text x="80" y="90" font-size="60" font-weight="800" fill="#FF6B6B" text-anchor="middle">1</text><text x="160" y="90" font-size="60" font-weight="800" fill="#4F7CFF" text-anchor="middle">2</text>
      <text x="80" y="165" font-size="60" font-weight="800" fill="#2E9E5B" text-anchor="middle">3</text><text x="160" y="165" font-size="60" font-weight="800" fill="#B57BFF" text-anchor="middle">4</text>`),
    mart: () => svg('0 0 240 200', `<rect x="20" y="70" width="200" height="120" rx="14" fill="#FFF" stroke="#E76F51" stroke-width="6"/>
      <path d="M14 70 L40 30 H200 L226 70 Z" fill="#E76F51"/><path d="M40 30 L54 70 M80 30 L86 70 M120 30 V70 M160 30 L154 70 M200 30 L186 70" stroke="#fff" stroke-width="8"/>
      <rect x="40" y="96" width="70" height="70" rx="10" fill="#BDE0FE"/><rect x="132" y="100" width="70" height="90" rx="8" fill="#E76F51"/>
      <circle cx="60" cy="130" r="12" fill="#E63946"/><circle cx="88" cy="134" r="12" fill="#FFB703"/><circle cx="74" cy="112" r="10" fill="#38B000"/>`),
    science_lab: () => svg('0 0 240 200', `<rect x="20" y="90" width="200" height="100" rx="18" fill="#F1E9FF" stroke="#7B2CBF" stroke-width="6"/>
      <path d="M100 20 H140 M110 20 V70 L76 150 Q72 166 88 166 H152 Q168 166 164 150 L130 70 V20" fill="#E0D1FF" stroke="#7B2CBF" stroke-width="6" stroke-linejoin="round"/><path d="M88 130 H152 L162 156 H78 Z" fill="#B57BFF"/><circle cx="110" cy="120" r="6" fill="#fff"/><circle cx="128" cy="104" r="4" fill="#fff"/>`),
    hangul: () => svg('0 0 240 200', `<rect x="30" y="40" width="180" height="150" rx="20" fill="#FFE5EC" stroke="#FF5D8F" stroke-width="6"/><text x="120" y="150" font-size="96" font-weight="800" fill="#FF5D8F" text-anchor="middle">가</text>`),
    english: () => svg('0 0 240 200', `<rect x="30" y="40" width="180" height="150" rx="20" fill="#E0F7FA" stroke="#00A6C0" stroke-width="6"/><text x="120" y="150" font-size="84" font-weight="800" fill="#00A6C0" text-anchor="middle">ABC</text>`),
    creative: () => svg('0 0 240 200', `<rect x="30" y="40" width="180" height="150" rx="20" fill="#FFFBEA" stroke="#F4A261" stroke-width="6"/><circle cx="90" cy="100" r="22" fill="#E63946"/><circle cx="130" cy="90" r="22" fill="#3A86FF"/><circle cx="150" cy="130" r="22" fill="#FFBE0B"/><path d="M60 170 L170 60" stroke="#6D4C41" stroke-width="10" stroke-linecap="round"/>`),
    habits: () => svg('0 0 240 200', `<rect x="30" y="40" width="180" height="150" rx="20" fill="#E8F8F5" stroke="#2A9D8F" stroke-width="6"/><rect x="70" y="70" width="26" height="100" rx="10" fill="#2A9D8F"/><rect x="64" y="56" width="38" height="30" rx="8" fill="#fff" stroke="#2A9D8F" stroke-width="5"/><circle cx="150" cy="120" r="34" fill="#BDE0FE"/><circle cx="140" cy="110" r="8" fill="#fff"/>`),
  };

  // ---------- 행성 (색/고리/특징) ----------
  function planet(p) {
    const g = id('pg');
    const ring = p.ring ? `<ellipse cx="100" cy="100" rx="96" ry="26" fill="none" stroke="${p.ringColor || '#E9D8A6'}" stroke-width="12" opacity="0.9" transform="rotate(-18 100 100)"/>` : '';
    const ringFront = p.ring ? `<path d="M8 128 A96 26 -18 0 0 192 72" fill="none" stroke="${p.ringColor || '#E9D8A6'}" stroke-width="12" opacity="0.95" transform="rotate(0)"/>` : '';
    const bands = (p.bands || []).map((b, i) => `<ellipse cx="100" cy="${70 + i * 22}" rx="66" ry="7" fill="${b}" opacity="0.55"/>`).join('');
    const spot = p.spot ? `<ellipse cx="128" cy="116" rx="16" ry="10" fill="${p.spot}"/>` : '';
    const land = p.id === 'earth' ? '<path d="M66 64 Q90 58 92 80 Q86 100 104 108 Q110 128 92 140 Q70 132 62 110 Q54 86 66 64 Z M124 54 Q150 60 144 84 Q132 98 140 120 Q160 110 166 92 Q164 64 124 54 Z" fill="#38B000"/>' : '';
    const glow = p.id === 'sun' ? `<circle cx="100" cy="100" r="96" fill="${p.color}" opacity="0.3"/>` : '';
    return svg('-10 -10 220 220', `<defs><radialGradient id="${g}" cx="35%" cy="35%" r="70%"><stop offset="0%" stop-color="#fff" stop-opacity="0.55"/><stop offset="45%" stop-color="${p.color}"/><stop offset="100%" stop-color="${p.dark || p.color}"/></radialGradient></defs>
      ${glow}${ring}<circle cx="100" cy="100" r="70" fill="url(#${g})"/>${bands}${land}${spot}${ringFront}`, 'kx-planet-svg');
  }

  // ---------- 지구 단면 ----------
  function earthCut(layers) {
    // 바깥(지각)부터 안쪽(내핵)까지 동심원. 두께는 단순화(보호자 설명 참고).
    const r = { crust: 96, mantle: 90, outer_core: 54, inner_core: 28 };
    const circles = layers.map((l) => `<g class="kx-layer" data-layer="${l.id}"><circle cx="100" cy="100" r="${r[l.id]}" fill="${l.color}"/></g>`).join('');
    return svg('0 0 200 200', `${circles}`, 'kx-earth-cut');
  }
  function earthWhole() {
    return svg('0 0 200 200', `<circle cx="100" cy="100" r="96" fill="#3A86FF"/><path d="M60 40 Q96 50 90 80 Q80 104 104 116 Q120 140 96 168 Q60 156 44 120 Q34 80 60 40 Z" fill="#38B000"/><path d="M130 30 Q170 50 160 84 Q146 100 150 130 Q176 118 188 96 Q190 58 130 30 Z" fill="#38B000"/><ellipse cx="70" cy="56" rx="26" ry="10" fill="#fff" opacity="0.5"/>`, 'kx-earth-whole');
  }

  // ---------- 로봇 부품 ----------
  const parts = {
    body: (c) => svg('0 0 160 150', `<rect x="10" y="10" width="140" height="130" rx="30" fill="${c}"/><rect x="50" y="40" width="60" height="50" rx="12" fill="#fff" opacity="0.85"/><circle cx="66" cy="64" r="7" fill="#E63946"/><circle cx="94" cy="64" r="7" fill="#38B000"/><rect x="40" y="104" width="80" height="12" rx="6" fill="#fff" opacity="0.5"/>`),
    arm: (c) => svg('0 0 60 120', `<rect x="18" y="0" width="24" height="90" rx="12" fill="#8D99AE"/><circle cx="30" cy="14" r="14" fill="${c}"/><path d="M10 92 Q30 130 50 92" stroke="${c}" stroke-width="12" fill="none" stroke-linecap="round"/>`),
    leg: (c) => svg('0 0 60 110', `<rect x="18" y="0" width="24" height="80" rx="10" fill="#8D99AE"/><rect x="4" y="76" width="52" height="30" rx="12" fill="${c}"/>`),
    head: (c) => svg('0 0 140 110', `<line x1="70" y1="2" x2="70" y2="20" stroke="#8D99AE" stroke-width="6"/><circle cx="70" cy="6" r="7" fill="#FFB547"/><rect x="6" y="18" width="128" height="88" rx="30" fill="#EDF2FB" stroke="${c}" stroke-width="7"/><circle class="kx-rh-eye" cx="46" cy="58" r="11" fill="#2B2D42"/><circle class="kx-rh-eye" cx="94" cy="58" r="11" fill="#2B2D42"/><path d="M50 82 Q70 94 90 82" stroke="#2B2D42" stroke-width="5" fill="none" stroke-linecap="round"/>`),
    battery: () => svg('0 0 70 110', `<rect x="24" y="2" width="22" height="12" rx="3" fill="#5C677D"/><rect x="6" y="12" width="58" height="94" rx="12" fill="#fff" stroke="#5C677D" stroke-width="6"/><rect class="kx-batt-fill" x="14" y="20" width="42" height="78" rx="6" fill="#38B000"/><path d="M40 34 L26 62 H38 L30 88 L48 54 H36 Z" fill="#FFD166"/>`),
    wheel: () => svg('0 0 100 100', `<circle cx="50" cy="50" r="44" fill="#2B2D42"/><circle cx="50" cy="50" r="20" fill="#8D99AE"/>`),
  };
  // ---------- 로켓 부품 ----------
  const rocket = {
    engine: () => svg('0 0 120 70', `<path d="M20 4 H100 L90 50 H30 Z" fill="#5C677D"/><rect x="40" y="48" width="40" height="18" rx="4" fill="#2B2D42"/>`),
    body: () => svg('0 0 120 170', `<rect x="10" y="4" width="100" height="162" rx="16" fill="#fff" stroke="#457B9D" stroke-width="6"/><circle cx="60" cy="60" r="22" fill="#7EC8E3" stroke="#457B9D" stroke-width="6"/><rect x="10" y="120" width="100" height="16" fill="#E63946"/>`),
    nose: () => svg('0 0 120 100', `<path d="M60 4 Q110 50 110 96 H10 Q10 50 60 4 Z" fill="#E63946"/>`),
    finL: () => svg('0 0 70 110', `<path d="M66 6 V100 H4 Q10 40 66 6 Z" fill="#E63946"/>`),
    finR: () => svg('0 0 70 110', `<path d="M4 6 V100 H66 Q60 40 4 6 Z" fill="#E63946"/>`),
    flame: () => svg('0 0 80 120', `<path d="M40 116 Q2 70 20 4 H60 Q78 70 40 116 Z" fill="#FFB703"/><path d="M40 90 Q20 60 30 4 H50 Q60 60 40 90 Z" fill="#FB5607"/>`, 'kx-flame'),
    pump: () => svg('0 0 120 160', `<rect x="10" y="30" width="80" height="126" rx="14" fill="#2A9D8F"/><rect x="22" y="46" width="56" height="40" rx="8" fill="#E8F8F5"/><path d="M90 60 Q118 60 112 100 V130" stroke="#264653" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="100" y="126" width="22" height="30" rx="6" fill="#264653"/><text x="50" y="76" font-size="28" font-weight="800" fill="#2A9D8F" text-anchor="middle">⛽</text>`),
  };

  // ---------- 과일 / 사물 ----------
  const items = {
    apple: () => svg('0 0 100 100', `<path d="M50 28 Q20 14 12 44 Q8 80 36 94 Q50 100 64 94 Q92 80 88 44 Q80 14 50 28 Z" fill="#E63946"/><path d="M50 30 Q52 14 60 6" stroke="#6D4C41" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M56 18 Q72 4 82 16 Q68 26 56 18 Z" fill="#38B000"/><ellipse cx="32" cy="46" rx="8" ry="12" fill="#fff" opacity="0.35"/>`),
    banana: () => svg('0 0 100 100', `<path d="M14 30 Q20 82 86 72 Q90 66 84 64 Q40 66 30 26 Q24 20 14 30 Z" fill="#FFD60A" stroke="#C9A000" stroke-width="3"/><path d="M14 30 L8 24" stroke="#6D4C41" stroke-width="6" stroke-linecap="round"/>`),
    orange: () => svg('0 0 100 100', `<circle cx="50" cy="54" r="40" fill="#FB8500"/><path d="M50 16 Q60 4 72 10 Q62 22 50 16 Z" fill="#38B000"/><circle cx="36" cy="40" r="6" fill="#fff" opacity="0.35"/>`),
    grape: () => svg('0 0 100 100', `${[[38, 30], [62, 30], [26, 50], [50, 50], [74, 50], [38, 70], [62, 70], [50, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#7B2CBF"/>`).join('')}<path d="M50 18 V6" stroke="#6D4C41" stroke-width="5"/><path d="M52 10 Q70 0 76 12 Q62 18 52 10 Z" fill="#38B000"/>`),
    strawberry: () => svg('0 0 100 100', `<path d="M50 94 Q12 66 18 36 Q50 26 82 36 Q88 66 50 94 Z" fill="#E5383B"/><path d="M20 34 L34 22 L44 30 L50 18 L56 30 L66 22 L80 34 Q50 42 20 34 Z" fill="#38B000"/>${[[36, 50], [56, 48], [46, 64], [64, 62], [50, 78], [32, 64]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.5" ry="4" fill="#FFD60A"/>`).join('')}`),
    basket: () => svg('0 0 220 150', `<path d="M40 60 Q110 -20 180 60" stroke="#A0522D" stroke-width="10" fill="none"/><path d="M10 58 H210 L188 146 H32 Z" fill="#DDA15E" stroke="#A0522D" stroke-width="6" stroke-linejoin="round"/><path d="M30 86 H190 M38 116 H182" stroke="#A0522D" stroke-width="5"/>`),
    rocketToy: () => svg('0 0 100 100', `<path d="M50 6 Q72 30 70 64 H30 Q28 30 50 6 Z" fill="#fff" stroke="#E63946" stroke-width="5"/><circle cx="50" cy="40" r="9" fill="#7EC8E3"/><path d="M30 56 L18 76 H32 Z M70 56 L82 76 H68 Z" fill="#E63946"/><path d="M40 66 Q50 96 60 66 Z" fill="#FFB703"/>`),
    robotHead: () => svg('0 0 100 100', `<rect x="12" y="24" width="76" height="64" rx="20" fill="#DCE6FF" stroke="#4F7CFF" stroke-width="5"/><circle cx="36" cy="54" r="8" fill="#2B2D42"/><circle cx="64" cy="54" r="8" fill="#2B2D42"/><line x1="50" y1="8" x2="50" y2="24" stroke="#8D99AE" stroke-width="5"/><circle cx="50" cy="8" r="6" fill="#FFB547"/>`),
    planetToy: () => svg('0 0 100 100', `<circle cx="50" cy="50" r="28" fill="#F4A261"/><ellipse cx="50" cy="50" rx="46" ry="12" fill="none" stroke="#E9C46A" stroke-width="6" transform="rotate(-18 50 50)"/>`),
  };

  return { robot, alien, icons, places, planet, earthCut, earthWhole, parts, rocket, items, svg };
})();
