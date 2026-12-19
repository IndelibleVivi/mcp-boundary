window.BOUNDARY_IDENTITY = {
  "mark": {
    "id": "offset",
    "label": "Offset",
    "zh": "错位",
    "rationale": "两段开口轮廓相向错开。它们有自己的边界，也留出共享的空间。",
    "geometry": "<path d=\"M35 11H13V44H28\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"6\" stroke-linejoin=\"miter\"/><path d=\"M29 53H51V20H36\" fill=\"none\" stroke=\"var(--mark-accent,currentColor)\" stroke-width=\"6\" stroke-linejoin=\"miter\"/>"
  },
  "tokens": {
    "version": "0.4.0",
    "status": "approved",
    "selected": "porcelain",
    "palette": {
      "id": "porcelain",
      "label": "Glazed Porcelain",
      "zh": "温润瓷白 · 霁蓝暖笺",
      "bg": "#F8F8F5",
      "panel": "#FFFFFF",
      "ink": "#1E2F47",
      "body": "#42546A",
      "muted": "#516277",
      "accent": "#2E52B8",
      "soft": "#EAF0FC",
      "line": "#E3E8F0",
      "strongLine": "#C8D3E3",
      "night": "#1E2F47",
      "onNight": "#F6F8FC",
      "nightMuted": "#B9C7DC",
      "noteBg": "#FCF9F2",
      "noteLine": "#EAE2D2",
      "fault": "#B85A3A",
      "faultBg": "#FDF6F2"
    },
    "typography": {
      "display": "Iowan Old Style, Baskerville, Georgia, Songti SC, STSong, Source Han Serif SC, Noto Serif CJK SC, serif",
      "body": "-apple-system, BlinkMacSystemFont, Segoe UI, PingFang SC, Noto Sans CJK SC, sans-serif",
      "mono": "SFMono-Regular, Consolas, Liberation Mono, monospace"
    },
    "layout": {
      "maxWidth": 1192,
      "gutterDesktop": 32,
      "gutterMobile": 16,
      "controlMinHeight": 42,
      "radiusControl": 8,
      "radiusPanel": 14
    },
    "motion": {
      "transitionMs": 180,
      "traceMs": 500,
      "policy": "user-triggered only; reduced-motion disables transitions and trace"
    }
  }
};
