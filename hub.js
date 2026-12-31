// 탭 이동 + 홈 / 활동(통계) / 활동 상세 / 나(레벨·기록·배지·챌린지)
(function () {
  const TS = window.TS;
  const { db, iso, addDays, mondayOf, fmtDur, fmtPace, fmtKm, hav } = TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);
  const SP = TS.ACT_SPORTS;
  const DAY = TS.DAYS;

  // 🎨 무채색 라인 아이콘 (이모지 대신) — currentColor를 따라가서 테마에 맞아요
  const _s = (d, o) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"${o || ""}>${d}</svg>`;
  const ICO = {
    plan: _s('<rect x="4" y="4.5" width="16" height="16" rx="3"/><path d="M8 3v3M16 3v3M4.5 9.5h15M9 14l2 2 4-4"/>'),
    chart: _s('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
    heart: _s('<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10Z"/><path d="M3.5 12.5h4l1.5-3 2.5 6 2-4 1.2 2h5.3"/>'),
    medal: _s('<circle cx="12" cy="14.5" r="5"/><path d="M12 12.5v4M10.2 14h3.6M8.5 3h7l-2.3 6M8.8 9 6.5 3"/>'),
    clipboard: _s('<rect x="6" y="4" width="12" height="17" rx="2.5"/><path d="M9 3.5h6v2.5H9zM9 11h6M9 15h4"/>'),
    coach: _s('<path d="M20 14.5a3 3 0 0 1-3 3H9l-4 3v-3H6a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3Z"/><path d="M8.5 9.5h7M8.5 12.5h4"/>'),
    gear: _s('<g transform="translate(1.7 1.7) scale(.86)"><circle cx="12" cy="12" r="3.4"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></g>'),
    level: _s('<path d="M5 20v-5M10 20V11.500M15 20V8M20 20V4"/>'),
    drill: _s('<path d="M5 5.5A2 2 0 0 1 7 4h11v13H7a2 2 0 0 0-2 2V5.5Z"/><path d="M5 19a2 2 0 0 1 2-2h11v3H7a2 2 0 0 1-2-2Z"/>'),
    strength: _s('<path d="M6.5 9v6M4 10v4M17.5 9v6M20 10v4M8 12h8"/>'),
    journal: _s('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H17l3 3v12.5A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5Z"/><path d="M8 9h6M8 13h8M8 17h5"/>'),
    abc: _s('<path d="M3 17 6 7l3 10M3.8 14h4.4M14 9.5a2 2 0 0 1 4 0c0 2-4 2.5-4 5h4M20.5 7v10"/>'),
    clock: _s('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v4.8l3 1.9"/>'),
    watch: _s('<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7 8.5 3.5h7L15 7M9 17l-.5 3.5h7L15 17M12 10.5v2l1.3.8"/>'),
    bell: _s('<path d="M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z"/><path d="M13.5 19a2 2 0 0 1-3 0"/>'),
    crown: _s('<path d="M4 17h16M4 17 3 7l5 4 4-6 4 6 5-4-1 10"/>'),
    logout: _s('<path d="M10 4.500H7a2.200 2.200 0 0 0-2.200 2.200v10.600A2.200 2.200 0 0 0 7 19.500h3M10.500 12h9M16 8.500l3.500 3.500-3.500 3.500"/>'),
    target: _s('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.3"/><circle cx="12" cy="12" r="1"/>'),
    predict: _s('<path d="M4 16l5-5 3 3 7-7"/><path d="M15 7h4v4"/><path d="M6.5 4.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6L4.2 6.8l1.6-.7Z"/>'),
    edit: _s('<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M14.5 7.5l3 3"/>'),
    list: _s('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    user: _s('<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
    trash: _s('<path d="M4 7h16M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M6.5 7l1 12.5A1.5 1.5 0 0 0 9 21h6a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10 11v6M14 11v6"/>'),
    flag: _s('<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>'),
    run: _s('<circle cx="14" cy="5" r="1.8"/><path d="M13 9.5 9.5 7 7 9.5m6 0 2.5 2 1 4.5m-3.5-6.5-1 4.5-3 3.5m4-8 3.5 1"/>'),
    pill: _s('<rect x="3.5" y="8" width="17" height="8" rx="4"/><path d="M12 8v8"/>'),
    nutrition: _s('<path d="M12 8c0-2.5 2-4.5 4.5-4.5C16.5 6 14.5 8 12 8Z"/><path d="M12 8c3.5 0 6 2.5 6 6s-2.5 6.5-6 6.5S6 18 6 14s2.5-6 6-6Z"/>'),
    multi: _s('<circle cx="6.5" cy="12" r="3"/><circle cx="17.5" cy="12" r="3"/><path d="M9.5 12h5"/>'),
    x: _s('<path d="M6 6l12 12M18 6 6 18"/>'),
    gift: _s('<rect x="4" y="9.5" width="16" height="11" rx="2.5"/><path d="M3 9.500h18M12 9.500v11M12 9.500S10.800 4 8.200 4a2.400 2.400 0 0 0 0 5.500zM12 9.500S13.200 4 15.800 4a2.400 2.400 0 0 1 0 5.500z"/>'),
    camera: _s('<path d="M4 8.500A2.500 2.500 0 0 1 6.500 6h1.700l1.300-2h5l1.300 2h1.700A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500Z"/><circle cx="12" cy="12.300" r="3.300"/>'),
    play: _s('<path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="none"/>'),
    plus: _s('<path d="M12 5v14M5 12h14"/>'),
    chev: _s('<path d="M9 6l6 6-6 6"/>'),
    moon: _s('<path d="M20 14.500A8.300 8.300 0 0 1 9.500 4a8.300 8.300 0 1 0 10.500 10.500z"/>'),
    sun: _s('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>'),
    fire: _s('<path d="M12 21c-3.600 0-6.300-2.500-6.300-6 0-3 1.900-4.600 3.100-6.400C9.700 7.200 10 5.500 9.700 3.500c3.300 1.200 5 3.900 5.100 6.600.8-.5 1.300-1.300 1.500-2.300 1.400 1.700 2 3.900 2 6.700 0 3.900-2.700 6.500-6.300 6.500Z"/>'),
    again: _s('<path d="M4 11a8 8 0 0 1 14-5l2 2M20 13a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v4h-4M4 20v-4h4"/>'),
    eye: _s('<path d="M2.800 12S6.300 5.800 12 5.800 21.200 12 21.200 12 17.700 18.200 12 18.200 2.800 12 2.800 12Z"/><circle cx="12" cy="12" r="2.800"/>'),
    share: _s('<path d="M12 14.500V4M8 7.500l4-3.900 4 3.900M7 11H6a2 2 0 0 0-2 2v5.500a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-1"/>'),
    vibe: _s('<rect x="8" y="4" width="8" height="16" rx="2.200"/><path d="M5 8.500v7M19 8.500v7M2.300 10.500v3M21.700 10.500v3"/>'),
    zoom: _s('<circle cx="10.800" cy="10.800" r="6.300"/><path d="M15.500 15.500 20 20M10.800 8.300v5M8.300 10.800h5"/>'),
    star: _s('<path d="m12 3.800 2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8Z"/>'),
    cloud: _s('<path d="M7.200 18.500a4.300 4.300 0 0 1-.5-8.560 5.600 5.600 0 0 1 10.900 1.160 3.750 3.750 0 0 1-.6 7.400Z"/>'),
    block: _s('<circle cx="12" cy="12" r="8"/><path d="m6.400 6.400 11.200 11.200"/>'),
    mail: _s('<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="m4.500 7.500 7.500 5.500 7.500-5.500"/>'),
    warn: _s('<path d="M12 4.200 3.200 19.500h17.600zM12 10.200v4.300M12 17v.010"/>'),
    shield: _s('<path d="M12 3.500 5 6v5.500c0 4.400 2.900 7.500 7 9 4.100-1.500 7-4.600 7-9V6Z"/>'),
    phone: _s('<rect x="6.500" y="3" width="11" height="18" rx="2.600"/><path d="M10.500 18h3"/>'),
    like: _s('<path d="M12 20s-7.500-4.600-7.500-10.200A4.200 4.200 0 0 1 12 7.300a4.200 4.200 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20Z"/>'),
    ticket: _s('<path d="M4 7h16v3.200a1.900 1.900 0 0 0 0 3.600V17H4v-3.200a1.900 1.900 0 0 0 0-3.600Z"/><path d="M14.500 7v1.600M14.500 11.200v1.600M14.500 15.400V17"/>'),
    sprout: _s('<path d="M12 20.500V12M12 12.500c0-4-2.800-6.300-7.500-6.300 0 4.300 2.800 6.300 7.500 6.300ZM12 15c0-3.200 2.500-5.200 7.200-5.200 0 3.600-2.700 5.200-7.200 5.200Z"/>'),
    pin: _s('<path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11Z"/><circle cx="12" cy="10" r="2.400"/>'),
    people: _s('<circle cx="9" cy="8.500" r="3.200"/><path d="M3.500 19a5.500 5.500 0 0 1 11 0M15.500 5.700a3 3 0 0 1 0 5.700M17 14a5 5 0 0 1 3.500 5"/>'),
    chat: _s('<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500Z"/><path d="M8.500 10h7"/>'),
    call: _s('<path d="M8.300 4H5.800A1.800 1.800 0 0 0 4 5.900 14.700 14.700 0 0 0 18.100 20a1.800 1.800 0 0 0 1.900-1.800v-2.500a1.200 1.200 0 0 0-.9-1.150l-2.700-.7a1.200 1.200 0 0 0-1.200.4l-.9 1.150a11.600 11.600 0 0 1-5.700-5.700l1.150-.9a1.200 1.200 0 0 0 .4-1.200l-.7-2.700A1.200 1.200 0 0 0 8.300 4Z"/>'),
    gem: _s('<path d="M7 4.500h10l4 5L12 20 3 9.500ZM3 9.500h18M9.200 9.500 12 20l2.800-10.500M9.200 9.500 10 4.500M14.800 9.500 14 4.500"/>'),
    copy: _s('<rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2.600"/><path d="M15.500 8.500V6.600A2.600 2.600 0 0 0 12.900 4H6.600A2.600 2.600 0 0 0 4 6.600v6.300a2.600 2.600 0 0 0 2.600 2.600h1.900"/>'),
    check: _s('<path d="M5.500 12.500 10 17l8.500-10"/>'),
    // 컨디션 얼굴 5개 (일지): 아주 나쁨 → 최고
    f1: _s('<circle cx="12" cy="12" r="8.700"/><path d="m7.700 8.700 2.300 1.300-2.300 1.300M16.300 8.700 14 10l2.300 1.300M8.300 16.300c1-1.500 2.300-2.200 3.700-2.200s2.700.700 3.700 2.200"/>'),
    f2: _s('<circle cx="12" cy="12" r="8.700"/><path d="M9 9.800v.700M15 9.800v.700M8.700 15.900c.900-.9 2-1.400 3.300-1.400s2.400.500 3.300 1.400"/>'),
    f3: _s('<circle cx="12" cy="12" r="8.700"/><path d="M9 9.500v.700M15 9.500v.700M8.800 15h6.400"/>'),
    f4: _s('<circle cx="12" cy="12" r="8.700"/><path d="M9 9.300v.700M15 9.300v.700M8.300 14c1 1.300 2.300 1.900 3.700 1.900s2.700-.600 3.700-1.900"/>'),
    f5: _s('<circle cx="12" cy="12" r="8.700"/><path d="M7.700 10.300c.300-.9.800-1.300 1.500-1.300s1.200.400 1.500 1.300M13.300 10.300c.300-.9.800-1.300 1.500-1.300s1.200.400 1.500 1.300M7.800 13.300h8.400c-.3 2.500-2 4-4.200 4s-3.900-1.500-4.200-4Z"/>'),
    battery: _s('<rect x="3.500" y="8" width="15" height="8.500" rx="2.500"/><path d="M21 11v2.500M7 11v2.500M10.300 11v2.500"/>'),
    bandage: _s('<rect x="2.900" y="8" width="18.200" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M12 10.400v.010M12 13.600v.010M10.400 12v.010M13.600 12v.010"/>'),
    like2: _s('<path d="M7.500 20H5a1.500 1.500 0 0 1-1.500-1.500v-6.500A1.500 1.500 0 0 1 5 10.500h2.500zM7.500 10.500l3.700-6.600c1.500 0 2.500 1.200 2.200 2.700l-.6 2.900h4.900a2 2 0 0 1 2 2.400l-1.300 6.500a2 2 0 0 1-2 1.600H7.500"/>'),
    book: _s('<path d="M12 6.500C10.300 5 7.800 4.500 4 4.500v13.500c3.800 0 6.300.500 8 2 1.700-1.500 4.200-2 8-2V4.500c-3.800 0-6.300.500-8 2ZM12 6.500V20"/>'),
    link: _s('<path d="M10 13.500a4 4 0 0 0 5.700.3l3-3a4 4 0 0 0-5.700-5.700l-1.200 1.200M14 10.500a4 4 0 0 0-5.700-.3l-3 3a4 4 0 0 0 5.700 5.700l1.200-1.200"/>'),
    down: _s('<path d="M12 4v11M8 11.300l4 3.900 4-3.900M4.500 17.500v1A1.500 1.500 0 0 0 6 20h12a1.500 1.500 0 0 0 1.500-1.500v-1"/>'),
    lock: _s('<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8.300 10.500V8a3.700 3.700 0 0 1 7.400 0v2.500"/>'),
    globe: _s('<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.300 2.400 3.500 5.300 3.500 8.500s-1.200 6.100-3.500 8.500c-2.300-2.400-3.500-5.300-3.500-8.500s1.200-6.100 3.500-8.500Z"/>'),
    folder: _s('<path d="M3.500 7.500A2 2 0 0 1 5.500 5.500h4l2 2.300h7a2 2 0 0 1 2 2v7.700a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/>'),
    image: _s('<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><circle cx="8.700" cy="9.800" r="1.500"/><path d="m4 17 4.700-4.300 3.300 3 3.200-3.700 5.300 5"/>'),
    save: _s('<path d="M7 4.500h10A1.500 1.500 0 0 1 18.500 6v14L12 15.800 5.500 20V6A1.500 1.500 0 0 1 7 4.500Z"/>'),
    eyeoff: _s('<path d="M9.700 6.100c.7-.2 1.500-.3 2.300-.3 5.700 0 9.200 6.200 9.200 6.200a16 16 0 0 1-2.500 3.200M6.200 7.700A15.600 15.600 0 0 0 2.800 12s3.500 6.200 9.200 6.200a9 9 0 0 0 4-.9M10 10a2.800 2.800 0 0 0 4 4M4 4l16 16"/>'),
    search: _s('<circle cx="10.800" cy="10.800" r="6.300"/><path d="M15.500 15.500 20 20"/>'),
    cup: _s('<path d="M7.500 4.500h9V11a4.500 4.500 0 0 1-9 0zM7.500 6.500H4.500V8a3 3 0 0 0 3 3M16.500 6.500h3V8a3 3 0 0 1-3 3M12 15.500V20M8.500 20h7"/>'),
    bolt: _s('<path d="M13 3.500 5.500 13.500H11l-1 7 7.500-10H12z"/>'),
    tip: _s('<path d="M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.700 10.700c.7.600 1 1.300 1 2.100v1.200h5.400v-1.200c0-.8.300-1.500 1-2.100A6 6 0 0 0 12 3.500Z"/>'),
    pause: _s('<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="2.600"/>'),
    route: _s('<circle cx="6" cy="18" r="2.300"/><circle cx="18" cy="6" r="2.300"/><path d="M8.300 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.700"/>'),
    bug: _s('<path d="M8 10a4 4 0 0 1 8 0v4a4 4 0 0 1-8 0zM9.500 6.800 8 4.500M14.500 6.800 16 4.500M8 12H4M20 12h-4M8.300 15.500 5 18M15.700 15.500 19 18M8.300 8.800 5.500 7M15.700 8.800 18.500 7"/>'),
    tool: _s('<path d="M14.300 6.300a4.200 4.200 0 0 1 5-1.300l-2.600 2.600.300 2.100 2.100.300L21 8.700a4.200 4.200 0 0 1-5.800 4.600l-6.500 6.500a2.100 2.100 0 0 1-3-3l6.500-6.500a4.200 4.200 0 0 1 2.100-4Z"/>'),
  };
  TS.ICO = ICO;
  // 글자 옆에 붙는 선 아이콘: 크기와 색이 글자를 따라가요 (예: `${TS.tic("flag")}대회 추가`)
  TS.tic = (k) => (ICO[k] ? `<span class="tic">${ICO[k]}</span>` : "");

  let acts = [];
  let period = "week";
  let offset = 0;
  let filter = "all";
  let current = "home";
  let map = null;

  // ---------- 탭 ----------
  function showTab(name, opts) {
    if (name === "record") { TS.openTracker(); return; }
    // 탭을 옮길 때마다 기록해서, 휴대폰 '뒤로'로 이전 탭에 돌아갈 수 있게
    if (!(opts && opts.fromPop) && name !== current) { try { history.pushState({ tab: name }, ""); } catch (e) { /* 무시 */ } }
    if (name === "community" && current !== "community" && TS.community && TS.community.toAll) TS.community.toAll();
    if (name !== current && TS.pullStop) TS.pullStop(); // 당겨서 새로고침 중이었으면 화면을 제자리로 돌려놓고 옮겨요
    current = name;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("show", t.id === "tab-" + name));
    document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    if (window.ZONE_SCROLL) window.ZONE_SCROLL.scrollTo(0); else window.scrollTo(0, 0);
    renderCurrent();
  }
  function renderCurrent() {
    if (current === "home") renderHome();
    if (current === "activity") renderActivity();
    if (current === "me") renderMe();
    if (current === "community" && TS.community) TS.community.render();
  }
  TS.showTab = showTab;
  TS.currentTab = () => current;
  // 📱 휴대폰 홈 화면으로 나갔다가 다시 켜면 → 홈 탭 맨 위에서 시작 (기록 중이거나 글 쓰는 중이면 그대로)
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
    const gap = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    if (TS.newDay && TS.newDay() && gap < 8000) renderCurrent();
    if (gap < 8000) return; // 사진 고르기처럼 잠깐 나갔다 온 건 그대로
    if (TS.isRecording && TS.isRecording()) return;
    if (busyNow()) return;
    document.querySelectorAll("dialog[open]").forEach((d) => { try { d.close(); } catch (e) { /* 무시 */ } });
    document.querySelectorAll(".ov.show").forEach((o) => o.classList.remove("show"));
    current = "";
    showTab("home", { fromPop: true });
    if (newReady) { goNew(); return; }
    const at = Date.now();
    checkNew().then((yes) => { if (yes && Date.now() - at < 4000 && !document.hidden && current === "home" && !busyNow() && !document.querySelector("dialog[open], .ov.show")) goNew(); }); // 늦게 알았거나 벌써 뭔가 누르고 있으면 다음에 돌아올 때 바꿔요
    refreshAll();
  });
  setInterval(() => { // 🌙 켜 둔 채 자정이 지나면 홈·계획을 오늘로 (창이 열려 있거나 쓰는 중이면 닫은 뒤에)
    if (document.hidden || (current !== "home" && current !== "plan") || busyNow() || document.querySelector("dialog[open], .ov.show")) return;
    if (TS.newDay && TS.newDay()) renderCurrent();
  }, 20e3);
  // 쓰던 게 있으면 건드리지 않아요: 로그인 창에 다녀오는 중, 기록하는 중(화면을 닫아 둬도), 라이딩 가이드, 문진표, 결제 창(카카오페이에 다녀오는 중), 글을 쓰는 창
  const busyNow = () => !!(TS.isRecording && TS.isRecording()) || !!(TS.auth && TS.auth.loggingIn && TS.auth.loggingIn()) || !!document.querySelector("#bgOv.show, #consentOv.show") || [...document.querySelectorAll("dialog[open], .ov.show")].some((d) => d.id === "trackerOv" || d.id === "wizard" || d.id === "applyDlg" || d.id === "giftDlg"
    || [...d.querySelectorAll("textarea, input:not([type]), input[type=text], [contenteditable=true]")].some((t) => String(t.value || t.textContent || "").trim()));
  // 📱📱 다른 휴대폰에서 바꾼 설정 · 달력 · 일지를 받아 와요 (돌아온 직후에는 인터넷이 아직 안 붙어 있을 때가 있어서 한 번 더 해 봐요)
  async function refreshAll() {
    if (!(TS.auth && TS.auth.user)) return;
    const nap = (t) => new Promise((r) => setTimeout(r, t));
    for (let i = 0; i < 2; i++) {
      await nap(i ? 2500 : 300);
      const ok = await (TS.pullProfile ? TS.pullProfile() : Promise.resolve(true)).catch(() => false);
      if (!ok) continue;
      if (TS.reload) TS.reload();
      if (TS.journal && TS.journal.sync) TS.journal.sync().catch(() => {});
      if (TS.auth.pullPrefs) TS.auth.pullPrefs();
      return;
    }
  }
  TS.refreshAll = refreshAll;
  // 🆕 앱을 안 끄고 며칠씩 쓰면 예전 화면이 계속 남아요 → 돌아올 때 새 버전이 올라왔는지 보고, 있으면 새로 열어요 (아이폰 · 안드로이드 같은 방법)
  let newReady = false, newAt = 0, newMark = "", newSig = "";
  async function checkNew() {
    if (newReady) return true;
    if (Date.now() - newAt < 60e3 || /localhost|127\.0\.0\.1/.test(location.hostname) && !window.ZONE_TEST_NEW) return false;
    newAt = Date.now();
    try {
      const url = location.pathname + location.search;
      const h = await fetch(url, { method: "HEAD", cache: "no-store" }), mark = h.headers.get("last-modified") || h.headers.get("etag") || "";
      if (!h.ok || (mark && mark === newMark)) return false;
      const r = await fetch(url, { cache: "reload" });
      if (!r.ok) return false;
      const doc = new DOMParser().parseFromString(await r.text(), "text/html"), src = (d) => [...d.querySelectorAll("script[src]")].map((s) => s.getAttribute("src")), css = (d) => [...d.querySelectorAll("style")].map((s) => s.textContent);
      const want = src(doc), have = new Set(src(document)), haveCss = new Set(css(document));
      if (!want.some((s) => /hub\.js/.test(s))) return false; // 와이파이 로그인 화면 같은 다른 페이지예요
      const add = want.filter((s) => !have.has(s)), sig = add.join() + css(doc).filter((s) => !haveCss.has(s)).map((s) => s.length).join();
      newMark = mark;
      if (!sig) return false;
      let tried = ""; try { tried = sessionStorage.getItem("zone.newTried") || ""; } catch (e) { /* 무시 */ }
      if (tried === sig) return false; // 이미 새로 열어 봤는데도 그대로면 되풀이하지 않아요
      newSig = sig; newReady = true;
    } catch (e) { /* 인터넷이 안 되면 다음에 */ }
    return newReady;
  }
  function goNew() { try { sessionStorage.setItem("zone.newTried", newSig); } catch (e) { /* 무시 */ } location.reload(); }
  setTimeout(checkNew, 15000); // 켤 때 저장해 둔 화면이 떴을 수 있어서 한 번 (바꾸는 건 다음에 돌아올 때)
  // 📄 이용약관 · 개인정보처리방침: 앱에서는 앱 위에 뜨는 창으로 열어요 (안드로이드는 앱 화면이 통째로 넘어가고, 아이폰은 사파리로 나가던 것을 똑같이)
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[target="_blank"][href]'), C = window.Capacitor, B = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Browser;
    if (!a || !B || !B.open || a.origin !== location.origin || !TS.winOk()) return; // 앱 위 창을 못 쓰는 예전 아이폰 앱은 원래대로 휴대폰 브라우저로
    e.preventDefault();
    TS.openWin(a.href.replace(/(#|$)/, (a.search ? "&" : "?") + "in=1$1"), { toolbarColor: "#24262b" }).then((ok) => { if (!ok) window.open(a.href, "_blank"); });
  });

  // 🏠 어느 화면에서든 홈으로 (기록 중인 GPS는 계속 측정돼요)
  function goHome() {
    ["wizard", "planOv", "detailOv", "trackerOv", "authOv"].forEach((id) => $(id) && $(id).classList.remove("show"));
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    if (map) { map.remove(); map = null; }
    document.body.style.overflow = "";
    showTab("home");
  }
  TS.goHome = goHome;
  document.addEventListener("click", (e) => { if (e.target.closest("[data-home]")) goHome(); });
  // 강도 막대 옆 '그래프' 버튼 — 자전거는 와트 그래프, 수영·달리기는 강도 그래프(graph.js)
  const graphBtn = (s, n) => (n.ride && n.ride.segs && n.ride.segs.length ? TS.graphOpen({ zw: { segs: n.ride.segs, ftp: n.ride.ftp } }) : window.GRAPH ? window.GRAPH.btn(n.steps, s.category, n.z, s.duration_min) : "");
  // 누르면 그래프를 크게 띄워요
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-graphview]");
    if (!b) return;
    e.preventDefault();
    let zw = null, gs = null;
    try { zw = JSON.parse(b.dataset.zw || "null"); gs = JSON.parse(b.dataset.gs || "null"); } catch (_) { /* 무시 */ }
    const chart = zw && window.BIKELIB ? window.BIKELIB.bigChart(zw) : gs && window.GRAPH ? window.GRAPH.big(gs.s, gs.c, gs.z, gs.m) : "";
    if (!chart) return;
    let d = document.getElementById("graphDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "graphDlg"; d.className = "wide-dlg"; document.body.appendChild(d); }
    d.innerHTML = `<div class="wide-hd"><b>${zw ? "파워" : "강도"} · 시간 그래프</b><span class="hint"></span><button type="button" class="wide-x" aria-label="닫기">✕</button></div><div class="wide-body" style="padding:14px 16px 18px">${chart}</div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    if (!d.open) d.showModal();
  });
  // 📳 진동(햅틱) 켜기/끄기 — 나 탭 설정에서 토글. 기본 켜짐.
  const HAPTIC_KEY = "zone.haptics";
  function hapticsOn() { try { return localStorage.getItem(HAPTIC_KEY) !== "off"; } catch (e) { return true; } }
  TS.hapticsOn = hapticsOn;
  TS.setHaptics = (on) => { try { localStorage.setItem(HAPTIC_KEY, on ? "on" : "off"); } catch (e) { /* 무시 */ } };
  // 📳 진동 — 앱의 모든 진동은 여기 haptic() 한 곳을 거쳐요 (세기를 바꾸려면 여기만 고치면 돼요)
  //  · 아이폰은 웹만으로는 진동을 못 울려요(navigator.vibrate 없음) → 앱에 넣은 @capacitor/haptics(native/package.json)가 울려요. 네이티브 빌드를 새로 해야 들어가요.
  //  · 그 부품이 없는 옛 앱·사파리에서는 아이폰이 스위치를 켤 때 주는 '톡'을 빌려 써요 (되는 iOS 버전에서만, 안 되면 조용히 넘어가요)
  const hapP = () => { const P = window.Capacitor && window.Capacitor.Plugins; return (P && P.Haptics) || null; };
  const hush = (p) => { if (p && p.catch) p.catch(() => {}); };
  const VIB_MS = { tick: 8, tap: 14, strong: 22, ok: [18, 70, 30] }; // 안드로이드 웹
  let hapAt = 0, hapSel = false, hapSw = null;
  function switchTick() {
    if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
    const l = document.createElement("label"), c = document.createElement("input");
    l.setAttribute("aria-hidden", "true"); l.style.display = "none";
    c.type = "checkbox"; c.setAttribute("switch", ""); l.appendChild(c); document.head.appendChild(l);
    hapSw = l; try { l.click(); } finally { hapSw = null; l.remove(); }
  }
  // kind: tap(보통 버튼) · strong(큰 파란 버튼) · tick(막대를 밀 때) · ok(완료했을 때)
  function haptic(kind = "tap") {
    if (!hapticsOn()) return;
    const now = performance.now();
    if (kind !== "ok" && now - hapAt < 45) return; // 한 번 누른 게 두 번 울리지 않게
    hapAt = now;
    const H = hapP();
    try {
      if (H) {
        if (kind === "ok") hush(H.notification({ type: "SUCCESS" }));
        else if (kind === "tick") { if (!hapSel) { hapSel = true; hush(H.selectionStart()); } hush(H.selectionChanged()); }
        else hush(H.impact({ style: kind === "strong" ? "MEDIUM" : "LIGHT" }));
      } else if (navigator.vibrate) navigator.vibrate(VIB_MS[kind] || VIB_MS.tap);
      else switchTick();
    } catch (e) { /* 진동이 안 돼도 버튼은 그대로 눌려요 */ }
  }
  TS.haptic = haptic;
  TS.tapHaptic = TS.btnHaptic = () => haptic("tap");
  // 🏃 기록 중 알림 진동(랩·목표 달성·구간 바뀜) — 길이(ms) 또는 [울림, 쉼, 울림…]
  TS.buzz = (p) => {
    const H = hapP();
    try {
      if (!H) { if (navigator.vibrate) navigator.vibrate(p); return; }
      let at = 0;
      [].concat(p).forEach((ms, i) => { if (i % 2 === 0) setTimeout(() => hush(H.vibrate({ duration: ms })), at); at += ms; });
    } catch (e) { /* 무시 */ }
  };
  // 누를 수 있는 건 전부: 버튼·링크·칩·스위치·접었다 펴는 줄·체크칸 + 손가락 모양(cursor:pointer)인 카드. 손을 뗄 때 한 번이라 스크롤하다가는 안 울려요
  const HAP_SEL = "button, a[href], summary, select, input[type=checkbox], input[type=radio], [role=button], [role=switch], [role=tab], [role=radio], .pill, .qa, .chip, [data-haptic]";
  window.addEventListener("click", (e) => {
    const t = e.target;
    if (hapSw && t && (t === hapSw || t.parentNode === hapSw)) { e.stopPropagation(); return; } // 빌려 쓰는 스위치의 가짜 클릭은 앱에 안 보이게
    if (!e.isTrusted || !t || !t.closest || t.closest("[data-no-haptic]")) return;
    if (t.matches("textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit])")) return; // 글자 쓰는 칸
    const lb = t.closest("label"), el = t.closest(HAP_SEL) || (lb && lb.querySelector("input[type=checkbox], input[type=radio]")) || (!lb && getComputedStyle(t).cursor === "pointer" ? t : null);
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
    haptic(el.matches(".primary, [data-haptic=strong]") ? "strong" : "tap");
  }, true);
  window.addEventListener("input", (e) => { if (e.isTrusted && e.target.type === "range") haptic("tick"); }, true);
  window.addEventListener("change", (e) => {
    if (!e.isTrusted) return;
    if (e.target.type === "range") { if (hapSel) { hapSel = false; const H = hapP(); if (H) hush(H.selectionEnd()); } } else if (e.target.tagName === "SELECT") haptic("tap");
  }, true);
  document.querySelectorAll(".tabbar button").forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });
  $("manualBtn").onclick = () => TS.openManual();

  // ---------- ⌚ 가민 기록 가져오기 (FIT · GPX · TCX · ZIP) ----------
  let pending = [];
  function bleHtml() {
    const H = TS.HR;
    if (!H || !H.supported) return `<div class="note" style="margin:0">이 브라우저는 블루투스 연결을 지원하지 않아요. <b>안드로이드 크롬</b> 또는 <b>PC 크롬·엣지</b>에서 열어 주세요 (아이폰은 애플 정책으로 불가).</div>`;
    if (H.status === "on") return `<div class="note" style="margin:0">${TS.tic("heart")}<b>${esc(H.name)}</b> 연결됨 · ${H.bpm ? `<b>${H.bpm}bpm</b>` : "심박 기다리는 중…"}<br>
      <button type="button" class="primary pill" id="bleGo" style="margin-top:8px">이 심박으로 기록 시작</button> <button type="button" class="link" id="bleOff">연결 끊기</button></div>`;
    return `<button type="button" class="primary" id="bleOn" style="padding:13px">블루투스로 가민 시계 연결</button>
      <p class="hint" style="margin:0">시계: <b>설정 → 센서 및 액세서리(또는 심박) → 심박 전송</b> 켜기 → 위 버튼 → 목록에서 시계 선택${H.error ? `<br>${TS.tic("warn")}${esc(H.error)}` : ""}</p>`;
  }
  function bindBle() {
    if ($("bleOn")) $("bleOn").onclick = () => TS.HR.connect().catch(() => {});
    if ($("bleOff")) $("bleOff").onclick = () => TS.HR.disconnect();
    if ($("bleGo")) $("bleGo").onclick = () => { $("importDlg").close(); TS.openTracker(); };
  }
  if (TS.HR) TS.HR.on(() => { if ($("bleBox")) { $("bleBox").innerHTML = bleHtml(); bindBle(); } });
  if ($("importBtn")) $("importBtn").onclick = () => {
    const healthCta = (TS.health && TS.health.available()) ? `<button type="button" class="primary" id="impHealth" style="padding:13px">애플 건강에서 가져오기</button>
      <p class="hint" style="margin:0">건강앱의 달리기·자전거·수영 기록을 바로 가져와요 (아이폰 전용).</p>
      <div class="note" style="margin:0;text-align:center">— 또는 파일로 가져오기 —</div>` : "";
    $("importBody").innerHTML = `<h2 style="margin:0">시계 기록 가져오기</h2>
      ${healthCta}
      <p class="hint" style="margin:0">가민·코로스·순토 등 시계 기록을 파일(FIT · GPX · TCX · ZIP)로 내보내서 가져와요.</p>
      <div class="note" style="margin:0">
        <b>1.</b> PC나 휴대폰 브라우저에서 <b>connect.garmin.com</b> 로그인<br>
        <b>2.</b> 활동 → 가져올 운동 선택 → 오른쪽 위 <b>톱니바퀴</b><br>
        <b>3.</b> <b>원본 내보내기</b>(.zip, FIT) 또는 <b>GPX·TCX로 내보내기</b><br>
        <b>4.</b> 아래 버튼으로 받은 파일 선택 (여러 개 한 번에 가능)</div>
      <p class="hint" style="margin:0">거리·시간·경로·심박·구간 기록이 그대로 들어와요. 파일은 이 기기에서만 읽고, 기록만 저장해요.</p>
      <p class="hint" style="margin:0">휴대폰에서는 가민 커넥트 앱 대신 <b>브라우저로 connect.garmin.com</b>에 들어가야 내보내기 메뉴가 있어요. 받은 파일은 '파일' 앱(다운로드 폴더)에 있어요.</p>
      <div class="actions"><div class="right"><button type="button" id="impCancel">닫기</button><button type="button" class="primary" id="impPick">파일 선택</button></div></div>`;
    $("importDlg").showModal();
    $("impCancel").onclick = () => $("importDlg").close();
    $("impPick").onclick = () => $("importFile").click();
    if ($("impHealth")) $("impHealth").onclick = async () => {
      const btn = $("impHealth"); btn.disabled = true; btn.textContent = "건강 기록 읽는 중…";
      const r = await TS.health.importRecent(90);
      if (r && r.error) { btn.disabled = false; btn.textContent = "애플 건강에서 가져오기"; alert(r.error); return; }
      $("importDlg").close();
      if (TS.showTab) TS.showTab("activity");
      alert(r && r.ok ? `애플 건강에서 ${r.ok}개를 가져왔어요${r.skipped ? ` (이미 있는 ${r.skipped}개는 건너뛰었어요)` : ""}.` : (r && r.skipped ? "새로 가져올 기록이 없어요 (이미 다 있어요)." : "가져올 운동 기록이 없어요."));
    };
  };
  async function processImportFiles(files) {
    if (!files || !files.length) return;
    if (!$("importDlg").open) $("importDlg").showModal();
    $("importBody").innerHTML = `<h2 style="margin:0">읽는 중…</h2><p class="hint">${files.length}개 파일</p>`;
    const res = await TS.garmin.readFiles(files);
    const dup = (a) => acts.some((x) => x.sport === a.sport && Math.abs(new Date(x.started_at) - new Date(a.started_at)) < 120000);
    pending = res.map((r) => ({ ...r, dup: r.act ? dup(r.act) : false }));
    renderImport();
  }
  if (TS.OS === "android" && $("importFile")) $("importFile").removeAttribute("accept"); // 안드로이드 앱은 '.fit' 같은 종류를 몰라서 ZIP만 고를 수 있었어요 → 전부 보여주고, 읽을 때 알아내요
  if ($("importFile")) $("importFile").onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    await processImportFiles(files);
  };
  // 📂 앱에서 '공유 → ZONE'으로 시계 기록 파일을 열면 바로 가져오기 (아이폰·안드로이드)
  (function shareImport() {
    const C = window.Capacitor, P = C && C.Plugins;
    if (!P || !P.App) return;
    const b64 = (s) => { try { const bin = atob(String(s || "").replace(/\s/g, "")); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; } catch (e) { return null; } };
    async function openUrl(url) {
      if (!url || typeof url !== "string") return;
      const clean = url.split("?")[0].split("#")[0];
      if (!/\.(fit|gpx|tcx|zip)$/i.test(clean) && !/^content:/i.test(url)) return; // 기록 파일일 때만 (로그인 등 다른 링크는 무시). 안드로이드의 content: 주소는 이름이 없을 때가 많아서 열어 보고 알아내요
      let name = clean.split("/").pop() || "기록";
      try { name = decodeURIComponent(name).split("/").pop() || "기록"; } catch (e) {}
      try {
        if (!P.Filesystem || !P.Filesystem.readFile) throw new Error("no-fs");
        const r = await P.Filesystem.readFile({ path: url });
        const bytes = b64(r && r.data);
        if (!bytes || !bytes.length) throw new Error("empty");
        await processImportFiles([new File([bytes], name)]);
      } catch (e) {
        if (!$("importDlg").open) $("importDlg").showModal();
        $("importBody").innerHTML = `<h2 style="margin:0">가져오기</h2>
          <p class="hint" style="margin:0">이 파일은 바로 열지 못했어요: <b>${esc(name)}</b><br>받은 파일을 '파일' 앱에 저장한 뒤 아래 <b>파일 선택</b>으로 가져와 주세요.</p>
          <div class="actions"><div class="right"><button type="button" id="impCancel">닫기</button><button type="button" class="primary" id="impPick">파일 선택</button></div></div>`;
        if ($("impCancel")) $("impCancel").onclick = () => $("importDlg").close();
        if ($("impPick")) $("impPick").onclick = () => $("importFile").click();
      }
    }
    // 휴대폰이 마지막 주소를 기억해서, 화면을 새로 열 때마다 같은 파일을 또 가져오던 것 → 한 번 연 파일은 넘어가요
    const URL_KEY = "zone.fileDone", seen = (u) => { try { const same = sessionStorage.getItem(URL_KEY) === u; sessionStorage.setItem(URL_KEY, u); return same; } catch (e) { return false; } };
    try { P.App.addListener("appUrlOpen", (d) => { if (d && d.url) { if (!/access_token=|login-callback/.test(d.url)) seen(d.url); openUrl(d.url); } }); } catch (e) {}
    try { if (P.App.getLaunchUrl) P.App.getLaunchUrl().then((r) => { if (r && r.url && !/access_token=|login-callback/.test(r.url) && !seen(r.url)) openUrl(r.url); }).catch(() => {}); } catch (e) {}
  })();
  function renderImport() {
    const ok = pending.filter((r) => r.act);
    $("importBody").innerHTML = `<h2 style="margin:0">가져올 기록 ${ok.length}개</h2>
      ${pending.map((r, i) => r.act ? `<label class="check" style="align-items:flex-start;border-top:1px solid var(--line);padding-top:10px">
          <input type="checkbox" data-imp="${i}" ${r.dup ? "" : "checked"} />
          <span><b>${TS.ui.em(r.act.sport)} ${new Date(r.act.started_at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" })}</b><br>
          <span class="hint">${distText(r.act)} · ${fmtDur(r.act.duration_s)} · ${speedText(r.act)}${r.act.avg_hr ? ` · 심박 ${r.act.avg_hr}` : ""}${r.act.route ? " · 경로 있음" : ""}${r.dup ? " · 이미 있는 기록 같아요" : ""}</span><br>
          <span class="hint">${esc(r.name)}</span></span></label>`
        : `<p class="hint" style="margin:0">${TS.tic("warn")}${esc(r.name)}: ${esc(r.error)}</p>`).join("")}
      <div class="actions"><div class="right"><button type="button" id="impCancel">취소</button>
        <button type="button" class="primary" id="impSave" ${ok.length ? "" : "disabled"}>선택한 기록 저장</button></div></div>`;
    $("impCancel").onclick = () => $("importDlg").close();
    $("impSave").onclick = async () => {
      const sel = [...$("importBody").querySelectorAll("[data-imp]:checked")].map((c) => pending[+c.dataset.imp].act);
      if (!sel.length) return;
      $("impSave").disabled = true;
      let last = null;
      for (let i = 0; i < sel.length; i++) { $("impSave").textContent = `저장 중… ${i + 1}/${sel.length}`; last = await TS.addActivity(sel[i]); }
      $("importDlg").close();
      showTab("activity");
      if (sel.length === 1 && last) openActivity(last, true);
    };
  }

  document.addEventListener("click", async (e) => {
    if (!e.target.closest("#resetQ")) return;
    if (!await TS.ask("문진표를 처음부터 다시 쓸까요? 앞으로의 자동 계획은 지워지고, 완료한 기록·활동은 그대로 남아요.", "다시 쓰기")) return;
    { const d = $("appsetDlg"); if (d && d.open) d.close(); }
    if (!(TS.resetProfile && await TS.resetProfile())) alert("지금은 할 수 없어요. 로그인과 인터넷 연결을 확인해 주세요.");
  });
  async function refresh() { acts = await TS.listActivities(); renderCurrent(); }
  window.addEventListener("ts:activities", refresh);
  window.addEventListener("ts:profile", renderCurrent);
  window.addEventListener("ts:auth", () => { if (current === "me") renderMe(); else if (current === "home") renderHome(); });
  window.addEventListener("ts:owner", () => { if (current === "me") renderMe(); }); // 운영자 확인이 끝나면 운영자 줄을 바로 보여 줘요
  window.addEventListener("ts:sessions", () => { if (current === "home") renderHome(); });
  window.addEventListener("ts:journal", () => { if (current === "home") renderHome(); });

  // ---------- 계산 도구 ----------
  const km = (a) => (+a.distance_m || 0) / 1000;
  const dateOf = (a) => new Date(a.started_at);
  const sum = (list, f) => list.reduce((x, a) => x + f(a), 0);
  function inRange(list, from, to) { return list.filter((a) => { const d = dateOf(a); return d >= from && d < to; }); }
  function paceOf(a) { return a.distance_m > 0 ? (a.duration_s * 1000) / a.distance_m : 0; }
  function speedText(a) { return a.sport === "bike" ? `${((a.distance_m / Math.max(a.duration_s, 1)) * 3.6).toFixed(1)} km/h` : a.sport === "swim" ? `${fmtDur((a.duration_s * 100) / Math.max(a.distance_m, 1))} /100m` : fmtPace(paceOf(a)); }
  const numU = (t) => String(t).replace(/^([\d.,:'"]+)([^\d.,:'"].*)$/, (m, n, u) => `${n}<i>${u}</i>`); // 10.10km → 숫자는 크게, 단위는 작게
  function distText(a) { return a.sport === "swim" ? `${Math.round(a.distance_m || 0)}m` : `${fmtKm(a.distance_m)}km`; }
  function zoneOfNotes(n) { const m = /\bZ(\d)/.exec(n || ""); return m ? +m[1] : null; }
  const sessSport = (cat) => ({ 러닝: "run", 사이클: "bike", 브릭: "bike", 수영: "swim" }[cat] || "run");


  // 경로에서 가장 빠른 구간 찾기 (예: 이 활동 안의 최고 5km)
  function bestEffort(a, d) {
    const r = a.route;
    if (!r || r.length < 2 || (a.distance_m || 0) < d) return null;
    const cum = [0];
    for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + hav(r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]));
    let j = 0, best = null;
    for (let i = 1; i < r.length; i++) {
      while (j < i && cum[i] - cum[j + 1] >= d) j++;
      if (cum[i] - cum[j] >= d) {
        const t = ((r[i][2] - r[j][2]) * d) / (cum[i] - cum[j]);
        if (best == null || t < best) best = t;
      }
    }
    return best;
  }
  const EFFORTS = [["1km", 1000], ["5km", 5000], ["10km", 10000], ["하프", 21097], ["풀코스", 42195]];
  function appPRs() {
    const out = [];
    for (const [l, d] of EFFORTS) {
      let best = null, from = null;
      acts.filter((a) => a.sport === "run").forEach((a) => {
        let t = bestEffort(a, d);
        if (t == null && a.distance_m >= d && a.distance_m <= d * 1.05) t = a.duration_s * (d / a.distance_m);
        if (t != null && (best == null || t < best)) { best = t; from = a; }
      });
      if (best != null) out.push({ label: `달리기 ${l}`, sec: best, from });
    }
    return out;
  }

  // 연속 훈련일
  function streaks() {
    const days = [...new Set(acts.map((a) => iso(dateOf(a))))].sort();
    let max = 0, run = 0, prev = null;
    days.forEach((d) => {
      run = prev && iso(addDays(new Date(prev + "T00:00:00"), 1)) === d ? run + 1 : 1;
      max = Math.max(max, run); prev = d;
    });
    let cur = 0, day = new Date();
    const set = new Set(days);
    if (!set.has(iso(day))) day = addDays(day, -1);
    while (set.has(iso(day))) { cur++; day = addDays(day, -1); }
    return { max, cur };
  }

  // ---------- 배지 ----------
  function stats() {
    const byWeek = {}, byMonth = {};
    acts.forEach((a) => {
      const w = iso(mondayOf(dateOf(a)));
      (byWeek[w] = byWeek[w] || { n: 0, sports: new Set() }).n++;
      byWeek[w].sports.add(a.sport);
      const m = a.started_at.slice(0, 7);
      byMonth[m] = (byMonth[m] || 0) + km(a);
    });
    const maxOf = (s) => Math.max(0, ...acts.filter((a) => a.sport === s).map((a) => a.distance_m || 0));
    return {
      count: acts.length,
      total: sum(acts, km),
      maxRun: maxOf("run"), maxBike: maxOf("bike"), maxSwim: maxOf("swim"),
      maxWeekN: Math.max(0, ...Object.values(byWeek).map((w) => w.n)),
      triWeek: Object.values(byWeek).some((w) => ["run", "bike", "swim"].every((s) => w.sports.has(s))),
      maxMonth: Math.max(0, ...Object.values(byMonth)),
      early: acts.some((a) => dateOf(a).getHours() < 6),
      night: acts.some((a) => dateOf(a).getHours() >= 21),
      streak: streaks().max,
    };
  }
  const BADGES = [
    { m: "1st", name: "첫 기록", desc: "첫 활동 기록", p: (s) => [s.count, 1] },
    { m: "5K", name: "5K 완주", desc: "한 번에 5km 달리기", p: (s) => [s.maxRun / 1000, 5] },
    { m: "10K", name: "10K 완주", desc: "한 번에 10km 달리기", p: (s) => [s.maxRun / 1000, 10] },
    { m: "21K", name: "하프 완주", desc: "한 번에 21.1km 달리기", p: (s) => [s.maxRun / 1000, 21.1] },
    { m: "42K", name: "풀코스 완주", desc: "한 번에 42.2km 달리기", p: (s) => [s.maxRun / 1000, 42.2] },
    { m: "50", name: "50km 라이드", desc: "한 번에 50km 자전거", p: (s) => [s.maxBike / 1000, 50] },
    { m: "100", name: "100km 라이드", desc: "한 번에 100km 자전거", p: (s) => [s.maxBike / 1000, 100] },
    { m: "1.5K", name: "1500m 수영", desc: "한 번에 1500m 수영", p: (s) => [s.maxSwim, 1500] },
    { m: "TRI", name: "트라이 위크", desc: "한 주에 수영·자전거·달리기 모두", p: (s) => [s.triWeek ? 1 : 0, 1] },
    { m: "3회", name: "주 3회", desc: "한 주에 3번 이상 훈련", p: (s) => [s.maxWeekN, 3] },
    { m: "7일", name: "7일 연속", desc: "7일 연속 훈련", p: (s) => [s.streak, 7] },
    { m: "100", name: "한 달 100km", desc: "한 달 동안 100km", p: (s) => [s.maxMonth, 100] },
    { m: "500", name: "누적 500km", desc: "지금까지 500km", p: (s) => [s.total, 500] },
    { m: ICO.sun, name: "새벽 훈련", desc: "오전 6시 전에 시작", p: (s) => [s.early ? 1 : 0, 1] },
    { m: ICO.moon, name: "야간 훈련", desc: "오후 9시 이후 시작", p: (s) => [s.night ? 1 : 0, 1] },
  ];
  // 배지 하나: 둘레 링 = 얼마나 왔는지, 다 채우면 파란 메달
  const medal = (b, c, g, desc) => { const ok = c >= g, n = Math.min(1, g ? c / g : 0);
    return `<div class="md${ok ? " ok" : ""}" title="${esc(b.desc)}"><span class="md-c" style="--p:${Math.round(n * 100)}"><b>${b.m}</b></span><em>${esc(b.name)}</em><small>${ok ? "획득" : g > 1 ? `${Math.floor(Math.min(c, g) * 10) / 10}/${g}` : "아직"}</small>${desc ? `<p>${esc(b.desc)}</p>` : ""}</div>`; };
  function openBadges() { // 🎖 내 배지 모두 보기 (받은 배지 · 앞으로 받을 배지)
    let d = $("badgeDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "badgeDlg"; d.className = "wide-dlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    const s = stats();
    const list = BADGES.map((b) => { const [c, g] = b.p(s); return { b, ok: c >= g, c, g }; });
    const got = list.filter((x) => x.ok), rest = list.filter((x) => !x.ok).sort((a, z) => z.c / z.g - a.c / a.g);
    const tile = (x) => medal(x.b, x.c, x.g, true);
    d.innerHTML = `<div class="wide-hd"><b>내 배지</b><span class="hint">${got.length}/${BADGES.length}</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="wide-body" style="padding:14px">
        <h3 style="margin:0 0 8px">받은 배지 ${got.length}개</h3>
        ${got.length ? `<div class="badges">${got.map(tile).join("")}</div>` : '<p class="hint">아직 받은 배지가 없어요. 첫 운동을 기록하면 바로 하나 받아요.</p>'}
        <h3 style="margin:16px 0 8px">앞으로 받을 배지 ${rest.length}개</h3><div class="badges">${rest.map(tile).join("")}</div>
      </div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    if (!d.open) d.showModal();
  }
  const LEVELS = [[0, "스타터"], [50, "무버"], [200, "챌린저"], [500, "애슬리트"], [1000, "엘리트"], [2500, "마스터"], [5000, "레전드"]];
  function levelOf(total) {
    let i = 0;
    LEVELS.forEach((l, k) => { if (total >= l[0]) i = k; });
    const next = LEVELS[i + 1];
    return { n: i + 1, name: LEVELS[i][1], next, pct: next ? ((total - LEVELS[i][0]) / (next[0] - LEVELS[i][0])) * 100 : 100 };
  }

  // ---------- 막대 그래프 ----------
  function bars(values, labels) {
    const max = Math.max(...values, 0.001);
    return `<div class="bars">${values.map((v, i) => `<div class="b" title="${v.toFixed(1)}km">
      <i class="${v ? "" : "zero"}" style="height:${v ? Math.max(4, (v / max) * 100) : 3}%"></i><span>${labels[i] || ""}</span></div>`).join("")}</div>`;
  }

  // ---------- 홈 ----------
  // 달력 메모(자동 계획)에서 존·거리·구성 꺼내기
  let homeDay = null, homeOn = iso(new Date()); // homeOn: 홈을 마지막으로 그린 날
  const ZC = window.ZONE ? window.ZONE.colors : ["#6ea8f7", "#36b374", "#eabf4a", "#ee8a42", "#dd4a62"]; // Z1~Z5
  const ZFG = (z) => (z === 5 ? "#fff" : "#14181f"); // 밝은 바탕에는 어두운 글자 (흰 글자는 주황·초록 위에서 잘 안 보여요)
  // 세트 구조 한 줄 요약 (시안식): 메모의 '구성:' 본세트에서 "1km × 6회" 같은 패턴만 뽑아 "1km×6"로.
  //  워밍업 스트라이드("20초 × 4", '회' 없음)·드릴은 제외 → 본세트만. 숫자·단위는 엔진이 쓴 그대로.
  function setSummary(notes) {
    const steps = []; let inSteps = false;
    String(notes || "").split("\n").forEach((l) => {
      if (l.startsWith("구성:")) { inSteps = true; return; }
      if (l.startsWith("대안구성:")) { inSteps = false; return; }
      if (inSteps && l.startsWith("- ")) steps.push(l.slice(2));
      else if (inSteps && !l.trim()) inSteps = false;
    });
    const m = steps.join("\n").match(/(\d+(?:~\d+)?\s*(?:km|m|분|초))\s*(?:Z\d\s*)?×\s*(\d+)\s*회/);
    return m ? m[1].replace(/\s+/g, "") + "×" + m[2] : "";
  }
  TS.setSummary = setSummary;

  function parseNotes(s) {
    const lines = (s.notes || "").split("\n");
    const head = lines[0] || "";
    const z = zoneOfNotes(head);
    const hp = head.replace("[자동 계획]", "").split("·").map((x) => x.trim());
    const steps = [], altSteps = [];
    let inAlt = false;
    let inSteps = false;
    lines.forEach((l) => {
      if (l.startsWith("구성:")) { inSteps = true; return; }
      if (l.startsWith("대안구성:")) { inAlt = true; inSteps = false; return; }
      if (inAlt && l.startsWith("- ")) { altSteps.push(l.slice(2)); return; }
      if (inSteps && l.startsWith("- ")) steps.push(l.slice(2));
      else if (inSteps && !l.trim()) inSteps = false;
    });
    const distLine = lines.find((l) => l.startsWith("목표: 권장 거리 "));
    const dist = distLine ? distLine.replace("목표: 권장 거리 ", "").replace(/(수영|자전거|달리기)\s*/g, "").replace(/\s*\(.*?\)/g, "") : "";
    return {
      z, tag: head.startsWith("[자동 계획]") ? hp[1] : "", rpe: head.startsWith("[자동 계획]") ? (hp[2] || "").replace("RPE ", "") : "",
      steps, dist, set: setSummary(s.notes), point: ((lines.find((l) => l.startsWith("포인트:")) || "").replace("포인트: ", "")),
      alt: (() => { const a = lines.find((l) => l.startsWith("대안: ")); if (!a) return null; const [name, why] = a.replace("대안: ", "").split(" — "); return { name, why: why || "", steps: altSteps }; })(),
      ride: (() => { const r = lines.find((l) => l.startsWith("라이딩데이터: ")); if (!r) return null; try { return JSON.parse(r.replace("라이딩데이터: ", "")); } catch (e) { return null; } })(), // 🚴 인라이드 가이드용 구간 데이터
    };
  }

  // 훈련 한 개 자세히: 이름 → 숫자 한 줄 → 강도 막대 → 순서(steps.js) → 가이드. 훈련 계획 화면(profile.js sessionCard)도 같은 모양
  function sessHtml(s, canStart) {
    const n = parseNotes(s), U = TS.ui;
    if (s.category === "휴식") return `<div class="hsess"><b class="t">휴식</b><p class="hs-rest">${esc(n.point || "푹 쉬고 다음 훈련을 준비해요.")}</p></div>`;
    const start = canStart && !s.completed ? `<button type="button" class="primary tl-st" data-start="${esc(s.id)}">${s.category === "수영" ? "기록하기" : "이 훈련 시작"}</button>` : "";
    return `<div class="hsess${s.completed ? " done" : ""}">
      ${TS.sessTop({ small: [U.slotOf(s), U.SPNAME[s.category] || s.category].filter(Boolean).join(" · "), race: /🏁/.test(s.title), name: U.bare(s) || s.title, done: s.completed, start,
        badge: n.z ? `<span class="zb" style="background:${ZC[n.z - 1]};color:${ZFG(n.z)}">Z${n.z}${n.tag ? " " + esc(n.tag) : ""}</span>` : "",
        dist: s.category === "사이클" ? "" : n.dist, time: s.duration_min ? s.duration_min + "분" : "", rpe: n.rpe, level: n.z ? "" : s.intensity,
        bar: n.steps.length && !/🏁/.test(s.title) ? (window.ZONE && window.ZONE.sessBar ? window.ZONE.sessBar(n.steps, s.category, n.z, n.ride, graphBtn(s, n), +s.duration_min || 0) : graphBtn(s, n)) : "" })}
      ${n.steps.length ? TS.stepTable(n.steps, n.z, s.category, n.dist) : ""}
      ${!n.steps.length && !n.point && !n.ride && s.notes && !/^\[자동 계획\]/.test(s.notes) ? `<p class="tl-p memo">${esc(s.notes)}</p>` : ""}
      ${n.point && !s.completed ? `<p class="tl-p">${esc(n.point)}</p>` : ""}
      ${TS.strCard(n.steps)}
      ${n.steps.length && TS.terms ? TS.terms.guideRow(s.category, ((n.steps.find((t) => /이번 주는/.test(t)) || "").match(/'([^']+)'/) || [])[1]) : ""}
      ${n.alt ? TS.sessAlt(n.alt.name, n.alt.why, TS.stepTable(n.alt.steps, 0, s.category)) : ""}
    </div>`;
  }
  function startSession(s) {
    if (!s) return;
    const note = (s.notes || "").split("\n").filter((l) => l.startsWith("목표:")).map((l) => l.replace("목표: ", "")).join("\n");
    const ride = parseNotes(s).ride; // 🚴 자전거 구조화 운동이면 '라이딩 가이드'(즈위프트식 구간 재생)로 시작
    if (ride && ride.segs && ride.segs.length && TS.openBikeGuide) { TS.openBikeGuide({ name: ride.n || s.title.replace(/^.*?· /, ""), segs: ride.segs, ftp: ride.ftp, sessionId: s.id, title: s.title }); return; }
    if (s.category === "수영") TS.openManual({ sport: "swim", sessionId: s.id, title: s.title });
    else TS.openTracker({ sport: sessSport(s.category), sessionId: s.id, title: s.title, note, sess: s });
  }
  TS.sessHtml = sessHtml;
  TS.parseNotes = parseNotes;
  TS.startSession = startSession;

  let homeSeq = 0, homeLast = ""; // 홈을 여러 번 연달아 그려도 마지막 것만, 내용이 같으면 다시 그리지 않아요 (깜빡임 방지)
  // 숫자 한 줄: [[값, 단위, 이름], …]
  const numRow = (a) => `<div class="hm-n">${a.map(([v, u, k]) => `<div><b>${v === "0.0" ? 0 : v}${u ? `<i>${u}</i>` : ""}</b><span>${k}</span></div>`).join("")}</div>`;
  // 💪 보강을 하면 좋은 날이면 한 줄 (누르면 자세히 화면의 보강 칸으로)
  const strRow = (list) => { const s = list.find((x) => TS.strOf(parseNotes(x).steps)); if (!s) return ""; const o = TS.strOf(parseNotes(s).steps); return `<button type="button" class="hm-str" data-view="${esc(s.id)}" data-str="1">${ICO.strength}<b>보강 추천</b><span>${esc(o.name)}${o.time ? ` ${esc(o.time)}` : ""}</span>${ICO.chev}</button>`; };
  // 📊 훈련 강도 그래프: 구간마다 한 덩어리 (가로 = 시간, 높이·색 = 강도) + 아래에 몇 분인지. 모양은 app.js blocksOf 하나 (계획 탭의 작은 그래프와 같음)
  function barGraph(s) {
    const b = TS.ui.blocksOf(s), T = b.reduce((q, x) => q + x.m, 0); if (!T) return "";
    const W = Math.min(560, ($("homeBody").clientWidth || 350) - 32) - 24, px = (m) => (m / T) * W;
    const top = b[0].top, dur = s.duration_min || 0;
    // 드릴은 적힌 훈련 시간에 안 들어 있어요 → 그럴 땐 '드릴 포함'이라고 알려줘요
    const over = !dur || T > Math.max(dur + 3, dur * 1.1), drill = over && dur && (parseNotes(s).steps || []).some((x) => /^드릴/.test(x));
    const lab = (x) => { const t = String(Math.round(x.m)); return b.length > 1 && !x.rest && x.m >= 0.75 && px(x.m) >= t.length * 7 + 1 ? `<b>${t}</b>` : ""; };
    return `<div class="hm-gw" data-view="${esc(s.id)}" aria-hidden="true"><div class="hm-g">${Array.from({ length: top }, (_, k) => `<u data-z="Z${k + 1}" style="bottom:${(((k + 1) / top) * 100).toFixed(1)}%;--c:${ZC[k]}"></u>`).join("")}${TS.ui.barsHtml(b, lab)}</div><p${b.length > 1 ? "" : ' class="one"'}>${drill ? "드릴 포함 " : ""}총 ${over ? `약 ${Math.round(T)}` : dur}분</p></div>`;
  }
  const HOME_WAIT = () => `<div class="dc-r rest"><span class="cx-ic">${ICO.again}</span><div class="dc-b"><span>이번 주 훈련을</span><b>불러오는 중이에요</b></div></div>`;
  TS.homeWait = () => { const b = $("hMakePlan"), c = b && b.closest(".hm-c"); if (c) c.innerHTML = HOME_WAIT(); }; // 로그인 전에 그려 둔 '아직 계획이 없어요'를 바꿔요
  async function renderHome() {
    const seq = ++homeSeq, U = TS.ui;
    document.body.classList.toggle("guest", !(TS.auth && TS.auth.user)); // 로그아웃이면 종목·심박 존·레벨 기준표 숨김
    const p = TS.getProfile ? TS.getProfile() : null;
    const now = new Date();
    const h = now.getHours();
    const greet = h < 5 ? "늦은 밤이에요" : h < 11 ? "좋은 아침이에요" : h < 17 ? "좋은 오후예요" : "좋은 저녁이에요";
    const nick = (TS.auth && TS.auth.member && TS.auth.member.nickname) || (p && p.nickname) || ""; // 로그인했으면 계정 닉네임
    const mon = mondayOf(now);
    const { data: weekSess, error: weekErr } = await TS.weekSessions(mon);
    if (seq !== homeSeq) return; // 그사이 더 새로 그리기 시작했으면 이건 버려요
    const sun = iso(addDays(mon, 6)), kept = weekErr && TS.hasRange(iso(mon), sun); // 지금은 못 불러왔어도 아까 불러온 게 있으면 그걸 보여줘요
    const plan = weekSess || (kept ? TS.getSessions().filter((s) => s.date >= iso(mon) && s.date <= sun) : []), noLoad = !!weekErr && !kept;
    const todayIso = iso(now), today0 = new Date(now.toDateString());
    if (!homeDay || homeDay < iso(mon) || homeDay > sun || (homeOn !== todayIso && homeDay === homeOn)) homeDay = todayIso; // 날짜가 바뀌었으면 어제가 아니라 오늘
    homeOn = todayIso;

    // ---- 이번 주 한 줄 (계획 탭 달력과 같은 칸) ----
    const cells = DAY.map((dn, i) => {
      const d = addDays(mon, i), dIso = iso(d), ss = plan.filter((s) => s.date === dIso);
      const hard = ss.slice().sort((a, b) => (parseNotes(b).z || 0) - (parseNotes(a).z || 0))[0];
      const say = [`${dn}요일 ${d.getDate()}일`, ...(ss.length ? ss.map((s) => `${U.SPNAME[s.category] || s.category} ${U.bare(s)}${s.completed ? " 완료" : ""}`) : ["휴식"])].join(", ");
      return `<button type="button" class="cx${dIso === todayIso ? " today" : ""}${dIso === homeDay ? " sel" : ""}" data-hday="${dIso}" aria-label="${esc(say)}"><span class="cx-n">${d.getDate()}</span>${ss.length
        ? `<span class="cx-g${ss.length > 1 ? " two" : ""}">${ss.slice(0, 2).map((s) => U.chip(s)).join("")}</span><span class="cx-t">${ss.length > 2 ? `+${ss.length - 2}` : esc(U.wordOf(hard))}</span>` : ""}</button>`;
    }).join("");

    // ---- 고른 날의 훈련 ----
    const nameDay = (dIso) => { const d = new Date(dIso + "T00:00:00"), g = Math.round((d - today0) / 864e5); return g === 0 ? "오늘" : g === 1 ? "내일" : g === -1 ? "어제" : `${d.getMonth() + 1}/${d.getDate()} ${DAY[(d.getDay() + 6) % 7]}`; };
    const byTime = (a, b) => String(a.start_time || "").localeCompare(String(b.start_time || ""));
    const list = plan.filter((s) => s.date === homeDay).sort(byTime), lab = nameDay(homeDay);
    const isRest = (s) => s.category === "휴식", mainS = list.find((s) => !s.completed && !isRest(s)) || list.find((s) => !isRest(s)) || null, restS = !mainS && list[0]; // 쉬는 날로 바꾼 날은 휴식 카드로
    const sport = (s) => U.SPNAME[s.category] || s.category || "훈련";
    const row = (s, top, mini) => `<div class="dc-r${s.completed ? " done" : ""}" data-view="${esc(s.id)}" role="button" tabindex="0">${U.chip(s)}<div class="dc-b"><span>${esc(top)}</span><b>${esc(U.bare(s))}</b></div>${mini || `<i class="dc-c">${ICO.chev}</i>`}</div>`;
    const graph = (s) => barGraph(s);
    const jm = TS.journal && homeDay <= todayIso ? (TS.journal.mark(homeDay) || ICO.edit) : "";
    const jBtn = jm ? `<button type="button" class="dc-j" data-jn="${homeDay}" aria-label="일지 쓰기">${jm}</button>` : "";
    let hero, next = null;
    if (mainS) {
      const n = parseNotes(mainS), t = homeDay === todayIso;
      const nums = [mainS.duration_min ? [mainS.duration_min, "분", "시간"] : 0, U.distOf(mainS) ? [...(/^([\d.,~]+)\s*(.*)$/.exec(U.distOf(mainS)) || [0, esc(U.distOf(mainS)), ""]).slice(1), "거리"] : 0, n.z ? [U.FEEL[n.z], "", "강도"] : 0].filter(Boolean);
      hero = `${row(mainS, [lab, U.slotOf(mainS), sport(mainS), mainS.completed ? "완료" : ""].filter(Boolean).join(" · "))}${graph(mainS)}${nums.length ? numRow(nums) : ""}
        ${strRow(list)}<div class="dc-a">${mainS.completed ? "" : t ? `<button type="button" class="primary" data-start="${esc(mainS.id)}">${mainS.category === "수영" ? "기록하기" : `${ICO.play}시작하기`}</button>` : homeDay < todayIso ? `<button type="button" class="primary" data-hdone="${esc(mainS.id)}">완료로 표시</button>` : ""}<button type="button" data-view="${esc(mainS.id)}">자세히</button>${jBtn}</div>
        ${list.filter((s) => s !== mainS && !isRest(s)).map((s) => `<div class="hm-x">${row(s, [U.slotOf(s), sport(s), s.duration_min ? s.duration_min + "분" : "", s.completed ? "완료" : ""].filter(Boolean).join(" · "))}</div>`).join("")}`;
    } else if (plan.length) { // 쉬는 날: 다음 훈련을 미리 보여줘요
      next = plan.concat((TS.getSessions ? TS.getSessions() : []).filter((s) => !plan.some((q) => q.id === s.id))).filter((s) => s.date > homeDay && !s.completed && !isRest(s)).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b))[0] || null;
      hero = `<div class="dc-r rest"${restS ? ` data-view="${esc(restS.id)}" role="button" tabindex="0"` : ""}><span class="cx-ic">${ICO.moon}</span><div class="dc-b"><span>${lab}</span><b>휴식</b></div></div>
        ${next ? `<div class="hm-x">${row(next, ["다음", nameDay(next.date), `${sport(next)} ${next.duration_min ? next.duration_min + "분" : ""}`.trim()].join(" · "))}${graph(next)}</div>` : ""}
        <div class="dc-a">${restS ? `<button type="button" data-view="${esc(restS.id)}">자세히</button>` : `<button type="button" data-hadd="${homeDay}">훈련 추가</button>`}${jBtn}</div>`;
    } else if (noLoad) hero = `<div class="dc-r rest"><span class="cx-ic">${ICO.again}</span><div class="dc-b"><span>이번 주 훈련을</span><b>불러오지 못했어요</b></div></div>
        <div class="dc-a"><button type="button" class="primary" id="hAgain">다시 불러오기</button></div>`; // 계획이 있을 수도 있으니 '계획 만들기'를 권하지 않아요
    else if (TS.pending()) hero = HOME_WAIT(); // 인터넷이 느려 로그인 확인이 늦을 때 (예전엔 '아직 계획이 없어요'로 보였어요)
    else hero = `<div class="dc-r rest"><span class="cx-ic">${ICO.plan}</span><div class="dc-b"><span>이번 주</span><b>아직 계획이 없어요</b></div></div>
        <div class="dc-a"><button type="button" class="primary" id="hMakePlan">자동 계획 만들기</button><button type="button" data-hadd="${homeDay}">직접 추가</button></div>`;

    const cur = streaks().cur; // 며칠 연속 기록했는지

    // ---- 다가오는 대회 ----
    const races = ((p && p.races) || []).map((r, i) => [r, i]).filter(([r]) => r.date && new Date(r.date + "T00:00:00") >= today0).sort((a, b) => a[0].date.localeCompare(b[0].date));
    const raceHtml = races.length
      ? `<section class="hm-c"><div class="hm-t"><h3>다가오는 대회</h3><button type="button" data-raceadd="1">${ICO.plus}추가</button></div>${races.slice(0, 4).map(([r, i]) => { const dd = Math.round((new Date(r.date + "T00:00:00") - today0) / 864e5);
        return `<div class="hm-r"><b class="hm-d${dd <= 14 ? " hot" : ""}">${dd ? `D-${dd}` : "오늘"}</b><div class="dc-b"><b>${esc(r.name || "대회")}</b><span>${[r.date.slice(5).replace("-", "/"), esc(r.event || ""), dd <= 14 && dd > 0 ? "조정기" : ""].filter(Boolean).join(" · ")}</span></div><button type="button" class="hm-del" data-racerm="${i}" aria-label="${esc(r.name || "대회")} 삭제">${ICO.x}</button></div>`; }).join("")}</section>`
      : `<button type="button" class="hm-c hm-add" data-raceadd="1"><span class="hm-i">${ICO.flag}</span><span class="dc-b"><b>대회 추가</b><span>날짜에 맞춰 훈련을 조절해요</span></span>${ICO.plus}</button>`;

    const homeHtml = `
      <div class="hm-hi"><div><span>${now.getMonth() + 1}월 ${now.getDate()}일 ${DAY[(now.getDay() + 6) % 7]}요일</span><h1>${nick ? `${esc(nick)}님, ` : ""}${greet}</h1></div>
        ${cur > 1 ? `<span class="hm-st" aria-label="${cur}일 연속 기록">${ICO.fire}${cur}일</span>` : ""}</div>
      ${TS.isRecording && TS.isRecording() ? '<button type="button" class="primary hm-rec" id="hGo"><i></i>기록 중 · 돌아가기</button>' : ""}
      ${U.raceBannerHtml(14)}
      <div class="hm-wk"><div class="cw-h" aria-hidden="true">${DAY.map((x) => `<span>${x}</span>`).join("")}</div><div class="cw cur${plan.length ? "" : " no"}"><div>${cells}</div></div></div>
      <section class="hm-c hm-h">${hero}</section>
      <div class="hm-q">
        <button type="button" data-qa="track"><i>${ICO.play}</i>운동 시작</button>
        <button type="button" data-qa="manual"><i>${ICO.edit}</i>직접 기록</button>
        <button type="button" data-qa="import"><i>${ICO.watch}</i>시계 기록</button>
        ${TS.coach ? `<button type="button" data-coach="chat"><i>${ICO.coach}</i>코치</button>` : ""}
      </div>
      ${raceHtml}
      ${p && p.detail === "quick" ? `<button type="button" class="hm-c hm-add" data-detail-go="1"><span class="hm-i">${ICO.clipboard}</span><span class="dc-b"><b>계획을 더 정확하게</b><span>기록·거리를 적으면 딱 맞게 짜 드려요 · 약 5분</span></span>${ICO.chev}</button>` : ""}
      ${acts[0] ? `<section class="hm-c"><div class="hm-t"><h3>최근 활동</h3><button type="button" data-goact="1">전체${ICO.chev}</button></div>${acts.slice(0, 2).map(actCard).join("")}</section>` : ""}
    `;
    const box = $("homeBody"), homeKey = (TS.explain ? TS.explain.mode() : "") + homeHtml; // 초보용·고급용을 바꾸면 다시 그려요
    if (homeKey === homeLast && box.firstElementChild) return; // 똑같으면 그대로 둬요
    homeLast = homeKey;
    box.innerHTML = homeHtml;
    const on = (sel, fn) => box.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });
    const find = (id) => plan.find((x) => String(x.id) === id) || (next && String(next.id) === id ? next : null);
    on("#hGo", () => TS.openTracker());
    on("#hMakePlan", () => TS.openPlan()); on("#hAgain", (b) => { b.disabled = true; TS.reload(); });
    on("[data-qa]", (b) => { const k = b.dataset.qa; if (k === "track") TS.openTracker(); else if (k === "manual") TS.openManual(); else { const ib = $("importBtn"); if (ib) ib.click(); } });
    on("[data-goact]", () => showTab("activity"));
    on("[data-raceadd]", () => TS.openRaceAdd());
    on("[data-racerm]", (b) => TS.removeRace(+b.dataset.racerm));
    on("[data-coach]", () => TS.coach.openChat());
    on("[data-hday]", (b) => { homeDay = b.dataset.hday; renderHome(); });
    on("[data-start]", (b) => startSession(find(b.dataset.start)));
    on("[data-hdone]", (b) => U.done(find(b.dataset.hdone)));
    on("[data-hadd]", (b) => U.add(b.dataset.hadd));
    on("[data-view]", (b) => { const s = find(b.dataset.view); if (s) U.view(s, b.dataset.str ? ".tl-str" : ""); });
    box.querySelectorAll('.dc-r[role="button"]').forEach((el) => { el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } }; });
    if (TS.journal) TS.journal.bind(box);
    bindActCards(box);
    fitHome();
  }
  // 탭바에 반쯤 걸치는 카드가 있으면, 훈련 그래프와 카드 사이를 조금씩 키워서 그 카드가 탭바 아래에서 시작하게 해요
  //  그래도 안 맞으면 카드를 조금씩 작게(hm-s1 → hm-s2) 해서 다시 맞춰 봐요
  function fitHome() {
    const box = $("homeBody"), bar = document.querySelector(".tabbar");
    if (!box.offsetWidth || !bar) return;
    for (const lv of ["", "hm-s1", "hm-s1 hm-s2", ""]) { box.className = lv; if (fitHomeAt(box, bar)) break; }
    box.querySelectorAll(".hm-g").forEach((g) => { // 작은 화면에서 그래프가 낮아지면 Z1~Z5 글자끼리 겹쳐요 → 한 칸 높이에 맞춰 작게
      const n = g.querySelectorAll("u").length, h = n ? g.offsetHeight / n : 99, on = h < 15;
      [["--zf", `${Math.max(8, Math.min(11, h - 2)).toFixed(1)}px`], ["--zl", `${h.toFixed(1)}px`], ["--zt", "0px"]].forEach(([k, v]) => (on ? g.style.setProperty(k, v) : g.style.removeProperty(k)));
    });
    TS.ui.fitNames(box);
  }
  function fitHomeAt(box, bar) { // 딱 맞으면 true
    const g = box.querySelector(".hm-g");
    if (g) g.style.height = ""; box.style.gap = ""; box.querySelectorAll(".act").forEach((el) => { el.style.display = ""; });
    let y0 = 0; for (let e = box; e; e = e.offsetParent) y0 += e.offsetTop;
    const line = innerHeight - (parseFloat(getComputedStyle(bar).bottom) || 14) - (bar.classList.contains("tb-mini") ? 64 : bar.offsetHeight) - 6;
    const kids = [...box.children], top = (el) => y0 + el.offsetTop - box.offsetTop, k = kids.findIndex((el) => top(el) < line + 6 && top(el) + el.offsetHeight > line);
    if (k < 1) return true;
    const act2 = kids[k].querySelectorAll(".act")[1]; // '최근 활동'이 걸치면 한 개만 보여줘서 딱 맞게
    if (act2 && top(kids[k]) + kids[k].offsetHeight - act2.offsetHeight - line <= k * 4) { act2.style.display = "none"; if (top(kids[k]) + kids[k].offsetHeight <= line) return true; }
    const mine = g && kids.slice(0, k + 1).some((el) => el.contains(g)), over = top(kids[k]) + kids[k].offsetHeight - line;
    if (over <= k * 4 + (mine ? 24 : 0)) { // 조금만 넘치면 살짝 줄여서 다 보이게
      const less = Math.min(4, over / k);
      box.style.gap = `${10 - less}px`; if (over > less * k) g.style.height = `${g.offsetHeight - (over - less * k)}px`;
      return true;
    }
    const need = line + 8 - top(kids[k]), up = mine && !kids[k].contains(g) ? Math.min(84, Math.max(0, need - (k > 2 ? k * 2 : 0))) : 0, each = Math.ceil((need - up) / k);
    if (each > 15) { box.querySelectorAll(".act").forEach((el) => { el.style.display = ""; }); return false; } // 많이 모자라면 그대로 둬요
    if (up) g.style.height = `${g.offsetHeight + up}px`;
    box.style.gap = `${10 + each}px`;
    return true;
  }
  addEventListener("resize", () => { if (current === "home") fitHome(); });
  if (document.fonts && document.fonts.addEventListener) { let ft = 0; document.fonts.addEventListener("loadingdone", () => { clearTimeout(ft); ft = setTimeout(() => { if (current === "home") fitHome(); }, 60); }); } // 글꼴이 늦게 오면 글자 크기가 달라져요 → 그때 다시 맞춰요 (아이폰·안드로이드 모두)

  // ---------- 활동 목록·통계 ----------
  function actCard(a) {
    const d = dateOf(a), S = TS.ui.act(a.sport), m = /^([\d.,]+)(.*)$/.exec(distText(a)) || [0, distText(a), ""];
    const route = a.route && a.route.length > 1 ? TS.routeSvg(a.route, 64, 64) : S.ico;
    return `<button type="button" class="act" data-act="${esc(a.id)}">
      <span class="route" style="--z:${S.col}">${route}</span>
      <span class="dc-b"><b>${esc(a.title || SP[a.sport].name)}</b><span>${[`${d.getMonth() + 1}/${d.getDate()} ${DAY[(d.getDay() + 6) % 7]}`, fmtDur(a.duration_s), speedText(a), a.local ? "이 기기에만 저장" : ""].filter(Boolean).join(" · ")}</span></span>
      <span class="act-k">${m[1].includes(".") ? m[1].replace(/\.?0+$/, "") : m[1]}<i>${m[2]}</i></span>
    </button>`;
  }
  function bindActCards(root) {
    root.querySelectorAll("[data-act]").forEach((b) => {
      b.onclick = () => { const a = acts.find((x) => String(x.id) === b.dataset.act); if (a) openActivity(a); };
    });
  }

  function periodRange() {
    const now = new Date();
    if (period === "week") { const s = addDays(mondayOf(now), 7 * offset); return [s, addDays(s, 7)]; }
    if (period === "month") { const s = new Date(now.getFullYear(), now.getMonth() + offset, 1); return [s, new Date(s.getFullYear(), s.getMonth() + 1, 1)]; }
    if (period === "year") { const s = new Date(now.getFullYear() + offset, 0, 1); return [s, new Date(s.getFullYear() + 1, 0, 1)]; }
    return [new Date(2000, 0, 1), new Date(2100, 0, 1)];
  }
  function periodLabel(s) {
    if (period === "week") { const e = addDays(s, 6); return `${s.getMonth() + 1}/${s.getDate()} – ${e.getMonth() + 1}/${e.getDate()}`; }
    if (period === "month") return `${s.getFullYear()}년 ${s.getMonth() + 1}월`;
    if (period === "year") return `${s.getFullYear()}년`;
    return "전체 기간";
  }
  function renderActivity() {
    const [s, e] = periodRange();
    const pool = filter === "all" ? acts : acts.filter((a) => a.sport === filter);
    const list = inRange(pool, s, e);
    const totKm = sum(list, km), totT = sum(list, (a) => a.duration_s || 0);
    const runs = list.filter((a) => a.sport === "run");
    const runPace = sum(runs, (a) => a.distance_m || 0) ? (sum(runs, (a) => a.duration_s || 0) * 1000) / sum(runs, (a) => a.distance_m || 0) : 0;

    let vals = [], labels = [];
    if (period === "week") { vals = DAY.map((_, i) => sum(inRange(list, addDays(s, i), addDays(s, i + 1)), km)); labels = DAY; }
    else if (period === "month") {
      const n = new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate();
      for (let i = 0; i < n; i++) { vals.push(sum(inRange(list, addDays(s, i), addDays(s, i + 1)), km)); labels.push((i + 1) % 5 === 1 ? String(i + 1) : ""); }
    } else if (period === "year") {
      for (let m = 0; m < 12; m++) { vals.push(sum(inRange(list, new Date(s.getFullYear(), m, 1), new Date(s.getFullYear(), m + 1, 1)), km)); labels.push(String(m + 1)); }
    }

    $("actBody").innerHTML = `
      <div class="seg">${[["week", "주"], ["month", "월"], ["year", "년"], ["all", "전체"]].map(([k, l]) =>
        `<button type="button" data-period="${k}" class="${period === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="act-filter">${[["all", "전체"], ["run", "달리기"], ["bike", "자전거"], ["swim", "수영"], ["tri", "철인"]].map(([k, l]) =>
        `<button type="button" class="chip${filter === k ? " on" : ""}" data-filter="${k}">${l}</button>`).join("")}</div>
      <section class="hm-c">
        <div class="act-p">${period !== "all" ? `<button type="button" class="pl-ic nav prev" data-off="-1" aria-label="이전">${ICO.chev}</button>` : ""}<b>${periodLabel(s)}</b>${period !== "all" ? `<button type="button" class="pl-ic nav" data-off="1" aria-label="다음" ${offset >= 0 ? "disabled" : ""}>${ICO.chev}</button>` : ""}</div>
        ${list.length ? `${numRow([[totKm.toFixed(1), "km", "거리"], [fmtDur(totT), "", "시간"], [list.length, "회", "활동"], ...(runs.length ? [[fmtPace(runPace), "", "평균 페이스"]] : [])])}
        ${vals.length ? bars(vals, labels) : ""}` : `<p class="act-no">이 기간에는 기록이 없어요</p>`}
      </section>
      ${TS.store.cloud ? "" : `<div class="note" style="margin-bottom:12px">${TS.tic("warn")}활동 기록이 이 기기에만 저장되고 있어요. ${TS.auth && TS.auth.user ? "서버 저장이 잠시 안 되고 있어요 — 연결되면 계정에 저장돼요." : "로그인하면 계정에 저장돼요 (나 → 로그인)."}</div>`}
      ${list.length ? `<section class="hm-c">${list.map(actCard).join("")}</section>` : '<button type="button" class="primary act-first" id="aGo">운동 시작하기</button>'}
    `;
    $("actBody").querySelectorAll("[data-period]").forEach((b) => { b.onclick = () => { period = b.dataset.period; offset = 0; renderActivity(); }; });
    $("actBody").querySelectorAll("[data-filter]").forEach((b) => { b.onclick = () => { filter = b.dataset.filter; renderActivity(); }; });
    $("actBody").querySelectorAll("[data-off]").forEach((b) => { b.onclick = () => { offset = Math.min(0, offset + +b.dataset.off); renderActivity(); }; });
    if ($("aGo")) $("aGo").onclick = () => TS.openTracker();
    if ($("actStart")) $("actStart").onclick = () => TS.openTracker(); // ▶ 활동 탭 맨 위 기록 시작
    bindActCards($("actBody"));
  }

  // ---------- 활동 상세 ----------
  function openActivity(a, fresh) {
    if (fresh && !acts.some((x) => x.id === a.id)) acts = [a, ...acts]; // 방금 저장한 기록도 배지 계산에 포함
    const d = dateOf(a);
    const bike = a.sport === "bike";
    const efforts = a.sport === "run" ? EFFORTS.map(([l, dist]) => [l, bestEffort(a, dist)]).filter((x) => x[1]) : [];
    const sp = (a.splits || []).filter((x) => !x.lap), laps = (a.splits || []).filter((x) => x.lap); // 🏁 랩은 따로
    const unit = bike ? 5 : 1;
    const maxSec = Math.max(...sp.map((x) => x.sec), 1), minSec = Math.min(...sp.map((x) => x.sec), maxSec);
    $("detailBody").innerHTML = `
      <div class="wz-top"><button type="button" class="icon" id="dBack" aria-label="뒤로">‹</button>
        <div style="flex:1"><b>${esc(a.title || SP[a.sport].name)}</b>
        <div class="hint">${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()} ${DAY[(d.getDay() + 6) % 7]}요일 ${TS.pad(d.getHours())}:${TS.pad(d.getMinutes())}</div></div>
        <button type="button" class="pill" data-home="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg>홈</button>
        <button type="button" class="danger pill" id="dDel">삭제</button></div>
      ${fresh ? `<div class="note" style="margin:0 0 12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="flex:1">저장했어요! ${newBadgeText()}</span><button type="button" class="primary" id="dAgain" style="margin:0;padding:8px 14px;border-radius:999px">다시 시작</button></div>` : ""}
      ${a.route && a.route.length > 1 ? `<div class="map" id="dMap"></div>` : ""}
      <div class="card"><div class="stats4">
        <div><b class="num">${numU(distText(a))}</b><span>거리</span></div>
        <div><b class="num">${fmtDur(a.duration_s)}</b><span>시간</span></div>
        <div><b class="num">${numU(speedText(a))}</b><span>${bike ? "평균 속도" : a.sport === "swim" ? "100m 평균" : "평균 페이스"}</span></div>
        <div><b class="num">${a.rpe || "-"}</b><span>힘든 정도${a.rpe && TS.RPE_TXT ? ` · ${TS.RPE_TXT[a.rpe]}` : ""}</span></div>
      </div></div>
      ${laps.length && TS.lapsHtml ? `<div class="card lap-list"><h3>랩 기록 (${laps.length})</h3>${TS.lapsHtml(laps, bike)}</div>` : ""}
      ${sp.length ? `<div class="card"><h3>구간 기록 (${unit}km)</h3>${sp.map((x) => `<div class="split"><span>${x.km}</span>
        <b>${bike ? ((unit * 3600) / x.sec).toFixed(1) : fmtPace(x.sec / unit)}</b>
        <i style="width:${Math.max(8, 100 - ((x.sec - minSec) / Math.max(maxSec - minSec, 1)) * 60)}%;${x.sec === minSec ? "" : "opacity:.6"}"></i></div>`).join("")}
        <p class="hint">가장 긴 막대가 가장 빠른 구간이에요.</p></div>` : ""}
      ${efforts.length ? `<div class="card"><h3>이 활동의 최고 구간</h3>${efforts.map(([l, t]) => `<div class="pr-row"><span>${l}</span><b>${fmtDur(t)}</b></div>`).join("")}</div>` : ""}
      ${hrCard(a)}
      <div class="card"><div class="spread"><h3 style="margin:0">사진·동영상</h3>
          <button type="button" class="pill primary" id="dAddMedia">+ 올리기</button></div>
        <input type="file" id="dFile" accept="image/*,video/*" multiple hidden />
        <p class="hint" id="dMediaMsg" style="margin:8px 0">불러오는 중…</p>
        <div class="media" id="dMedia"></div></div>
      ${a.notes ? `<div class="card"><h3>메모</h3><div class="txt" style="white-space:pre-line">${esc(a.notes)}</div></div>` : ""}
      <p class="hint">${a.source === "manual" ? "직접 입력한 기록" : a.source === "demo" ? "테스트 모드 기록" : "GPS 기록"}${a.local ? " · 이 기기에만 저장됨" : ""}</p>`;
    $("detailOv").classList.add("show");
    $("detailOv").scrollTop = 0;
    document.body.style.overflow = "hidden";
    $("dBack").onclick = closeDetail;
    $("dDel").onclick = async () => {
      if (!await TS.ask("이 활동을 삭제할까요? 되돌릴 수 없어요.")) return;
      if (await TS.deleteActivity(a)) closeDetail();
    };
    if ($("dAgain")) $("dAgain").onclick = () => { $("detailOv").classList.remove("show"); TS.openTracker({ sport: a.sport }); }; // 끝나자마자 바로 다시 시작
    if ($("dVis")) $("dVis").onchange = (e) => TS.setVisibility(a, e.target.value);
    $("dAddMedia").onclick = () => $("dFile").click();
    $("dFile").onchange = (e) => uploadMedia(a, [...e.target.files]);
    loadMedia(a);
    if ($("dMap") && window.L) {
      setTimeout(() => {
        map = L.map("dMap", { zoomControl: false, attributionControl: true });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
        const ll = a.route.map((p) => [p[0], p[1]]);
        const line = L.polyline(ll, { color: "#1d6bf3", weight: 5 }).addTo(map);
        L.circleMarker(ll[0], { radius: 6, color: "#22c55e", fillOpacity: 1 }).addTo(map);
        L.circleMarker(ll[ll.length - 1], { radius: 6, color: "#f05252", fillOpacity: 1 }).addTo(map);
        map.fitBounds(line.getBounds(), { padding: [24, 24] });
      }, 50);
    }
  }
  // ---------- ❤️ 심박 (가민 시계·심박 벨트·가져온 파일) ----------
  function hrSeriesOf(a) {
    if (a.hr_series && a.hr_series.length) return a.hr_series;
    return (a.route || []).filter((p) => p[3]).map((p) => [p[2], p[3]]);
  }
  function hrCard(a) {
    const s = hrSeriesOf(a);
    if (!s.length && !a.avg_hr) return "";
    const vals = s.map((x) => x[1]);
    const avg = a.avg_hr || Math.round(vals.reduce((x, y) => x + y, 0) / vals.length);
    const max = a.max_hr || vals.reduce((m, v) => (v > m ? v : m), 0); // 하나씩 비교: 아주 긴 기록도 오류 없이 (최고 심박이 없는 기록이면 0 → 칸을 빼요)
    // 존별 시간
    const zt = {};
    let zoneHtml = "";
    if (s.length > 1 && TS.hrZone && TS.hrZone(avg, a.sport)) {
      for (let i = 1; i < s.length; i++) { const z = TS.hrZone(s[i][1], a.sport); if (z) zt[z.z] = (zt[z.z] || 0) + Math.min(60, s[i][0] - s[i - 1][0]); }
      const tot = Object.values(zt).reduce((x, y) => x + y, 0) || 1;
      const T = a.sport === "bike" ? TS.E.FRIEL_BIKE : TS.E.FRIEL_RUN;
      const col = ["#94a3b8", "#16a34a", "#ca8a04", "#ea580c", "#dc2626", "#b91c1c", "#7f1d1d"];
      zoneHtml = `<div class="lbl" style="font-size:12px;color:var(--muted);font-weight:700;margin-top:12px">존별 시간 (LTHR 기준)</div>` +
        T.map((r, i) => zt[r[0]] ? `<div class="split" style="grid-template-columns:70px 52px 1fr"><span>${r[0]} ${r[1]}</span><b>${fmtDur(zt[r[0]])}</b><i style="width:${Math.max(4, (zt[r[0]] / tot) * 100)}%;background:${col[i]}"></i></div>` : "").join("");
    }
    let chart = "";
    if (s.length > 2) {
      const W = 320, Hh = 90, t1 = s[s.length - 1][0] || 1, lo = vals.reduce((m, v) => (v < m ? v : m), Infinity) - 5, hi = vals.reduce((m, v) => (v > m ? v : m), -Infinity) + 5;
      const pts = s.map(([t, v]) => `${((t / t1) * W).toFixed(1)},${(Hh - ((v - lo) / (hi - lo)) * Hh).toFixed(1)}`).join(" ");
      chart = `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="max-height:110px;margin-top:8px"><polyline points="${pts}" fill="none" stroke="#e11d48" stroke-width="2" stroke-linejoin="round"/></svg>`;
    }
    return `<div class="card"><h3>심박${a.device ? ` <span class="hint">${esc(a.device)}</span>` : ""}</h3>
      <div class="stats4"><div><b class="num">${avg}</b><span>평균 bpm</span></div>${max ? `<div><b class="num">${max}</b><span>최고 bpm</span></div>` : ""}</div>
      ${chart}${zoneHtml}</div>`;
  }

  // ---------- 사진·동영상 (Supabase Storage 'media' 버킷, 활동 id 폴더) ----------
  const BUCKET = "media";
  const MEDIA_HELP = "사진·동영상을 지금은 올릴 수 없어요. 잠시 뒤 다시 시도해 주세요.";
  const isVideo = (name) => /\.(mp4|mov|webm|m4v|3gp)$/i.test(name);
  async function loadMedia(a) {
    const box = $("dMedia"), msg = $("dMediaMsg");
    if (!box) return;
    const folder = String(a.id);
    const { data, error } = await db.storage.from(BUCKET).list(folder, { limit: 100, sortBy: { column: "name", order: "asc" } });
    if (!$("dMedia")) return;
    if (error) { msg.textContent = /not found|bucket/i.test(error.message) ? MEDIA_HELP : "불러오기 실패: " + error.message; return; }
    const files = (data || []).filter((f) => f.name && !f.name.startsWith("."));
    // 🔒 내 운동 사진은 나만 볼 수 있는 서명 주소(6시간)로 보여 줘요 (안 되면 예전 공개 주소)
    const urls = {};
    if (files.length) {
      try {
        const { data: sg } = await db.storage.from(BUCKET).createSignedUrls(files.map((f) => `${folder}/${f.name}`), 6 * 3600);
        (sg || []).forEach((r) => { if (r && r.signedUrl && !r.error) urls[r.path] = r.signedUrl; });
      } catch (e) { /* 아래에서 공개 주소 */ }
      if (!$("dMedia")) return;
    }
    msg.textContent = files.length ? `${files.length}개` : "아직 없어요. 운동 사진이나 영상을 올려 보세요. (파일 1개 최대 20MB)";
    box.innerHTML = files.map((f) => {
      const path = `${folder}/${f.name}`;
      const url = urls[path] || db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      return `<div class="m">${isVideo(f.name)
        ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>`
        : `<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="운동 사진" loading="lazy" /></a>`}
        <button type="button" class="x" data-rm="${esc(path)}" aria-label="삭제">✕</button></div>`;
    }).join("");
    box.querySelectorAll("[data-rm]").forEach((b) => {
      b.onclick = async () => {
        if (!await TS.ask("이 파일을 지울까요? 되돌릴 수 없어요.")) return;
        const { error: e2 } = await db.storage.from(BUCKET).remove([b.dataset.rm]);
        if (e2) alert("지우지 못했어요. 잠시 뒤 다시 시도해 주세요");
        loadMedia(a);
      };
    });
  }
  // 📍 사진을 한 번 다시 그려서 올려요 — 사진 속 '찍은 위치(GPS)' 같은 숨은 정보가 지워져요 (집 위치 보호)
  async function cleanPhoto(f) {
    let bmp;
    try { bmp = await createImageBitmap(f); }
    catch (e1) { bmp = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(f); }); }
    const W = bmp.width || bmp.naturalWidth, H = bmp.height || bmp.naturalHeight, s = Math.min(1, 2400 / Math.max(W, H));
    const c = document.createElement("canvas"); c.width = Math.round(W * s); c.height = Math.round(H * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
    if (!b) throw new Error("photo");
    return b;
  }
  async function uploadMedia(a, files) {
    const msg = $("dMediaMsg");
    // 🎬 동영상은 숨은 정보(찍은 위치)를 앱에서 지울 수 없어서, 올리기 전에 한 번 알려요
    if ([...files].some((x) => /^video\//.test(x.type) || /\.(mp4|mov|m4v|webm|3gp)$/i.test(x.name || ""))
      && !(await TS.ask("동영상 파일에는 찍은 위치 정보가 남아 있을 수 있어요.\n집 근처에서 찍은 영상이라면 올리지 않는 걸 권해요. 올릴까요?", "올리기", "취소"))) { $("dFile").value = ""; return; }
    for (let i = 0; i < files.length; i++) {
      let f = files[i];
      const vid = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name || "");
      if (!vid) {
        try { const b = await cleanPhoto(f); f = new File([b], (f.name || "photo").replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" }); }
        catch (e) { alert(`${f.name}: 이 사진은 올릴 수 없어요. 'jpg·png' 사진이나 '카메라로 찍기'로 올려 주세요.`); continue; } // 위치 정보를 지울 수 없는 사진은 올리지 않아요
      }
      if (f.size > 20 * 1024 * 1024) { alert(`${f.name}: 20MB보다 커서 올릴 수 없어요. (저장 공간을 아끼려고 20MB까지만 받아요)`); continue; }
      msg.textContent = `올리는 중… (${i + 1}/${files.length}) ${f.name}`;
      const ext = (f.name.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
      const path = `${a.id}/${Date.now()}-${i}${ext}`;
      const { error } = await db.storage.from(BUCKET).upload(path, f, { contentType: f.type || undefined, upsert: false });
      if (error && /mime|type|not allowed|size|large/i.test(error.message || "")) { alert(`${f.name}: 사진(jpg·png·heic 등)이나 동영상(mp4·mov) 파일만, 20MB까지 올릴 수 있어요.`); continue; }
      if (error) { msg.textContent = /not found|bucket/i.test(error.message) ? MEDIA_HELP : "올리지 못했어요. 잠시 뒤 다시 시도해 주세요."; return; }
    }
    $("dFile").value = "";
    loadMedia(a);
  }

  function closeDetail() {
    if (map) { map.remove(); map = null; }
    $("detailOv").classList.remove("show");
    document.body.style.overflow = "";
  }
  TS.openActivity = openActivity;
  function newBadgeText() {
    const s = stats();
    const got = BADGES.filter((b) => { const [c, g] = b.p(s); return c >= g; });
    return got.length ? `지금까지 배지 ${got.length}개를 모았어요.` : "";
  }

  // ---------- 나 ----------
  const hasSavedLogin = () => { try { return Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k) && localStorage.getItem(k)); } catch (e) { return false; } };

  // ⭐ 앱 평가 — 스토어 리뷰 페이지로 보내요 (웹 방식, 맥/새 빌드 불필요)
  function openStoreReview() {
    const plat = (window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform()) || "web";
    const IOS = "https://apps.apple.com/app/id6835430527?action=write-review"; // 앱스토어 리뷰 쓰기
    const AND = "https://play.google.com/store/apps/details?id=com.zonetraining.app"; // 플레이스토어
    const url = plat === "android" ? AND : IOS;
    try { const B = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Browser; if (B && TS.winOk()) TS.openWin(url).then((ok) => { if (!ok) window.open(url, "_blank"); }); else window.open(url, "_blank", "noopener"); } catch (e) { try { window.open(url, "_blank"); } catch (e2) { /* 무시 */ } }
    try { localStorage.setItem("zone.rate", JSON.stringify({ last: new Date().toISOString(), done: true })); } catch (e) { /* 무시 */ }
  }
  TS.rateApp = openStoreReview;
  // 운동을 끝낸 뒤 가끔(최대 반년에 1번, 이미 평가했으면 다시 안 물음) 살짝 부탁해요
  TS.maybeAskReview = async function () {
    let s = {}; try { s = JSON.parse(localStorage.getItem("zone.rate") || "{}"); } catch (e) { /* 무시 */ }
    if (s.done) return; // 이미 평가함 → 다시 안 물어요
    if (s.last && Date.now() - new Date(s.last).getTime() < 180 * 864e5) return; // 반년 안에 이미 물어봄
    try { localStorage.setItem("zone.rate", JSON.stringify({ last: new Date().toISOString(), done: false })); } catch (e) { /* 무시 */ }
    if (TS.ask && await TS.ask("ZONE이 훈련에 도움이 됐다면, 별점 한 번 남겨 주실래요? 큰 힘이 돼요.", "평가하기", "다음에")) openStoreReview();
  };

  async function renderMe() {
    // 자동 로그인 확인이 끝나기 전에는 '로그인하세요' 대신 잠깐 기다리는 화면 (확인이 끝나면 ts:auth 로 다시 그려요)
    if (!(TS.auth && TS.auth.user) && !(TS.auth && TS.auth.ready) && hasSavedLogin()) {
      $("meBody").innerHTML = TS.loadingHtml(); TS.startTip($("meBody"));
      return;
    }
    if (!(TS.auth && TS.auth.user)) { // 로그아웃 상태: 기록·레벨·최고 기록 없이 로그인 안내만
      $("meBody").innerHTML = `<div class="pg-hd"><h1>나</h1></div><section class="hm-c hm-empty"><span class="hm-i">${ICO.user}</span><h3>로그인하면 내 기록이 보여요</h3>
        <p>레벨 · 최고 기록 · 배지 · 설정</p><button type="button" class="primary" id="meLogin">로그인 · 회원가입</button></section>`;
      $("meLogin").onclick = () => TS.auth && TS.auth.open("login");
      return;
    }
    if (!$("meBody").firstElementChild) { $("meBody").innerHTML = TS.loadingHtml(); TS.startTip($("meBody")); } // 처음엔 빈 화면 대신 달리는 그림
    if (TS.invite) await TS.invite.load(); // 🎁 친구 초대 · 💎 멤버십 (서버 설정 전이면 카드 없이)
    const p = TS.getProfile ? TS.getProfile() : null;
    const s = stats(), lv = levelOf(s.total), st = streaks(), now = new Date();
    const mActs = inRange(acts, new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1));
    const mMin = Math.round(sum(mActs, (a) => a.duration_s || 0) / 60), num = (v) => Math.round(v).toLocaleString("en-US");

    // 최근 8주 운동 시간 (맨 오른쪽 = 이번 주)
    const mon = mondayOf(now), weeks = Array.from({ length: 8 }, (_, i) => { const w = addDays(mon, (i - 7) * 7); return { w, m: Math.round(sum(inRange(acts, w, addDays(w, 7)), (a) => a.duration_s || 0) / 60) }; });
    const top = Math.max(1, ...weeks.map((x) => x.m)), hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);
    const chart = `<div class="me-ch" role="img" aria-label="최근 8주 운동 시간. 이번 주 ${hm(weeks[7].m)}">${weeks.map((x, i) => `<div class="${i === 7 ? "now" : ""}"><em>${x.m ? (x.m >= 60 ? `${(x.m / 60).toFixed(1).replace(".0", "")}h` : `${x.m}분`) : ""}</em><i style="height:${x.m ? Math.max(6, Math.round((x.m / top) * 100)) : 0}%"></i><span>${i === 7 ? "이번 주" : i % 2 ? `${x.w.getMonth() + 1}/${x.w.getDate()}` : ""}</span></div>`).join("")}</div>`;

    const myPR = p ? Object.entries(p.records || {}).filter(([, r]) => r && r.pr) : [];
    const badge4 = BADGES.map((b) => { const [c, g] = b.p(s); return { b, c, g, ok: c >= g, r: g ? c / g : 0 }; }).sort((a, b) => (b.ok - a.ok) || (b.r - a.r)), earned = badge4.filter((x) => x.ok).length;
    const shown = badge4.filter((x) => x.ok).slice(-2).concat(badge4.filter((x) => !x.ok)).slice(0, 4); // 받은 것 2개 + 곧 받을 것
    const run = p && /수영|자전거|철인/.test(p.sport || "") ? "" : "달리기 "; // 육상만 하면 '달리기'는 빼고 거리만
    const recTiles = appPRs().map((x) => ({ d: x.label, t: fmtDur(x.sec), s: "앱 기록" })).concat(myPR.map(([k, r]) => ({ d: prLabel(k), t: r.pr, s: r.year ? `목표 ${r.year}` : "내 기록" }))).map((r) => (run ? { ...r, d: r.d.replace(run, "") } : r));
    const item = (attr, ico, label, sub, cls) => `<button type="button" ${attr}${cls ? ` class="${cls}"` : ""}>${ico}<span>${label}</span>${sub ? `<em>${sub}</em>` : ""}<i>${ICO.chev}</i></button>`;
    const ms = TS.invite ? TS.invite.info() : {}; // 멤버십 남은 날 · 쓸 수 있는 쿠폰 · 운영자가 확인할 것
    const nickT = TS.auth && TS.auth.member ? TS.auth.member.nickname : (p && p.nickname) || "나";
    $("meBody").innerHTML = `
      <div class="pg-hd"><h1>나</h1><button type="button" class="pg-ic" id="meGear" aria-label="앱 설정">${ICO.gear}</button></div>
      <section class="hm-c me-p">
        <div class="me-id">
          <button type="button" class="me-av" id="meAvatar" aria-label="프로필 사진 바꾸기">${avatarSrc() ? `<img src="${esc(avatarSrc())}" alt="" />` : `<b>${esc(nickT.slice(0, 1))}</b>`}<span>${ICO.camera}</span></button>
          <div class="me-nm"><h2><span>${esc(nickT)}</span>${TS.isOwner && TS.isOwner(TS.auth.user.id) ? '<i class="obadge" title="ZONE 운영자">ZONE</i>' : ""}</h2><p>${p && p.sport ? esc(p.sport) : "종목을 골라 주세요"}</p></div>
          <button type="button" class="me-e" id="meEdit" aria-label="프로필 편집"><span>프로필 </span>편집</button>
        </div>
        <input type="file" id="meAvCam" accept="image/*" capture="user" hidden /><input type="file" id="meAvAlb" accept="image/*" hidden />
        <div class="me-pick" id="meAvPick" hidden><button type="button" data-avp="meAvCam">카메라</button><button type="button" data-avp="meAvAlb">앨범</button>${avatarSrc() ? '<button type="button" id="meAvatarDel">사진 삭제</button>' : ""}</div>
        <button type="button" class="me-lv" id="meLvTable" aria-label="레벨 기준표 보기"><span><b>레벨 ${lv.n}</b> ${esc(lv.name)}</span><em>${lv.next ? `${esc(lv.next[1])}까지 ${num(Math.ceil(lv.next[0] - s.total))}km` : "최고 레벨"}</em><i><u style="width:${Math.max(2, Math.min(100, lv.pct)).toFixed(0)}%"></u></i></button>
        <div class="me-so">
          <button type="button" id="meSocPosts"><b id="meSocP">–</b>게시물</button>
          <button type="button" id="meSocFollowers"><b id="meSocFer">–</b>팔로워</button>
          <button type="button" id="meSocFollowing"><b id="meSocFing">–</b>팔로잉</button>
        </div>
      </section>
      <div class="me-q">
        <button type="button" id="meSurvey"><i>${ICO.clipboard}</i>문진표</button>
        <button type="button" id="meGoal"><i>${ICO.target}</i>목표 대회</button>
        ${TS.coach ? `<button type="button" id="meCoach"><i>${ICO.coach}</i>코치</button>` : ""}
        <button type="button" id="meJournal"><i>${ICO.journal}</i>훈련 일지</button>
      </div>
      <section class="hm-c"><div class="hm-t"><h3>활동</h3><button type="button" id="meActAll">전체${ICO.chev}</button></div>
        ${acts.length ? `${numRow([[num(sum(mActs, km)), "km", `${now.getMonth() + 1}월 거리`], [mActs.length, "회", `${now.getMonth() + 1}월 운동`], [mMin >= 60 ? (mMin / 60).toFixed(1).replace(".0", "") : mMin, mMin >= 60 ? "시간" : "분", `${now.getMonth() + 1}월 시간`]])}${chart}
        <p class="me-all">지금까지 <b>${num(s.total)}km</b> · <b>${s.count}회</b>${st.cur > 1 ? ` · <b>${st.cur}일</b> 연속` : ""}</p>`
        : `<div class="me-no"><p>운동을 기록하면 거리와 시간이 여기에 쌓여요</p><button type="button" class="primary" id="meFirst">첫 기록 시작하기</button></div>`}
      </section>
      <section class="hm-c me-rc">
        <details class="me-fold"><summary>${ICO.medal}<span>개인 기록</span><em>${recTiles.length ? `${esc(recTiles[0].d)} ${esc(recTiles[0].t)}` : ""}</em><i>${ICO.chev}</i></summary>
          ${recTiles.length ? `<div class="me-rl">${recTiles.map((r) => `<div><span>${esc(r.d)}</span><b>${esc(r.t)}</b><small>${esc(r.s)}</small></div>`).join("")}</div>` : '<p class="me-nr">아직 기록이 없어요. 문진표에 최고 기록을 적거나 달리기를 기록해 보세요.</p>'}</details>
        <div class="me-menu">${item('data-predict="1"', ICO.predict, "대회 기록 예측")}</div>
      </section>
      <section class="hm-c"><div class="hm-t"><h3>배지 <small>${earned}/${BADGES.length}</small></h3><button type="button" id="meBadgeAll">전체${ICO.chev}</button></div><div class="md-g">${shown.map((x) => medal(x.b, x.c, x.g)).join("")}</div></section>
      ${TS.invite ? `<h3 class="me-h">ZONE 멤버십</h3>
      <div class="hm-c me-menu">
        ${item('id="mePremium"', ICO.crown, ms.member ? "내 멤버십" : "멤버십 시작하기", ms.member ? `${ms.days}일 남음` : "", "pro")}
        ${item('id="meGift"', ICO.gift, "멤버십 선물하기", "", "pro")}
        ${item('id="meRedeem"', ICO.ticket, "선물권 등록하기", "", "pro")}
        ${item('id="meInvite"', ICO.people, "친구 초대", ms.coupons ? `쿠폰 ${ms.coupons}장` : "", "pro")}
        ${ms.admin ? item('id="meMsAdm"', ICO.shield, "멤버십 관리", ms.todo ? `확인할 것 ${ms.todo}건` : "운영자", "pro") : ""}
      </div>` : ""}
      <h3 class="me-h">배우기</h3>
      <div class="hm-c me-menu">
        ${item('data-zguide="0"', ICO.heart, "심박 존 가이드")}
        ${item('data-drills="swim"', ICO.drill, "드릴 가이드", "수영·자전거·달리기")}
        ${item('data-drills="str"', ICO.strength, "보강 가이드", "맨몸·서킷·폼롤러")}
        ${item('data-terms="1"', ICO.list, "용어 정리", "훈련에 나오는 말 풀이")}
        ${item('id="meExplain"', ICO.abc, "설명 수준", "쉬운 말·전문 용어")}
      </div>
      <h3 class="me-h">앱 · 계정</h3>
      <div class="hm-c me-menu">
        ${item('id="meDevice"', ICO.watch, "기기 · 센서 연결")}
        ${item('id="meNoti"', ICO.bell, "알림 설정")}
        ${item('id="meAppset"', ICO.gear, "앱 설정", "내 정보·의견·로그아웃")}
        ${window.ZONE_ERR && TS.isOwner && TS.isOwner() ? item('id="meErr"', ICO.warn, "앱 오류", window.ZONE_ERR.label()) : ""}
      </div>
      <p class="me-ft"><a href="terms.html" target="_blank" rel="noopener">이용약관</a> · <a href="privacy.html" target="_blank" rel="noopener"><b>개인정보처리방침</b></a><br>ZONE의 훈련 안내는 일반적인 운동 정보예요. 몸에 이상이 있으면 운동을 멈추고 의사와 상의하세요.</p>`;
    if ($("meFirst")) $("meFirst").onclick = () => TS.openTracker();
    bindAvatar();
    if ($("meGear")) $("meGear").onclick = () => openAppset();
    if ($("meEdit")) $("meEdit").onclick = () => TS.openWizard(1);
    if ($("meSurvey")) $("meSurvey").onclick = () => TS.openWizard(1);
    if ($("meGoal")) $("meGoal").onclick = () => TS.openGoal(() => TS.openPlan(true));
    if ($("meBadgeAll")) $("meBadgeAll").onclick = () => openBadges();
    if ($("meActAll")) $("meActAll").onclick = () => TS.showTab("activity");
    if ($("meCoach")) $("meCoach").onclick = () => TS.coach && TS.coach.openChat();
    if ($("meJournal")) $("meJournal").onclick = () => TS.journal && TS.journal.openList();
    if ($("meExplain")) $("meExplain").onclick = () => openExplainSheet();
    if ($("meDevice")) $("meDevice").onclick = () => openDevices();
    if ($("meNoti")) $("meNoti").onclick = () => openNotiSheet();
    if ($("mePremium")) $("mePremium").onclick = () => TS.openApply();
    if ($("meGift")) $("meGift").onclick = () => TS.invite.openGiftShop();
    if ($("meRedeem")) $("meRedeem").onclick = () => TS.invite.openRedeem();
    if ($("meInvite")) $("meInvite").onclick = () => { TS.invite.tab("inv"); openInvite("invite"); };
    if ($("meMsAdm")) $("meMsAdm").onclick = () => openInvite("admin");
    if ($("meAppset")) $("meAppset").onclick = () => openAppset();
    if ($("meErr")) $("meErr").onclick = () => window.ZONE_ERR.open();
    ["meSocPosts", "meSocFollowers", "meSocFollowing"].forEach((id) => { if ($(id)) $(id).onclick = () => TS.community && TS.community.openMyProfile && TS.community.openMyProfile(); });
    (async () => { // 게시물·팔로워·팔로잉 숫자 채우기 (follows 스키마 없거나 오프라인이면 그대로 –)
      try {
        if (!(TS.community && TS.community.myCounts)) return;
        const c = await TS.community.myCounts();
        if ($("meSocP") && c.posts != null) $("meSocP").textContent = c.posts;
        if (c.ok) { if ($("meSocFer")) $("meSocFer").textContent = c.followers; if ($("meSocFing")) $("meSocFing").textContent = c.following; }
      } catch (e) { /* 무시 */ }
    })();
  }
  // ---------- 👤 '나' 탭 설정 바텀시트들 (ZONE 리디자인 시안: ⚙️ gear·메뉴에서 열려요) ----------
  // 아래에서 올라오는 창 하나로 통일: 제목 줄(고정) + 카드 목록(.sh-g > .sh-r). 모양은 index.html "🪟 나 탭 창" 묶음
  function meSheet(id, title, inner, foot) { // foot = 스크롤해도 맨 아래에 남아 있는 큰 버튼
    let d = $(id);
    if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "sheet-dlg me-sh"; document.body.appendChild(d); d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); if (id !== "appsetDlg") d.addEventListener("close", () => redrawSet()); }
    const old = d.open && d.querySelector(".sh-b"), y = old ? old.scrollTop : 0; // 버튼을 눌러 다시 그려도 보던 자리 그대로
    d.innerHTML = `<div class="sh"><header class="sh-h"><b>${title}</b><button type="button" class="link" data-x="1" aria-label="닫기">✕</button></header><div class="sh-b">${inner}</div>${foot ? `<footer class="sh-f">${foot}</footer>` : ""}</div>`;
    d.querySelector("[data-x]").onclick = () => d.close();
    if (!d.open) d.showModal();
    d.querySelector(".sh-b").scrollTop = y;
    return d;
  }
  // 한 줄: 아이콘 · 이름(작은 설명) · 오른쪽 버튼 — 멤버십 창(invite.js)도 같이 써요
  const shRow = (ico, label, sub, right, cls) => `<div class="sh-r${cls ? " " + cls : ""}">${ico || ""}<span class="sh-l">${label}${sub ? `<small>${sub}</small>` : ""}</span>${right || ""}</div>`;
  const shSw = (id, on, label) => `<button type="button" class="sw${on ? " on" : ""}" id="${id}" role="switch" aria-checked="${on ? "true" : "false"}" aria-label="${label}"><i></i><b>${on ? "ON" : "OFF"}</b></button>`;
  const setSw = (b, on) => { if (!b) return; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); const t = b.querySelector("b"); if (t) t.textContent = on ? "ON" : "OFF"; };
  // 누르면 넘어가는 한 줄: 아이콘 · 이름 · 지금 값 · ›
  const shGo = (id, ico, label, val, cls) => `<button type="button" class="sh-r${cls ? " " + cls : ""}" id="${id}">${ico || ""}<span class="sh-l">${label}</span>${val ? `<span class="sh-v">${val}</span>` : ""}<span class="sh-go">${ICO.chev}</span></button>`;
  TS.shRow = shRow; TS.meSheet = meSheet;
  // ⚙️ 앱 설정: 내 정보 → 앱 → 커뮤니티 → 의견 → 응원 → 정보 → 계정 (오른쪽에 지금 값이 보이고, 누르면 그것만 고쳐요)
  const ymd = (s) => { const d = new Date(s); return s && !isNaN(d) ? `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}` : ""; };
  let blockN = null; // 차단한 사람 수 (한 번 세면 기억)
  function openAppset(y) {
    const p = TS.getProfile ? TS.getProfile() : null, A = TS.auth || {}, my = TS.myInfo && TS.myInfo(), own = A.user && TS.isOwner && TS.isOwner();
    const nick = (A.member && A.member.nickname) || "", nLocal = TS.lsLocalCount();
    const pill = (id, t, cls) => `<button type="button" class="${cls || "pill"}" id="${id}">${t}</button>`;
    const envRow = (disc, label, opts) => (p && TS.discsOf && TS.discsOf(p.sport).includes(disc)) ? shRow(TS.spIco(disc === "bike" ? "사이클" : "러닝").replace("<svg", '<svg class="ico"'), label, "", `<span class="mini-seg">${opts.map(([k, l]) => `<button type="button" class="${((p.env || {})[disc] || "outdoor") === k ? " on" : ""}" data-envset="${disc}:${k}">${l}</button>`).join("")}</span>`) : "";
    const link = (href, ico, t) => `<a class="sh-r" href="${href}" target="_blank" rel="noopener">${ico}<span class="sh-l">${t}</span><span class="sh-go">${ICO.chev}</span></a>`;
    const acct = !A.user
      ? shRow(ICO.user, "로그인하면 기록이 계정에 저장돼요", "", pill("acLogin", "로그인", "primary pill"))
      : `<div class="sh-r sh-id"><span class="sh-av">${avatarSrc() ? `<img src="${esc(avatarSrc())}" alt="">` : esc(nick.slice(0, 1) || "Z")}</span><span class="sh-l"><b>${esc(nick)}</b><small>${esc(A.user.email || "")}</small></span>${pill("acNick", "닉네임 변경")}</div>
         <form class="sh-nf" id="acNickForm" hidden><input id="acNickIn" maxlength="20" placeholder="새 닉네임 (20자 이내)" value="${esc(nick)}" /><button type="submit" class="primary pill">저장</button><button type="button" class="pill" id="acNickX">취소</button></form>`;
    const body = my ? `<div class="sh-bd">${[["sex", "성별"], ["age", "나이"], ["height", "키"], ["weight", "몸무게"]].map(([k, l]) => `<button type="button" data-my="${k}"><small>${l}</small><b>${my[k] || "–"}</b></button>`).join("")}</div>
        ${shGo("setLv", ICO.level, "운동 수준 · 기록", my.level)}
        ${shGo("setDays", ICO.plan, "운동하는 날", my.days)}
        ${shGo("setHr", ICO.heart, "심박수", my.hr)}
        ${shGo("setPhil", ICO.target, "훈련 방식", my.phil)}
        ${envRow("bike", "자전거", [["indoor", "실내"], ["outdoor", "야외"]])}${envRow("run", "달리기", [["indoor", "트레드밀"], ["outdoor", "야외"]])}
        ${shGo("resetQ", ICO.again, "문진표 처음부터 다시 쓰기")}` : "";
    const z0 = window.ZONE_ZOOM && window.ZONE_ZOOM.get(), hOn = TS.hapticsOn ? TS.hapticsOn() : true, R = TS.remind, noti = !(A.member && A.member.notify_on === false) || !!(R && R.can() && R.get().on);
    const d = meSheet("appsetDlg", "앱 설정", `
      <div class="sh-g">${acct}${body}</div>
      <h4 class="sh-t">앱</h4>
      <div class="sh-g">
        ${shGo("setNoti", ICO.bell, "알림", noti ? "켜짐" : "꺼짐")}
        ${shGo("setDev", ICO.watch, "기기 · 센서 연결")}
        ${shGo("setExp", ICO.abc, "설명 수준", TS.explain && TS.explain.mode() === "pro" ? "고급용" : "초보용")}
        ${shRow(ICO.vibe, "진동", "", shSw("meHaptic", hOn, "진동"))}
        ${shRow(ICO.zoom, "두 손가락 확대", "", shSw("meZoom", !!z0, "두 손가락 확대"))}
      </div>
      <h4 class="sh-t">커뮤니티</h4>
      <div class="sh-g">
        ${shRow(ICO.eye, "새 기록 공개 범위", "", `<span class="sh-sel"><select id="acVis" aria-label="새 기록 공개 범위">${[["public", "전체 공개"], ["private", "나만"]].map(([v, l]) => `<option value="${v}"${TS.privacy().visibility === v ? " selected" : ""}>${l}</option>`).join("")}</select>${ICO.chev}</span>`)}
        ${A.user ? shGo("meBlocks", ICO.block, "차단한 사람", blockN == null ? "" : blockN ? `${blockN}명` : "없음") : ""}
      </div>
      <section class="sh-c sh-ask"><i>${ICO.chat}</i><p>불편한 점, 바라는 기능을 알려 주세요.<br>하나하나 읽고 고칠게요.</p><button type="button" class="primary" id="setFb">의견 보내기</button></section>
      <h4 class="sh-t">응원하기</h4>
      <div class="sh-g">
        ${shGo("meRate", ICO.star, "별점 남기기", (window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform()) === "android" ? "플레이스토어" : "앱스토어")}
        ${shGo("acShareApp", ICO.share, "친구에게 알려 주기", "카톡 · 문자")}
      </div>
      <h4 class="sh-t">정보</h4>
      <div class="sh-g">
        ${shGo("setNews", ICO.flag, "공지사항")}
        ${link("terms.html", ICO.list, "이용약관")}
        ${link("privacy.html", ICO.shield, "<b>개인정보처리방침</b>")}
        ${A.user ? shRow(ICO.pin, "위치 정보 이용 동의", "운동을 기록할 때만 써요", shSw("setLoc", locOn(), "위치 정보 이용 동의")) : ""}
      </div>
      ${own ? `<h4 class="sh-t">운영자</h4>
      <div class="sh-g">
        ${shRow(ICO.people, "가입한 회원", `<span id="adminSub"></span>`, `<b class="sh-v" id="adminCount">세는 중…</b>`)}
        ${shGo("adRep", ICO.warn, "신고된 글", `<b id="adminRep"></b>`)}
        ${shGo("adBan", ICO.block, "이용 정지한 회원", `${TS.bannedCount ? TS.bannedCount() : 0}명`)}
      </div>` : ""}
      ${A.user ? `<h4 class="sh-t">계정</h4>
      <div class="sh-g">
        ${TS.store.cloud && TS.isProfileCloud() ? shRow(ICO.cloud, "데이터 저장", "", `<span class="sh-v ok">${ICO.check}계정에 저장 중</span>`) : shRow(ICO.cloud, "데이터 저장", "지금은 이 기기에만 저장돼요")}
        ${nLocal ? shRow(ICO.phone, `이 기기에만 있는 기록 ${nLocal}개`, "", pill("acUp", "올리기")) : ""}
        ${shGo("acOut", ICO.logout, "로그아웃")}
        ${shRow(ICO.trash, "회원 탈퇴", "모든 기록이 지워져요", pill("acDel", "탈퇴"), "del")}
      </div>` : ""}
      <p class="me-ft" id="setVer"></p>`);
    if (typeof y === "number") d.querySelector(".sh-b").scrollTop = y;
    paintVer(); bindAccount();
    const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
    // ✏️ 내 정보: 그 질문만 열고, 끝나면 보던 자리로 돌아와요
    const edit = (k) => { const at = d.querySelector(".sh-b").scrollTop; d.close(); TS.editInfo(k, () => openAppset(at)); };
    d.querySelectorAll("[data-my]").forEach((b) => { b.onclick = () => edit(b.dataset.my); });
    on("setLv", () => edit("level")); on("setDays", () => edit("days")); on("setHr", () => edit("hr")); on("setPhil", () => edit("phil"));
    d.querySelectorAll("[data-envset]").forEach((b) => { b.onclick = async () => { const [disc, v] = b.dataset.envset.split(":"); await TS.setBikeEnv(v, disc === "bike" ? undefined : disc); redrawSet(); }; });
    on("setNoti", openNotiSheet); on("setDev", openDevices); on("setExp", openExplainSheet); on("setFb", () => openFeedback()); on("meRate", () => TS.rateApp());
    on("setNews", () => { d.close(); TS.community.toNotice(); });
    on("adRep", () => TS.openReports && TS.openReports()); on("adBan", () => TS.openBans && TS.openBans());
    on("meHaptic", () => {
      const now = !(TS.hapticsOn ? TS.hapticsOn() : true);
      TS.setHaptics && TS.setHaptics(now);
      setSw($("meHaptic"), now);
      if (now) TS.btnHaptic && TS.btnHaptic(); // 켜면 바로 한 번 느껴 보게
    });
    on("meZoom", async () => {
      const z = window.ZONE_ZOOM; if (!z) return;
      const next = !z.get(); z.set(next);
      if (await TS.ask(next ? "두 손가락 확대·축소를 켰어요. 바로 쓰려면 화면을 새로 불러와야 해요. 지금 새로고침할까요?" : "두 손가락 확대·축소를 껐어요. 바로 적용하려면 화면을 새로 불러와야 해요. 지금 새로고침할까요?", "새로고침", "나중에")) location.reload();
      else redrawSet();
    });
    on("setLoc", async () => { // 끄면 다음 기록을 시작할 때 다시 여쭤봐요 (tracker.js)
      const next = !locOn();
      if (!next && !await TS.ask("위치 정보 이용 동의를 끌까요? 다음에 운동을 기록할 때 다시 여쭤볼게요.", "끄기", "취소")) return;
      if (!(A.setConsent && await A.setConsent("location", next))) { alert("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      if (!next) try { localStorage.removeItem("zone.locOk"); } catch (e) { /* 무시 */ }
      setSw($("setLoc"), next);
    });
    on("meBlocks", openBlocks);
    if (A.user && blockN == null && TS.blocks) TS.blocks.list().then((l) => { blockN = l.length; const v = $("meBlocks"); if (v && !v.querySelector(".sh-v")) v.querySelector(".sh-l").insertAdjacentHTML("afterend", `<span class="sh-v">${blockN ? `${blockN}명` : "없음"}</span>`); }).catch(() => {});
  }
  const locOn = () => { let ok = false; try { ok = !!localStorage.getItem("zone.locOk"); } catch (e) { /* 무시 */ } const c = TS.auth && TS.auth.consent && TS.auth.consent(); return ok || !!(c && c.location); };
  // 맨 아래 버전: 설치한 앱은 앱 버전까지 (문의할 때 필요해요)
  let appVer = "";
  async function paintVer() {
    const web = ((([...document.scripts].map((x) => x.src).find((x) => /hub\.js\?v=/.test(x)) || "").split("v=")[1]) || "").slice(2);
    const put = () => { if ($("setVer")) $("setVer").textContent = `버전 ${appVer ? `${appVer}${web ? ` (${web})` : ""}` : web || "미리보기"}`; };
    put();
    if (!appVer) try { const C = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App; if (C && C.getInfo) { const i = await C.getInfo(); if (i && i.version) { appVer = i.version; put(); } } } catch (e) { /* 웹에서는 없음 */ }
  }
  // 🚫 차단한 사람: 목록에서 바로 풀기
  async function openBlocks() {
    if (!TS.blocks) return;
    const draw = (list) => {
      blockN = list.length;
      const d = meSheet("meBlkDlg", "차단한 사람", list.length ? `<div class="sh-g">${list.map((b) => shRow(ICO.user, esc(b.nickname), "", `<button type="button" class="pill" data-unblk="${esc(b.id)}">차단 풀기</button>`)).join("")}</div>` : '<p class="sh-n sh-mt">차단한 사람이 없어요.</p>');
      d.querySelectorAll("[data-unblk]").forEach((x) => { x.onclick = async () => { x.disabled = true; await TS.blocks.unblock(x.dataset.unblk); draw(list.filter((b) => b.id !== x.dataset.unblk)); }; });
    };
    draw(await TS.blocks.list());
  }
  function openFeedback() {
    meSheet("meFbDlg", "의견 보내기", '<div id="fbBox"></div>');
    if (TS.feedback) TS.feedback.mount($("fbBox"));
  }
  function openDevices() {
    const H = TS.HR, hasHealth = TS.health && TS.health.available(); // 애플 건강 부품이 들어 있는 앱에서만 그 칸과 말을 보여요 (지금 아이폰 앱에는 아직 없음 → 안 되는 걸 된다고 적지 않기)
    meSheet("meDevDlg", "기기 · 센서 연결", `
      <section class="sh-c"><h4>${ICO.like}심박 데이터</h4>
        <p>심박은 ${hasHealth ? "애플 건강 또는 " : ""}시계 기록 파일에서 함께 가져와 내 기록·통계에 반영해요.</p>
        <div id="devBle"></div>
      </section>
      ${hasHealth ? `<section class="sh-c"><h4>${ICO.heart}애플 건강</h4><p>아이폰 건강앱의 운동·심박·거리를 가져와 내 기록·통계에 반영해요 (읽기 전용).</p><button type="button" class="primary" id="devHealth">애플 건강에서 가져오기</button></section>` : ""}`);
    const paintBle = () => {
      const box = $("devBle"); if (!box) return;
      if (!H || !H.supported) { // 블루투스 직접 연결은 지원 안 함 — 죽은 버튼 대신 안내 (아이폰은 Web Bluetooth 불가)
        box.innerHTML = `<p>이 앱에서는 블루투스 심박 센서를 직접 연결하지 않아요.</p>${hasHealth ? "<p>· <b>애플워치·아이폰</b>: 심박은 아래 <b>애플 건강</b>에서 가져오세요.</p>" : ""}<p>· <b>가민·코로스·순토</b> 시계 기록은 <b>‘홈 → 시계 기록’</b>로 심박까지 함께 넣을 수 있어요.</p>`;
        return;
      }
      const on = H.status === "on", cur = H.current && H.current();
      box.innerHTML = on
        ? shRow(ICO.check, `연결됨 — ${esc(H.name || "심박 센서")}`, cur ? `${cur}bpm` : "", `<button type="button" class="pill" id="devBleOff">연결 끊기</button>`)
        : `<button type="button" class="primary" id="devBleOn">심박 센서 연결하기</button>`;
      if ($("devBleOn")) $("devBleOn").onclick = () => TS.HR.connect().catch(() => {});
      if ($("devBleOff")) $("devBleOff").onclick = () => TS.HR.disconnect();
    };
    paintBle();
    if (H && H.on) H.on(paintBle);
    if ($("devHealth")) $("devHealth").onclick = async () => {
      const btn = $("devHealth"); btn.disabled = true; btn.textContent = "가져오는 중…";
      try {
        if (TS.health.requestAuth) await TS.health.requestAuth();
        const r = await TS.health.importRecent();
        btn.disabled = false; btn.textContent = "애플 건강에서 가져오기";
        if (r && r.error) { alert(r.error); return; }
        alert(r && r.ok ? `애플 건강에서 ${r.ok}개를 가져왔어요${r.skipped ? ` (이미 있는 ${r.skipped}개는 건너뛰었어요)` : ""}.` : "새로 가져올 기록이 없어요.");
        if (r && r.ok) renderMe();
      } catch (e) { btn.disabled = false; btn.textContent = "애플 건강에서 가져오기"; alert("가져오지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
    };
  }
  function openNotiSheet() {
    const A = TS.auth || {}, on = !(A.member && A.member.notify_on === false), con = (A.consent && A.consent()) || {};
    // 이벤트 소식 = 동의 화면의 '마케팅·이벤트 정보 수신'. 언제든 끌 수 있어야 하고(정보통신망법), 바꾼 날짜를 보여 줘요
    const mk = (c) => { const at = ymd(c.marketingAt || c.at); return `메일로 보내 드려요${at ? `<br>${at}에 ${c.marketing ? "동의했어요" : c.marketingAt ? "껐어요" : "동의하지 않았어요"}` : ""}`; };
    // ⏰ 오늘 훈련 알림(remind.js): 알림 부품이 든 앱에서만 보여요
    const R = TS.remind && TS.remind.can() ? TS.remind : null, rm = R && R.get();
    meSheet("meNotiDlg", "알림 설정", `
      ${R ? `<div class="sh-g">
        ${shRow(ICO.plan, "오늘 훈련 알림", '<span id="ntRmS">훈련이 있는 날에만 울려요</span>', shSw("ntRm", rm.on, "오늘 훈련 알림"))}
        <label class="sh-r sh-tm" id="ntRmT"${rm.on ? "" : " hidden"}>${ICO.clock}<span class="sh-l">알림 시간</span><span class="sh-v" id="ntRmV">${R.label()}</span><span class="sh-go">${ICO.chev}</span><input type="time" id="ntRmI" value="${rm.t}" aria-label="알림 시간"></label>
      </div>` : ""}
      <div class="sh-g">
        ${shRow(ICO.like, "좋아요 · 댓글", "커뮤니티 종 모양에 모여요", shSw("ntToggle", on, "좋아요 · 댓글 알림"))}
        ${shRow(ICO.gift, "이벤트 · 혜택 소식", `<span id="ntMkS">${mk(con)}</span>`, shSw("ntMk", !!con.marketing, "이벤트 · 혜택 소식 받기"))}
      </div>`);
    if (R) {
      const off = "휴대폰 설정 → 알림 → ZONE에서 허용하면 켤 수 있어요";
      if (rm.on) R.allowed().then((a) => { if (a !== "granted" && $("ntRmS")) $("ntRmS").textContent = off; }); // 휴대폰에서 꺼 버린 경우
      $("ntRm").onclick = async () => {
        const next = !R.get().on, on = await R.turn(next);
        setSw($("ntRm"), on); $("ntRmT").hidden = !on;
        $("ntRmS").textContent = next && !on ? off : "훈련이 있는 날에만 울려요";
      };
      const inp = $("ntRmI");
      inp.onclick = () => { try { inp.showPicker(); } catch (e) { /* 휴대폰은 저절로 열려요 */ } };
      inp.onchange = () => { if (!inp.value) inp.value = R.get().t; R.setTime(inp.value); $("ntRmV").textContent = R.label(inp.value); };
    }
    if ($("ntToggle")) $("ntToggle").onclick = async () => {
      if (!A.user) { alert("로그인하면 알림을 설정할 수 있어요."); return; }
      const next = !(A.member && A.member.notify_on !== false); // 꺼 두면 서버에서 알림을 아예 만들지 않아요
      const { data, error } = await db.from("members").update({ notify_on: next }).eq("id", A.user.id).select().single();
      if (error) { alert(/notify_on|column/i.test(error.message) ? "지금은 알림 설정을 바꿀 수 없어요." : "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      A.member = data; setSw($("ntToggle"), next);
    };
    if ($("ntMk")) $("ntMk").onclick = async () => {
      const next = !((A.consent && A.consent()) || {}).marketing;
      if (!(A.setConsent && await A.setConsent("marketing", next))) { alert("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      setSw($("ntMk"), next); $("ntMkS").innerHTML = mk(A.consent());
    };
  }
  function openExplainSheet() {
    meSheet("meExpDlg", "설명 수준", `<p class="sh-n">훈련 안내와 용어를 얼마나 쉽게 설명할지 골라요.</p>${TS.explain ? TS.explain.pickerHtml(ICO) : `<p class="sh-n">설명 수준 기능을 불러오지 못했어요.</p>`}`);
  }
  function openInvite(section) {
    if (!TS.invite) return;
    const sec = section === "admin" ? "admin" : "invite";
    meSheet("meInvDlg", sec === "admin" ? "멤버십 관리" : "친구 초대", `<div id="invBox">${TS.invite.cardsHtml(sec)}</div>`);
    TS.invite.bind(() => openInvite(sec));
  }
  TS.openInvite = openInvite;
  // ---------- 프로필 사진 ----------
  // 로그인 + SQL 실행 시: Supabase에 저장(커뮤니티에도 보여요) / 아니면 이 기기에만 저장
  const AV_KEY = "training.avatar";
  function avatarSrc() {
    const m = TS.auth && TS.auth.member;
    if (m && m.avatar_url) return TS.avUrl ? TS.avUrl(m.avatar_url) : m.avatar_url;
    try { return localStorage.getItem(AV_KEY) || ""; } catch (e) { return ""; }
  }
  async function smallDataUrl(file, size = 256) {
    const bmp = await createImageBitmap(file);
    const s = Math.min(bmp.width, bmp.height);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    c.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size); // 가운데를 정사각형으로 자르기
    return c.toDataURL("image/jpeg", 0.85);
  }
  async function setAvatar(file) {
    if (!file || !(/^image\//.test(file.type) || /\.(jpe?g|png|gif|webp|heic|heif|avif)$/i.test(file.name || ""))) { alert("사진 파일을 골라 주세요."); return; }
    const A = TS.auth || {};
    let saved = false;
    try {
      const dataUrl = await smallDataUrl(file);
      if (A.user && A.member && TS.uploadImage) {
        const blob = await (await fetch(dataUrl)).blob();
        const path = `avatars/${A.user.id}.jpg`;
        const { error: upErr } = await db.storage.from("media").upload(path, blob, { contentType: "image/jpeg", upsert: true });
        if (!upErr) {
          const url = `${db.storage.from("media").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`; // 저장은 고정 주소 · 보여 줄 땐 서명 주소
          const { data, error } = await db.from("members").update({ avatar_url: url }).eq("id", A.user.id).select().single();
          if (!error) { A.member = data; saved = true; }
        }
      }
      try { localStorage.setItem(AV_KEY, dataUrl); } catch (e) { /* 저장 공간 없음 */ }
      if (!saved && A.user) alert("사진을 이 기기에만 저장했어요. 잠시 뒤 다시 시도하면 계정에도 저장돼요.");
    } catch (e) { alert("사진을 읽지 못했어요. 다른 사진을 골라 주세요."); }
    renderMe();
  }
  async function removeAvatar() {
    if (!await TS.ask("프로필 사진을 지울까요?", "삭제")) return;
    try { localStorage.removeItem(AV_KEY); } catch (e) { /* 무시 */ }
    const A = TS.auth || {};
    if (A.user && A.member && A.member.avatar_url) {
      await db.storage.from("media").remove([`avatars/${A.user.id}.jpg`]);
      const { data } = await db.from("members").update({ avatar_url: null }).eq("id", A.user.id).select().single();
      if (data) A.member = data;
    }
    renderMe();
  }
  TS.avatarSrc = avatarSrc; TS.setAvatar = setAvatar; // 문진표 이름 화면에서도 같은 사진을 써요
  function bindAvatar() {
    const pick = () => { const b = $("meAvPick"); b.hidden = !b.hidden; }; // 카메라 · 앨범 · 파일 중 고르기
    $("meAvatar").onclick = pick;
    if ($("meLvTable")) $("meLvTable").onclick = () => TS.openLevel && TS.openLevel();
    if ($("mePrMore")) $("mePrMore").onclick = () => { const m = $("meBody").querySelector(".pr-more"), open = m.style.display === "none"; m.style.display = open ? "contents" : "none"; $("mePrMore").textContent = open ? "▲ 접기" : `▼ 나머지 기록 ${m.children.length}개 보기`; };
    if ($("meBadgeAll")) $("meBadgeAll").onclick = () => openBadges();
    if ($("meBadgeMore")) $("meBadgeMore").onclick = () => { const m = $("meBody").querySelector(".badges-more"), open = m.style.display === "none"; m.style.display = open ? "contents" : "none"; $("meBadgeMore").textContent = open ? "▲ 접기" : `▼ 나머지 배지 ${m.children.length}개 보기`; };
    $("meBody").querySelectorAll("[data-avp]").forEach((b) => { b.onclick = () => $(b.dataset.avp).click(); });
    ["meAvCam", "meAvAlb"].forEach((id) => { $(id).onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; $("meAvPick").hidden = true; setAvatar(f); }; });
    if ($("meAvatarDel")) $("meAvatarDel").onclick = removeAvatar;
  }

  // ---------- 계정 · 공개 설정 ----------
  function redrawSet() { const d = $("appsetDlg"); if (d && d.open) openAppset(); } // 열려 있는 설정 창에도 바뀐 내용 보이기
  function bindAccount() {
    const A = TS.auth || {};
    if ($("acLogin")) $("acLogin").onclick = () => A.open("login");
    if ($("acOut")) $("acOut").onclick = () => A.signOut();
    if ($("acShareApp")) $("acShareApp").onclick = async () => { // 📤 휴대폰 공유창(카톡·문자 등), 없으면 링크 복사
      const url = "https://2wwkmv8ffm-bot.github.io/training-schedule/";
      const text = "ZONE(존) — 내 기록에 맞춘 수영·자전거·러닝·철인3종 훈련 계획을 짜 줘요. 같이 해요!";
      if (navigator.share) { try { await navigator.share({ title: "ZONE", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      const ok = await TS.copy(`${text}\n${url}`);
      if (ok) TS.toast("링크를 복사했어요. 카톡이나 문자에 붙여 넣으세요"); else alert(url);
    };
    if ($("adminRep") && TS.reportCount) TS.reportCount().then((n) => { if ($("adminRep")) $("adminRep").textContent = n == null ? "" : `${n}건`; });
    if ($("adminCount")) (async () => { // 운영자만 보여요: 전체 · 인증 완료 · 오늘 · 7일 (서버 함수가 없으면 전체만)
      const { data: st, error: se } = await db.rpc("admin_member_stats");
      if (!se && st && st.total != null) { if ($("adminCount")) { $("adminCount").textContent = `${st.total}명`; $("adminSub").textContent = `오늘 +${st.today} · 7일 +${st.week}`; } return; }
      const { count, error } = await db.from("members").select("id", { count: "exact", head: true });
      if ($("adminCount")) $("adminCount").textContent = error || count == null ? "불러오지 못했어요" : `${count}명`;
    })();
    if ($("acDel")) $("acDel").onclick = async () => { // 회원 탈퇴 (앱스토어·개인정보보호법 필수)
      if (!await TS.ask("정말 탈퇴할까요?\n\n탈퇴하면 저장된 데이터가 모두 지워져요.\n• 훈련 계획 · 운동 기록 · 개인 최고 기록\n• 커뮤니티 글 · 사진 · 댓글 · 훈련 일지\n• 쿠폰 · 멤버십 · 친구 초대 기록\n\n괜찮으세요?", "네, 지워도 괜찮아요", "취소")) return;
      if (!await TS.ask("마지막 확인이에요.\n\n지워진 데이터는 되돌릴 수 없고, 같은 계정으로 다시 볼 수 없어요.\n정말 탈퇴할까요?", "탈퇴하기", "취소")) return;
      // 🧹 내가 올린 사진·영상 파일부터 지워요 (계정을 먼저 지우면 파일이 저장소에 남아요)
      try {
        const { data: files, error: le } = await db.rpc("zone_my_media");
        const names = !le && Array.isArray(files) ? files.map((x) => (typeof x === "string" ? x : x && (x.zone_my_media || x.name))).filter(Boolean) : [];
        for (let i = 0; i < names.length; i += 100) await db.storage.from("media").remove(names.slice(i, i + 100));
      } catch (e) { /* 파일 정리가 안 돼도 탈퇴는 진행해요 */ }
      const { error } = await db.rpc("delete_my_account");
      if (error) { alert("지금은 탈퇴를 처리하지 못했어요. 잠시 뒤 다시 시도하거나 앱 설정 → 의견 보내기로 알려 주세요."); return; }
      try { sessionStorage.setItem("zone.deleted", "1"); localStorage.setItem("zone.deleted", "1"); } catch (e) { /* 무시 */ } // 다시 열면 회원가입 화면부터 (두 곳에 적어 두어 확실하게)
      try { Object.keys(localStorage).filter((k) => /^training\./.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* 무시 */ }
      try { await db.auth.signOut({ scope: "local" }); } catch (e) { /* 이미 지워진 계정 */ }
      try { Object.keys(localStorage).filter((k) => /^sb-.*-auth-token/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* 무시 */ } // 로그인 정보까지 확실히 지우기
      alert("탈퇴가 완료됐어요. 그동안 ZONE을 써 주셔서 고마워요.");
      location.reload();
    };
    if ($("acNick")) $("acNick").onclick = () => { $("acNickForm").hidden = false; $("acNick").hidden = true; $("acNickIn").focus(); }; // 팝업(prompt)은 휴대폰에서 막힐 때가 있어서 화면 안에서 바꿔요
    if ($("acNickX")) $("acNickX").onclick = () => { $("acNickForm").hidden = true; $("acNick").hidden = false; };
    if ($("acNickForm")) $("acNickForm").onsubmit = async (e) => {
      e.preventDefault();
      const n = $("acNickIn").value.trim();
      if (!n) { alert("닉네임을 적어 주세요."); return; }
      const bad = TS.badNick && TS.badNick(n); if (bad) { alert(bad); return; }
      const err = await A.updateNickname(n);
      if (err) { alert(err); return; }
      const p = TS.getProfile && TS.getProfile(); if (p && TS.saveProfile) { p.nickname = n; TS.saveProfile(p); } // 문진표 이름도 같이
      renderMe(); redrawSet();
    };
    if ($("acUp")) $("acUp").onclick = async (e) => {
      e.target.disabled = true; e.target.textContent = "올리는 중…";
      const r = await TS.uploadLocal();
      alert(`${r.ok}개 올렸어요${r.fail ? `, ${r.fail}개는 실패했어요 — 잠시 뒤 다시 시도해 주세요` : ""}.`);
      refresh(); redrawSet();
    };
    if ($("acVis")) $("acVis").onchange = (e) => TS.setPrivacy({ visibility: e.target.value });
  }

  const voiceOn = () => { try { return localStorage.getItem("training.voice") === "on"; } catch (e) { return false; } };
  function prLabel(k) {
    const [a, b, c] = k.split(".");
    if (a === "swim") return `수영 ${b} ${c}m`;
    if (a === "run") return `달리기 ${b}`;
    if (a === "bike") return { ftp: "FTP (W)", ftp20: "20분 최대 파워 (W)", wkg: "FTP (W/kg)", tt40: "자전거 40km" }[b] || b;
    if (a === "tri") return `철인3종 ${{ sprint: "스프린트", olympic: "올림픽", half: "하프", full: "아이언맨" }[b] || b} · ${{ swim: "수영", bike: "자전거", run: "달리기", total: "총" }[c] || c}`;
    return k;
  }

  refresh();
})();
