#!/usr/bin/env python3
"""Regenerate the approved Offset + Glazed Porcelain public brand, skill, banner, and site assets."""

from __future__ import annotations

from pathlib import Path
import html
import json
import os
import shutil
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
mark_registry = json.loads((ROOT / "brand/marks.json").read_text(encoding="utf-8"))
token_registry = json.loads((ROOT / "brand/tokens.json").read_text(encoding="utf-8"))
mark = mark_registry["mark"]
palette = token_registry["palette"]
display_font = token_registry["typography"]["display"]
sans_font = token_registry["typography"]["body"]
mono_font = token_registry["typography"]["mono"]


def svg(
    inner: str,
    width: int = 64,
    height: int = 64,
    view: str = "0 0 64 64",
    title: str = "MCP Boundary",
    desc: str = "MCP Boundary Offset mark in Glazed Porcelain palette.",
    lang: str = "en",
) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
        f'viewBox="{view}" lang="{html.escape(lang, quote=True)}" role="img" '
        f'aria-labelledby="svg-title svg-desc">'
        f'<title id="svg-title">{html.escape(title)}</title>'
        f'<desc id="svg-desc">{html.escape(desc)}</desc>'
        f"{inner}</svg>\n"
    )


def geometry(color: str, accent: str | None = None) -> str:
    return mark["geometry"].replace(
        "var(--mark-accent,currentColor)", accent or color
    ).replace("currentColor", color)


def write(path: Path, value: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value, encoding="utf-8")


def text(
    x: float,
    y: float,
    value: str,
    size: float = 16,
    fill: str | None = None,
    family: str = "sans",
    extra: str = "",
) -> str:
    font_map = {"serif": display_font, "sans": sans_font, "mono": mono_font}
    font_attr = html.escape(font_map[family], quote=True)
    return (
        f'<text x="{x}" y="{y}" fill="{fill or palette["ink"]}" '
        f'font-family="{font_attr}" font-size="{size}" {extra}>{html.escape(value)}</text>'
    )


def glazed_plaque(bg_fill: str | None = None) -> str:
    """Centered Glazed Porcelain squircle icon housing the two-tone Offset mark."""
    plate_parts = []
    if bg_fill:
        plate_parts.append(f'<rect width="128" height="128" fill="{bg_fill}"/>')
    plate_parts.append(
        '<g id="porcelain-plaque">'
        '<rect x="14" y="14" width="104" height="104" rx="25" fill="#EFE8D8"/>'
        '<rect x="10" y="10" width="104" height="104" rx="25" fill="#FFFFFF" stroke="#DCE4F0" stroke-width="2"/>'
        '<rect x="44" y="44" width="36" height="36" rx="7" fill="#EAF0FC"/>'
        '<path d="M33 21H21V33" fill="none" stroke="#CFC2AA" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
        "</g>"
    )
    plate_parts.append(
        f'<g id="offset-brackets" transform="translate(26.8 26.8) scale(1.1)">{geometry(palette["ink"], palette["accent"])}</g>'
    )
    return "".join(plate_parts)


def rasterize_batch(jobs: list[dict]) -> None:
    """Rasterize SVGs crisply via Chromium when Playwright is installed, falling back to CairoSVG/sips."""
    node = shutil.which("node")
    playwright_dir = ROOT / "lab/node_modules/@playwright/test"
    if node and playwright_dir.exists():
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as handle:
            json.dump(jobs, handle)
            jobs_file = Path(handle.name)
        script = r"""
const fs = require("node:fs");
const { chromium } = require("@playwright/test");
const jobs = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
(async () => {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (error) {
    if (!error.message.includes("Executable doesn't exist at")) throw error;
    process.exitCode = 72; // Only a missing browser permits another renderer.
    return;
  }
  try {
    for (const job of jobs) {
      const context = await browser.newContext({
        viewport: { width: job.width, height: job.height },
        deviceScaleFactor: job.scale || 1,
      });
      const page = await context.newPage();
      const svgMarkup = fs.readFileSync(job.source, "utf8");
      await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden;"><style>svg{width:${job.width}px;height:${job.height}px;display:block}</style>${svgMarkup}</body></html>`);
      await page.screenshot({ path: job.target, omitBackground: Boolean(job.transparent) });
      await context.close();
    }
  } finally {
    await browser.close();
  }
})();
"""
        env = {**os.environ, "NODE_PATH": str(ROOT / "lab/node_modules")}
        try:
            result = subprocess.run([node, "-e", script, str(jobs_file)], env=env)
            if result.returncode != 72:
                result.check_returncode()
                return
        finally:
            jobs_file.unlink(missing_ok=True)

    for job in jobs:
        src = Path(job["source"])
        dst = Path(job["target"])
        w = int(job["width"] * job.get("scale", 1))
        h = int(job["height"] * job.get("scale", 1))
        try:
            import cairosvg

            cairosvg.svg2png(url=str(src), write_to=str(dst), output_width=w, output_height=h)
        except ModuleNotFoundError:
            sips = shutil.which("sips")
            if not sips:
                raise RuntimeError("PNG export requires Playwright Chromium, CairoSVG, or macOS sips.")
            subprocess.run([sips, "-s", "format", "png", str(src), "--out", str(dst)], check=True, stdout=subprocess.DEVNULL)
            subprocess.run([sips, "-z", str(h), str(w), str(dst)], check=True, stdout=subprocess.DEVNULL)


def approx_label_width(label: str, size: float) -> float:
    total = 0.0
    for ch in label:
        if ord(ch) > 127:
            total += size * 1.0
        elif ch.isdigit() or ch.isupper():
            total += size * 0.63
        else:
            total += size * 0.52
    return total


def mini_tile(x: float, y: float, w: float, h: float, layer: str, state: str, subject: str, caption: str, kind: str) -> str:
    if kind == "fault":
        bg, border, corner, dot_col, state_col = "#FDF6F2", "#E7C2B5", "#B85A3A", "#B85A3A", "#B85A3A"
    elif kind == "reached":
        bg, border, corner, dot_col, state_col = "#FFFFFF", "#C9D8F8", "#2E52B8", "#2E52B8", "#2E52B8"
    else:
        bg, border, corner, dot_col, state_col = "#F8F9FB", "#E6ECF3", "#9FB0C7", "#7A8CA2", "#6A7B8F"
    state_end = x + w - 12
    dot_x = state_end - approx_label_width(state, 10.5) - 8
    return "".join([
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{bg}" stroke="{border}" stroke-width="1.2"/>',
        f'<path d="M{x+16} {y+8} H{x+9} V{y+15}" fill="none" stroke="{corner}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>',
        text(x + 21, y + 23, layer, 11, "#6A7B8F", "sans", 'font-weight="500"'),
        f'<circle cx="{dot_x:.1f}" cy="{y + 19}" r="2.7" fill="{dot_col}"/>',
        text(state_end, y + 23, state, 10.5, state_col, "sans", 'text-anchor="end" font-weight="550"'),
        text(x + 14, y + 48, subject, 12.5, "#1E2F47", "mono", 'font-weight="600"'),
        text(x + 14, y + 69, caption, 10.8, "#5A6B80", "sans"),
    ])


def mini_bridge(x: float, y: float, broken: bool) -> str:
    if broken:
        return (
            f'<line x1="{x}" y1="{y}" x2="{x+28}" y2="{y}" stroke="#D79B88" stroke-width="1.5" stroke-dasharray="3 2.5"/>'
            f'<circle cx="{x+14}" cy="{y}" r="8.5" fill="#FDF6F2" stroke="#E7C2B5" stroke-width="1"/>'
            f'<path d="M{x+11} {y-3} L{x+17} {y+3} M{x+17} {y-3} L{x+11} {y+3}" stroke="#B85A3A" stroke-width="1.5" stroke-linecap="round"/>'
        )
    return (
        f'<line x1="{x+2}" y1="{y}" x2="{x+23}" y2="{y}" stroke="#85A1E5" stroke-width="1.5"/>'
        f'<path d="M{x+19} {y-3.5} L{x+24} {y} L{x+19} {y+3.5}" fill="none" stroke="#85A1E5" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
    )


def build_social_card() -> str:
    inner = [
        '<g id="social-canvas">'
        '<rect width="1200" height="630" fill="#F8F8F5"/>'
        '<line x1="60" y1="98" x2="1140" y2="98" stroke="#E7ECF2" stroke-width="1"/>'
        '<rect x="14" y="14" width="104" height="104" rx="25" fill="#EFE8D8" transform="translate(58 34) scale(0.36)"/>'
        '<rect x="10" y="10" width="104" height="104" rx="25" fill="#FFFFFF" stroke="#DCE4F0" stroke-width="2" transform="translate(58 34) scale(0.36)"/>'
        '<rect x="44" y="44" width="36" height="36" rx="7" fill="#EAF0FC" transform="translate(58 34) scale(0.36)"/>'
        f'<g transform="translate(67.6 43.6) scale(0.396)">{geometry(palette["ink"], palette["accent"])}</g>'
        + text(116, 65, "MCP Boundary", 23, "#1E2F47", "serif", 'letter-spacing="-0.4"')
        + '<rect x="276" y="44" width="64" height="24" rx="12" fill="#EDF2FC"/>'
        + text(308, 60, f"v{VERSION}", 12, "#2E52B8", "mono", 'text-anchor="middle" font-weight="600"')
        + text(1140, 62, "Plugin · Guide · Lab", 13, "#6A7B8F", "sans", 'text-anchor="end"')
        + "</g>",
        '<g id="social-editorial">'
        + text(60, 174, "MCP ENGINEERING SKILL", 11.5, "#6A7B8F", "sans", 'letter-spacing="1.6" font-weight="550"')
        + text(60, 256, "MCP engineering,", 68, "#1E2F47", "serif", 'letter-spacing="-2.1"')
        + text(60, 336, "on the real path.", 70, "#2E52B8", "serif", 'font-style="italic" letter-spacing="-2.1"')
        + text(60, 404, "Trace the active call from host entrypoint to shipped bytes.", 18, "#42546A", "sans")
        + text(60, 434, "Fix the owning layer and keep host evidence bounded.", 18, "#42546A", "sans")
        + text(60, 560, "Build  ·  Repair  ·  Migrate  ·  Inspect  ·  Verify", 13.5, "#516277", "sans")
        + "</g>",
        '<g id="social-specimen">'
        '<rect x="574" y="142" width="568" height="424" rx="16" fill="#FFFFFF" stroke="#E3E8F0" stroke-width="1.2"/>'
        + text(600, 178, "Source updated, running build left behind", 14.5, "#1E2F47", "sans", 'font-weight="600"')
        + '<rect x="980" y="159" width="136" height="24" rx="12" fill="#FDF6F2"/>'
        '<circle cx="994" cy="171" r="3" fill="#B85A3A"/>'
        + text(1003, 175, "Stale build drift", 11, "#B85A3A", "sans", 'font-weight="550"')
        + mini_tile(600, 212, 154, 102, "Source", "Patched", "src/server.ts", "Rev B ready", "reached")
        + mini_bridge(754, 263, False)
        + mini_tile(782, 212, 154, 102, "Wire", "2026-07-28", "Streamable POST", "Mcp-Method OK", "reached")
        + mini_bridge(936, 263, True)
        + mini_tile(964, 222, 154, 102, "Artifact", "Stale", "dist/server.js", "Runs rev A bytes", "fault")
        + '<rect x="600" y="352" width="518" height="184" rx="12" fill="#FCF9F2" stroke="#EAE2D2" stroke-width="1.1"/>'
        + f'<g transform="translate(616 370) scale(0.24)">{geometry("#9C8763", "#CBB999")}</g>'
        + text(638, 383, "Field note · Starter prompt", 12.5, "#7C6A4E", "sans", 'font-weight="600"')
        + text(618, 412, "Reconcile the built artifact and restarted process first.", 13.5, "#2C3A4E", "sans")
        + '<rect x="618" y="428" width="482" height="88" rx="8" fill="#FFFFFF" stroke="#EDE6D8" stroke-width="1"/>'
        + text(634, 456, "Use $mcp-boundary to repair this MCP integration.", 12, "#2B3C52", "mono")
        + text(634, 478, "Trace caller, entrypoint, transport, package & runtime;", 12, "#2B3C52", "mono")
        + text(634, 500, "fix the owning layer and verify at the boundary.", 12, "#2B3C52", "mono")
        + "</g>",
    ]
    return svg(
        "".join(inner),
        1200,
        630,
        "0 0 1200 630",
        f"MCP Boundary {VERSION} social card",
        "Glazed Porcelain preview card showing MCP Boundary engineering on the real path and a starter diagnostic prompt.",
        "en",
    )


def build_banner_en() -> str:
    inner = [
        '<rect x="1" y="1" width="1198" height="378" rx="18" fill="#F8F8F5" stroke="#E3E8F0" stroke-width="1.5"/>',
        '<g id="brand-column">'
        '<rect x="14" y="14" width="104" height="104" rx="25" fill="#EFE8D8" transform="translate(46 42) scale(0.36)"/>'
        '<rect x="10" y="10" width="104" height="104" rx="25" fill="#FFFFFF" stroke="#DCE4F0" stroke-width="2" transform="translate(46 42) scale(0.36)"/>'
        '<rect x="44" y="44" width="36" height="36" rx="7" fill="#EAF0FC" transform="translate(46 42) scale(0.36)"/>'
        f'<g transform="translate(55.6 51.6) scale(0.396)">{geometry(palette["ink"], palette["accent"])}</g>'
        + text(102, 71, "MCP Boundary", 21, "#1E2F47", "serif", 'letter-spacing="-0.3"')
        + '<rect x="246" y="51" width="60" height="22" rx="11" fill="#EDF2FC"/>'
        + text(276, 66, f"v{VERSION}", 11.5, "#2E52B8", "mono", 'text-anchor="middle" font-weight="600"')
        + text(48, 146, "MCP engineering,", 49, "#1E2F47", "serif", 'letter-spacing="-1.4"')
        + text(48, 200, "on the real path.", 51, "#2E52B8", "serif", 'font-style="italic" letter-spacing="-1.4"')
        + text(48, 250, "Follow active callers from host entrypoint and wire headers", 15, "#42546A", "sans")
        + text(48, 274, "to capability effects and shipped bytes.", 15, "#42546A", "sans")
        + text(48, 336, "Plugin  ·  Guide  ·  Lab    ·    Pure skill, zero running server", 12, "#6A7B8F", "sans")
        + "</g>",
        '<g id="specimen-sheet">'
        '<rect x="546" y="34" width="612" height="312" rx="14" fill="#FFFFFF" stroke="#E3E8F0" stroke-width="1.2"/>'
        + text(572, 66, "Trace where source edits separate from running bytes", 13.5, "#1E2F47", "sans", 'font-weight="600"')
        + '<rect x="974" y="48" width="160" height="22" rx="11" fill="#FDF6F2"/>'
        '<circle cx="988" cy="59" r="2.8" fill="#B85A3A"/>'
        + text(997, 63, "Artifact ≠ source edit", 10.8, "#B85A3A", "sans", 'font-weight="550"')
        + mini_tile(572, 90, 168, 92, "Source", "Patched", "src/server.ts", "Rev B committed", "reached")
        + mini_bridge(740, 136, False)
        + mini_tile(768, 90, 168, 92, "Wire", "2026-07-28", "Streamable POST", "Headers verified", "reached")
        + mini_bridge(936, 136, True)
        + mini_tile(964, 98, 168, 92, "Artifact", "Stale build", "dist/server.js", "Runs old rev A", "fault")
        + '<g id="field-note">'
        '<rect x="572" y="214" width="560" height="110" rx="10" fill="#FCF9F2" stroke="#EAE2D2" stroke-width="1.1"/>'
        + f'<g transform="translate(588 230) scale(0.22)">{geometry("#9C8763", "#CBB999")}</g>'
        + text(608, 241, "Field note · $mcp-boundary starter prompt", 11.5, "#7C6A4E", "sans", 'font-weight="600"')
        + '<rect x="588" y="254" width="528" height="54" rx="7" fill="#FFFFFF" stroke="#EDE6D8" stroke-width="1"/>'
        + text(602, 277, "Trace active caller, entrypoint, transport, package & runtime;", 11.5, "#2B3C52", "mono")
        + text(602, 296, "fix the owning layer and check the boundary that proves it.", 11.5, "#2B3C52", "mono")
        + "</g>"
        + "</g>",
    ]
    return svg(
        "".join(inner),
        1200,
        380,
        "0 0 1200 380",
        f"MCP Boundary {VERSION} repository banner",
        "Glazed Porcelain English repository banner contrasting edited source against stale artifact and showing the $mcp-boundary field note.",
        "en",
    )


def build_banner_zh() -> str:
    inner = [
        '<rect x="1" y="1" width="1198" height="378" rx="18" fill="#F8F8F5" stroke="#E3E8F0" stroke-width="1.5"/>',
        '<g id="brand-column">'
        '<rect x="14" y="14" width="104" height="104" rx="25" fill="#EFE8D8" transform="translate(46 42) scale(0.36)"/>'
        '<rect x="10" y="10" width="104" height="104" rx="25" fill="#FFFFFF" stroke="#DCE4F0" stroke-width="2" transform="translate(46 42) scale(0.36)"/>'
        '<rect x="44" y="44" width="36" height="36" rx="7" fill="#EAF0FC" transform="translate(46 42) scale(0.36)"/>'
        f'<g transform="translate(55.6 51.6) scale(0.396)">{geometry(palette["ink"], palette["accent"])}</g>'
        + text(102, 71, "MCP Boundary", 21, "#1E2F47", "serif", 'letter-spacing="-0.3"')
        + '<rect x="246" y="51" width="60" height="22" rx="11" fill="#EDF2FC"/>'
        + text(276, 66, f"v{VERSION}", 11.5, "#2E52B8", "mono", 'text-anchor="middle" font-weight="600"')
        + text(48, 148, "把 MCP 工程，", 44, "#1E2F47", "serif", 'font-weight="500" letter-spacing="0.4"')
        + text(48, 204, "做到真实路径上。", 44, "#2E52B8", "serif", 'font-weight="500" letter-spacing="0.4"')
        + text(48, 250, "沿调用方实际选中的入口追踪传输协议、能力边界", 15, "#42546A", "sans")
        + text(48, 274, "与运行进程中的真实字节，把改动落实到位。", 15, "#42546A", "sans")
        + text(48, 336, "Plugin · Guide · Lab    ·    纯技能包 · 零额外后台服务", 12, "#6A7B8F", "sans")
        + "</g>",
        '<g id="specimen-sheet">'
        '<rect x="546" y="34" width="612" height="312" rx="14" fill="#FFFFFF" stroke="#E3E8F0" stroke-width="1.2"/>'
        + text(572, 66, "先定位源码改动在哪一层与运行进程断开", 13.5, "#1E2F47", "sans", 'font-weight="600"')
        + '<rect x="984" y="48" width="150" height="22" rx="11" fill="#FDF6F2"/>'
        '<circle cx="998" cy="59" r="2.8" fill="#B85A3A"/>'
        + text(1007, 63, "构建产物滞后于源码", 10.8, "#B85A3A", "sans", 'font-weight="550"')
        + mini_tile(572, 90, 168, 92, "源码", "已更新", "src/server.ts", "已包含版本 B 改动", "reached")
        + mini_bridge(740, 136, False)
        + mini_tile(768, 90, 168, 92, "传输", "2026-07-28", "Streamable POST", "协议头与入口正常", "reached")
        + mini_bridge(936, 136, True)
        + mini_tile(964, 98, 168, 92, "产物", "未重构建", "dist/server.js", "仍在运行旧版本 A", "fault")
        + '<g id="field-note">'
        '<rect x="572" y="214" width="560" height="110" rx="10" fill="#FCF9F2" stroke="#EAE2D2" stroke-width="1.1"/>'
        + f'<g transform="translate(588 230) scale(0.22)">{geometry("#9C8763", "#CBB999")}</g>'
        + text(608, 241, "现场便签 · $mcp-boundary 起始提示词", 11.5, "#7C6A4E", "sans", 'font-weight="600"')
        + '<rect x="588" y="254" width="528" height="54" rx="7" fill="#FFFFFF" stroke="#EDE6D8" stroke-width="1"/>'
        + text(602, 277, "追踪真实调用方、入口、传输、构建产物与运行进程；", 11.5, "#2B3C52", "sans")
        + text(602, 296, "在归属层修复问题，并在对应边界完成最小有效验证。", 11.5, "#2B3C52", "sans")
        + "</g>"
        + "</g>",
    ]
    return svg(
        "".join(inner),
        1200,
        380,
        "0 0 1200 380",
        f"MCP Boundary {VERSION} 中文仓库横幅",
        "温润白瓷与暖笺配色的中文仓库横幅，展示源码与运行产物的错位链路及现场便签提示词。",
        "zh-CN",
    )


exports = ROOT / "brand/exports"
write(exports / "mark.svg", svg(f'<g id="offset-mark">{mark["geometry"]}</g>', title="MCP Boundary — Offset", desc="Two opposing open offset brackets enclosing a shared boundary."))
write(exports / "mark-ink.svg", svg(f'<g id="offset-ink">{geometry(palette["ink"])}</g>', title="MCP Boundary — Offset ink", desc="Single-color ink variant of the Offset brackets."))
write(exports / "mark-white.svg", svg(f'<g id="offset-white">{geometry(palette["onNight"])}</g>', title="MCP Boundary — Offset white", desc="Light foreground variant of the Offset brackets."))
write(exports / "mark-accent.svg", svg(f'<g id="offset-accent">{geometry(palette["ink"], palette["accent"])}</g>', title="MCP Boundary — Offset accent", desc="Two-tone Glazed Porcelain Offset mark in deep ink and Delft cobalt."))
write(exports / "icon-tile.svg", svg(glazed_plaque(), 128, 128, "0 0 128 128", "MCP Boundary — Offset Glazed Porcelain", "Glazed Porcelain ceramic squircle badge framing the two-tone Offset brackets."))
write(exports / "tile.svg", svg(glazed_plaque(palette["bg"]), 128, 128, "0 0 128 128", "MCP Boundary directory tile", "Full-bleed warm porcelain square tile housing the Offset badge."))
write(exports / "tile-light.svg", svg(glazed_plaque(palette["soft"]), 128, 128, "0 0 128 128", "MCP Boundary light tile", "Mist-cobalt square tile housing the Glazed Porcelain Offset badge."))
write(exports / "social-card.svg", build_social_card())
write(exports / "banner.svg", build_banner_en())
write(exports / "banner.zh-CN.svg", build_banner_zh())

rasterize_batch([
    {"source": str(exports / "icon-tile.svg"), "target": str(exports / "icon-400.png"), "width": 400, "height": 400, "transparent": True},
    {"source": str(exports / "icon-tile.svg"), "target": str(exports / "composer-icon.png"), "width": 512, "height": 512, "transparent": True},
    {"source": str(exports / "tile.svg"), "target": str(exports / "logo.png"), "width": 1024, "height": 1024, "transparent": False},
    {"source": str(exports / "tile-light.svg"), "target": str(exports / "logo-light.png"), "width": 1024, "height": 1024, "transparent": False},
    {"source": str(exports / "social-card.svg"), "target": str(exports / "social-card.png"), "width": 1200, "height": 630, "transparent": False},
    {"source": str(exports / "banner.svg"), "target": str(exports / "banner.png"), "width": 1200, "height": 380, "scale": 2, "transparent": True},
    {"source": str(exports / "banner.zh-CN.svg"), "target": str(exports / "banner.zh-CN.png"), "width": 1200, "height": 380, "scale": 2, "transparent": True},
])

for name in ("social-card.png", "mark-accent.svg", "logo.png"):
    shutil.copyfile(exports / name, ROOT / "site/assets" / name)
shutil.copyfile(exports / "mark-accent.svg", ROOT / "site/assets/favicon.svg")
shutil.copyfile(exports / "icon-400.png", ROOT / "src/skills/mcp-boundary/assets/icon-400.png")
shutil.copyfile(exports / "icon-tile.svg", ROOT / "src/skills/mcp-boundary/assets/mark.svg")
write(
    ROOT / "site/assets/identity.js",
    "window.BOUNDARY_IDENTITY = "
    + json.dumps({"mark": mark, "tokens": token_registry}, ensure_ascii=False, indent=2)
    + ";\n",
)

print(f"Generated Offset + Glazed Porcelain brand, skill, banner, and site identity assets for v{VERSION}.")
