# Design system: "Violet Void"
Mood: a candle-lit haunted manor at night. Deep purple-black surfaces, glowing violet light, one warm pumpkin accent, a cold ectoplasm green for ghosts.

## Color tokens (use ONLY these, via CSS variables)
Defined in `src/styles/tokens.css`. Never hardcode hex values elsewhere.

```css
--void:        #0B0713;  /* page background, near-black violet */
--deep:        #140C24;  /* jar interior, panels */
--surface:     #1E1236;  /* cards, HUD */
--raised:      #2A1A4A;  /* hover, raised surfaces */
--border:      #3D2766;  /* hairlines, jar walls (decorative only) */
--primary:     #8B5CF6;  /* buttons, focus rings, key UI (not small text on --surface) */
--primary-lo:  #6D28D9;  /* pressed state, primary button fill */
--glow:        #A78BFA;  /* highlights, links, glow, small text on dark */
--text:        #F3EEFF;  /* body text */
--muted:       #B8A9D9;  /* secondary text */
--pumpkin:     #FF8A1F;  /* pumpkins, jack-o'-lanterns, score highlights */
--ecto:        #7CF5D0;  /* ghosts, wisps, success */
--danger:      #FF6B8A;  /* doom line, game over, warnings */
```

Contrast (WCAG): --text on --void 17.5:1; --muted on --void 9.2:1; --glow on --void 7.3:1;
--pumpkin on --void 8.5:1; --ecto on --void 15.0:1; --danger on --void 7.3:1.
Rules: never use --primary as small text on --surface or --raised (below 4.5:1); use --glow or --text instead.
--border is decorative only (about 1.6:1); never rely on it alone to show state.

## Typography (bundle locally with @fontsource packages, no CDN)
- Display: "Pirata One" for the title and big numbers only.
- Body/UI: "Inter" 400/600.
- Minimum body size 16px. Score uses tabular numerals.

## Spacing and shape
8px grid. Radius 12px on panels, 999px on pills. Soft violet glow (box-shadow with --primary at low alpha) on interactive elements.

## Motion
- Default: gentle (fog drift, candle flicker, merge pop).
- prefers-reduced-motion: no drift, no shake, merge pop reduced to a quick fade.
- Plain mode: also no glow, no particles, no audio. Same gameplay.
- Never flash more than 3 times per second.

## Accessibility
- Visible focus ring: 3px --glow outline with 2px offset.
- All controls reachable by keyboard; buttons have accessible names.
- Do not convey information by color alone (levels also differ in size and shape).
- Touch targets at least 44px.

## Item look (procedural SVG, one function per level)
Seed (tiny, --pumpkin dark), Sprout (green-violet), Gourd (pale orange), Pumpkin (--pumpkin), Jack-o'-Lantern (--pumpkin with glowing --glow face),
Wisp (--ecto flame), Ghost (white-violet with --ecto glow), Harvest Moon (large pale yellow-violet disc). Radius grows about 1.32x per level.
