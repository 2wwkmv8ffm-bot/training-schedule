// 🎨 선 아이콘 (디자인 2.5)
// 앱 화면의 그림 이모지(📅 📝 🏁 …)를 같은 굵기(2px)의 단색 선 아이콘으로 바꿔요. 디자인북마크처럼 글자색을 따라가요.
// · 앱 문구는 그대로 두고, 화면에 그려질 때 이모지 글자만 아이콘으로 갈아 끼워요.
// · 회원이 직접 쓴 글 · 댓글 · 일지 · 닉네임 · 코치 대화, 입력칸 안의 글자는 건드리지 않아요.
// · 기분 표정(😫 😕 🙂 😀 🤩), 화살표 · 체크 같은 글자 기호(→ ✓ ✕)는 그대로 둬요.
(() => {
  const P = {
    flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
    run: '<circle cx="14" cy="4.5" r="2"/><path d="m6.5 20.5 3-5.5 3 2v4.5"/><path d="M5 11.5 8.5 8l4.5 1 2.5 3.5 3.5 1"/><path d="m9.5 15-1-5"/>',
    swim: '<circle cx="16" cy="6" r="2"/><path d="M2 16.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3"/><path d="M2 20.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3"/><path d="m6 13 4-4.5 3 2.5 2.5-1.5"/>',
    bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><circle cx="15" cy="5" r="1.5"/><path d="M12 17v-4l-3-3 4-3 2 3h3"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
    heart: '<path d="M12 20s-7.3-4.4-8.8-9.2C2.2 7.6 4.4 4.5 7.6 4.5c1.9 0 3.3 1 4.4 2.7 1.1-1.7 2.5-2.7 4.4-2.7 3.2 0 5.4 3.1 4.4 6.3C19.3 15.6 12 20 12 20z"/>',
    dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
    warn: '<path d="M10.3 4 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17.2h.01"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    medal: '<circle cx="12" cy="9" r="5.5"/><path d="M8.7 13.4 7.5 21.5 12 19l4.5 2.5-1.2-8.1"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8.5 21h7M9.5 17.5h5V21h-5z"/>',
    crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    shield: '<path d="M12 3 19.5 6v5.5c0 4.7-3.2 8-7.5 9.5-4.3-1.5-7.5-4.8-7.5-9.5V6z"/>',
    flame: '<path d="M12 21.5c3.9 0 7-2.8 7-6.8 0-3.2-2-5.4-3.6-7.2-.4 1.9-1.4 3-2.6 3.3.3-3.4-1-6.3-3.8-8.3.3 3.6-1.8 5.6-3.4 7.6A7.1 7.1 0 0 0 5 14.7c0 4 3.1 6.8 7 6.8z"/>',
    pencil: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-4-4L4 16z"/><path d="m14 6 4 4"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17.5" rx="2.5"/><path d="M9 4V2.8h6V4M8.5 10.5h7M8.5 14.5h7M8.5 18h4"/>',
    refresh: '<path d="M20 11.5A8 8 0 0 0 5.6 7.3L3.5 9.5"/><path d="M3.5 4.5v5h5"/><path d="M4 12.5a8 8 0 0 0 14.4 4.2l2.1-2.2"/><path d="M20.5 19.5v-5h-5"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18h2"/>',
    bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.6V16h6v-.1c0-.6.3-1.2.8-1.6A6.5 6.5 0 0 0 12 2.5z"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="11" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    sprout: '<path d="M12 21v-9"/><path d="M12 12C12 7.5 8.8 5 4 5c0 4.6 3.2 7 8 7z"/><path d="M12 14.5c0-4 2.8-6.5 8-6.5 0 4-2.8 6.5-8 6.5z"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.4-3.9 4.4-6 8-6s6.6 2.1 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16.5 14.6c2.4.2 4 1.9 4.8 4.6"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    share: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    chart: '<path d="M3.5 3.5v17h17"/><path d="m7.5 15 4-4 3 3 5.5-6"/>',
    watch: '<rect x="6" y="6" width="12" height="12" rx="3.5"/><path d="M9 6l.8-3.5h4.4L15 6M9 18l.8 3.5h4.4L15 18M12 9.5V12l1.5 1"/>',
    play: '<path d="M7 4.5v15l12.5-7.5z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    gift: '<rect x="3" y="8" width="18" height="4.5" rx="1"/><path d="M5 12.5V21h14v-8.5M12 8v13M12 8C10.5 4.5 6.5 4 6.5 6.5S12 8 12 8zM12 8c1.5-3.5 5.5-4 5.5-1.5S12 8 12 8z"/>',
    gem: '<path d="M6.5 3.5h11L21.5 9 12 21 2.5 9z"/><path d="M2.5 9h19M12 21 8.5 9l3.5-5.5L15.5 9z"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    scale: '<path d="M12 3v18M7 21h10M4 7h16"/><path d="m6.5 7-3 7a3 3 0 0 0 6 0zM17.5 7l-3 7a3 3 0 0 0 6 0z"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2L9 5h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>',
    bellOff: '<path d="M6 9c0-1 .2-1.9.6-2.7M9 3.6A6 6 0 0 1 18 9c0 6.5 2.5 8.5 2.5 8.5H17M3.5 17.5H14M10.3 21a2 2 0 0 0 3.4 0M3 3l18 18"/>',
    pin: '<path d="M12 21.5s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10.5" r="2.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3z"/>',
    zap: '<path d="M13 2.5 4 13.5h7.5l-1 8 9-11H12z"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    sparkle: '<path d="M12 3c.6 4.5 2.5 6.4 7 7-4.5.6-6.4 2.5-7 7-.6-4.5-2.5-6.4-7-7 4.5-.6 6.4-2.5 7-7z"/><path d="M19 15.5c.3 1.6 1 2.3 2.5 2.5-1.6.3-2.3 1-2.5 2.5-.3-1.6-1-2.3-2.5-2.5 1.6-.3 2.3-1 2.5-2.5z"/>',
    thumb: '<path d="M7 10.5V21M7 10.5l3.5-7.5a2.6 2.6 0 0 1 3.4 3.3L13 10h6a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.6 21H4V10.5z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.5"/><path d="m20.5 15-4.5-4.5L6 19.5"/>',
    timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.2 1.6M9.5 2.5h5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    plusBox: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/>',
    sunrise: '<path d="M12 2.5v4M4.9 8.9l1.4 1.4M2 16h2M20 16h2M17.7 10.3l1.4-1.4M22 20H2M8 16a4 4 0 0 1 8 0"/>',
    pointer: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.9 2.9 0 0 1 5.6 1c0 2-2.8 2.7-2.8 2.7M12 17h.01"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sound: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
    link: '<path d="M10 13.5a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10.5a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    trash: '<path d="M3.5 6h17M9 6V4h6v2M6 6l1 14.5h10L18 6M10 10.5v6M14 10.5v6"/>',
    ruler: '<path d="M3 16.5 16.5 3 21 7.5 7.5 21z"/><path d="m7.5 12.5 2 2M10.5 9.5l2 2M13.5 6.5l2 2"/>',
    wind: '<path d="M3 8.5h10.5a3 3 0 1 0-3-3M3 12.5h15.5a3 3 0 1 1-3 3M3 16.5h6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.9 5.2A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6A16.6 16.6 0 0 0 2 12s3.6 7 10 7a9.3 9.3 0 0 0 5.4-1.6M3 3l18 18M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    bookmark: '<path d="M6 3.5h12v17.5l-6-4-6 4z"/>',
    tag: '<path d="M3 12.6V4a1 1 0 0 1 1-1h8.6L21 11.4 12.4 20z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
    battery: '<rect x="2.5" y="7" width="16.5" height="10" rx="2.5"/><path d="M22 11v2M6.5 10.5v3M10 10.5v3"/>',
    type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    apple: '<path d="M12 7.5C9 5.5 4.5 6.5 4.5 12c0 5 3 9 5 9 1 0 1.7-.5 2.5-.5s1.5.5 2.5.5c2 0 5-4 5-9 0-5.5-4.5-6.5-7.5-4.5z"/><path d="M12 7.5c0-2 .8-3.8 3-4.5"/>',
    door: '<path d="M14.5 3.5h4a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-4M10 16.5 5.5 12 10 7.5M5.5 12H16"/>',
    signal: '<path d="M4.5 20v-3M9.5 20v-7M14.5 20V9M19.5 20V4"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
    folder: '<path d="M3.5 7a2 2 0 0 1 2-2H9l2 2h7.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    call: '<path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/>',
    ticket: '<path d="M3 7.5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1V10a2 2 0 0 0 0 4v2.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V14a2 2 0 0 0 0-4z"/><path d="M14 6.5v11" stroke-dasharray="2 2.5"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.5 4 4 0 0 1-.4 7.5z"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8-1.3-1.3a4 4 0 0 0-5-5z" transform="rotate(0)"/><path d="m3 21 6.5-6.5"/>',
    party: '<path d="m4 20 4.5-12 7.5 7.5z"/><path d="M14 4.5c.5 1 .3 2-.5 2.7M18.5 9c1-.5 2-.3 2.7.5M15.5 2.5v.01M21.5 6v.01M19.5 13v.01"/>',
    leg: '<path d="M10 3v7l-3 7v4h4l2-5 2-3V3"/>',
  };
  const E = {
    "🏁": "flag", "🚩": "flag", "🏃": "run", "🚶": "run", "👟": "run", "👣": "run", "🏊": "swim", "🌊": "swim", "🚴": "bike",
    "✅": "check", "✔": "check", "❤": "heart", "💗": "heart", "💝": "heart", "💚": "heart", "🤍": "heart", "💪": "dumbbell", "🏋": "dumbbell",
    "⚠": "warn", "🐞": "warn", "📅": "calendar", "🗓": "calendar", "🏅": "medal", "🎖": "medal", "🥇": "medal", "🥈": "medal", "🥉": "medal",
    "🏆": "trophy", "👑": "crown", "🏠": "home", "🎯": "target", "🛡": "shield", "🔥": "flame", "📝": "pencil", "✍": "pencil", "✏": "pencil",
    "📋": "clipboard", "🔄": "refresh", "🔁": "refresh", "📱": "phone", "📲": "phone", "💡": "bulb", "🔒": "lock", "🔐": "lock",
    "🌱": "sprout", "🌳": "sprout", "🧘": "sprout", "🚫": "ban", "🧑‍🏫": "user", "👤": "user", "👨": "user", "👩": "user", "🙋": "user",
    "👥": "users", "🤝": "users", "💬": "chat", "📤": "share", "🔮": "chart", "📈": "chart", "📊": "chart", "📉": "chart", "⌚": "watch",
    "▶": "play", "📖": "book", "📔": "book", "📜": "book", "📑": "book", "🎁": "gift", "💎": "gem", "😴": "moon", "🛌": "moon", "🌙": "moon",
    "🔍": "search", "⚖": "scale", "📷": "camera", "📸": "camera", "🔔": "bell", "🔕": "bellOff", "📌": "pin", "📍": "pin",
    "🌏": "globe", "🌍": "globe", "⚡": "zap", "🚀": "zap", "⭐": "star", "🌟": "star", "✨": "sparkle", "🎉": "party", "🎨": "sparkle",
    "👍": "thumb", "👏": "thumb", "⚙": "gear", "🛠": "tools", "🧰": "tools", "🖼": "image", "⏱": "timer", "⏳": "timer",
    "📧": "mail", "📨": "mail", "💌": "mail", "📮": "mail", "📬": "mail", "🩹": "plusBox", "🤒": "plusBox", "🌅": "sunrise", "🌇": "sunrise",
    "👉": "pointer", "❓": "help", "🛟": "help", "🤔": "help", "🦵": "leg", "🎬": "video", "➕": "plus", "🔊": "sound", "🔇": "mute",
    "🔗": "link", "🗑": "trash", "📏": "ruler", "📐": "ruler", "😮‍💨": "wind", "👁": "eye", "🙈": "eyeOff", "🔖": "bookmark", "🏷": "tag",
    "🔋": "battery", "🔤": "type", "🧭": "compass", "🍌": "apple", "🍎": "apple", "🍝": "apple", "🚪": "door", "📶": "signal",
    "🗺": "map", "📁": "folder", "🗂": "folder", "📞": "call", "🎟": "ticket", "🔑": "key", "☰": "menu", "🌦": "cloud",
  };
  // 가장 긴 것(🧑‍🏫, 😮‍💨 같은 합친 이모지)부터 찾고, 뒤에 붙는 모양 지정 글자(FE0F)도 함께 지워요
  const keys = Object.keys(E).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const RE = new RegExp("(" + keys.join("|") + ")\\uFE0F?", "g");
  const TEST = new RegExp(RE.source);
  // 회원이 쓴 글 · 입력칸 · 코드는 그대로
  const SKIP = "script, style, textarea, input, select, option, [contenteditable], .cmsg, .rep-text, .ex-txt, .sv-txt, .txt-post, .post-body, .cmt, .nm-t, .jn-t, .jn-s, .lk-nm, .nm, .ico-svg, .no-icon";
  const svg = (name) => `<svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;

  function iconify(root) {
    const list = [];
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (TEST.test(n.nodeValue) && n.parentElement && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    while (w.nextNode()) list.push(w.currentNode);
    for (const n of list) {
      const frag = document.createDocumentFragment();
      const text = n.nodeValue;
      let last = 0;
      text.replace(RE, (m, k, at) => {
        // 아이콘 바로 뒤 빈칸 하나는 지워요 (아이콘과 글자 사이 간격은 CSS가 같게 맞춰요)
        if (at > last) { let s = text.slice(last, at); if (last > 0) s = s.replace(/^ /, ""); if (s) frag.append(s); }
        const name = E[k];
        const t = document.createElement("template");
        t.innerHTML = svg(name);
        const el = t.content.firstChild;
        if (k === "❤" || k === "💗" || k === "💝") el.classList.add("is-fill"); // 좋아요 하트는 채운 빨강
        if (/\S/.test(text.slice(at + m.length))) el.classList.add("gap"); // 뒤에 글자가 이어지면 사이 간격
        frag.append(el);
        last = at + m.length;
        return m;
      });
      if (last < text.length) { const s = text.slice(last).replace(/^ /, ""); if (s) frag.append(s); }
      n.replaceWith(frag);
    }
    return list.length;
  }
  window.ZONE_ICONS = { iconify, names: Object.keys(P) };
})();
