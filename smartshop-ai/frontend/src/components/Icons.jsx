/**
 * Icons.jsx — set minimo di icone SVG line-style (24x24).
 */
const props = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const IconSearch = (p) => (<svg {...props} {...p}><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>);
export const IconCart = (p) => (<svg {...props} {...p}><path d="M5 8h14l-1.5 10.5a2 2 0 0 1-2 1.7H8.5a2 2 0 0 1-2-1.7L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>);
export const IconUser = (p) => (<svg {...props} {...p}><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg>);
export const IconHeart = (p) => (<svg {...props} {...p}><path d="M12 21s-7-4.5-9.5-10A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 5C19 16.5 12 21 12 21z"/></svg>);
export const IconChat = (p) => (<svg {...props} {...p}><path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-9a8 8 0 0 1 8-8h2a8 8 0 0 1 8 6z"/></svg>);
export const IconClose = (p) => (<svg {...props} {...p}><path d="M6 6l12 12M6 18L18 6"/></svg>);
export const IconSend = (p) => (<svg {...props} {...p}><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>);
export const IconMic = (p) => (<svg {...props} {...p}><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 19v3"/></svg>);
export const IconCamera = (p) => (<svg {...props} {...p}><path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="14" r="4"/></svg>);
export const IconSparkle = (p) => (<svg {...props} {...p}><path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z"/></svg>);
export const IconLeaf = (p) => (<svg {...props} {...p}><path d="M6 21c0-9 6-15 15-15 0 9-6 15-15 15z"/><path d="M6 21c4-2 8-6 11-11"/></svg>);
export const IconRefresh = (p) => (<svg {...props} {...p}><path d="M3 12a9 9 0 0 1 15-6l3-3"/><path d="M21 6v6h-6"/><path d="M21 12a9 9 0 0 1-15 6l-3 3"/><path d="M3 18v-6h6"/></svg>);
export const IconTrend = (p) => (<svg {...props} {...p}><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>);
export const IconStore = (p) => (<svg {...props} {...p}><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9v11h18V9"/><path d="M9 20v-6h6v6"/></svg>);
export const IconTag = (p) => (<svg {...props} {...p}><path d="M20 12L12 20l-9-9V3h8z"/><circle cx="7" cy="7" r="1.5"/></svg>);
export const IconChart = (p) => (<svg {...props} {...p}><path d="M3 3v18h18"/><path d="M7 14l3-3 3 3 5-5"/></svg>);
export const IconArrowRight = (p) => (<svg {...props} {...p}><path d="M5 12h14M13 5l7 7-7 7"/></svg>);
export const IconStar = (p) => (<svg {...props} {...p} fill="currentColor" stroke="none"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg>);
export const IconInstagram = (p) => (<svg {...props} {...p}><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.7" fill="currentColor"/></svg>);
export const IconTikTok = (p) => (<svg {...props} {...p}><path d="M19 8a5 5 0 0 1-4-2v9a5 5 0 1 1-5-5"/><path d="M14 3v5"/></svg>);
export const IconPinterest = (p) => (<svg {...props} {...p}><circle cx="12" cy="12" r="9"/><path d="M11 22l1-7"/><path d="M9 11a3 3 0 1 1 6 0c0 2-1 4-3 4-1 0-2-1-2-2"/></svg>);
export const IconBell = (p) => (<svg {...props} {...p}><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>);
export const IconClock = (p) => (<svg {...props} {...p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>);
