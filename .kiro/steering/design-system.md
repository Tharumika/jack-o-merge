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
--pumpkin:     #FF8A1F;  /* pumpkins, jack-o'-lanterns, score highlights, CTA fill, doom line at rest */
--ecto:        #7CF5D0;  /* ghosts, wisps, success, unlocked tiers, new best */
--danger:      #FF6B8A;  /* doom line in danger, countdown, game over, warnings */
--daylight:    #FFF7EC;  /* Light mode only: the warm white page while the pumpkins sleep */
```

Contrast (WCAG): --text on --void 17.5:1; --muted on --void 9.2:1; --glow on --void 7.3:1;
--pumpkin on --void 8.5:1; --ecto on --void 15.0:1; --danger on --void 7.3:1.
Rules: never use --primary as small text on --surface or --raised (below 4.5:1); use --glow or --text instead.
--border is decorative only (about 1.6:1); never rely on it alone to show state.
On --daylight (Light mode): --void 18.75:1; --primary-lo 6.69:1; --glow only 2.56:1, so the focus ring there is --primary-lo, and --pumpkin is never text there (2.2:1).

## Typography (bundle locally with @fontsource packages, no CDN)
- Display: "Pirata One" for the title and big numbers only.
- Body/UI: "Inter" 400/600.
- Minimum body size 16px. Score uses tabular numerals.

Filled controls: the primary call to action (Start, Play again) is --void text on a --pumpkin fill (8.45:1). Badges: --void on --ecto (15:1). Countdown: --void on --danger (7.3:1).

## Spacing and shape
8px grid. Radius 12px on panels, 999px on pills. Soft violet glow (box-shadow with --primary at low alpha) on interactive elements.
Panels are "glass": --surface at about 75% over the page, a 12px backdrop blur, a hairline of --glow at about 16%.

## Layout
- Desktop (1024px and up): HUD panel | jar | merge guide. Tablet: jar, with HUD and guide stacked beside it. Phone (under 640px): HUD row, guide strip, jar.
- The page backdrop (stars, fog, graveyard skyline) and the board scene (moon, graves, tree, cobweb, bats) stay low in contrast and at the edges, so the drop path stays the clearest thing on screen.

## Icons
- Lucide icons: 24 grid, 2px round stroke, currentColor. game-icons.net silhouettes: filled, currentColor.
- Icons are decorative (aria-hidden). Every control that shows one also has a text label or an accessible name.
- Build them with `icon()` or `<i data-icon="name">` from `src/icons/`; never paste SVG markup into the page.

## Motion
- Default: gentle (fog drift, candle flicker, merge pop, bats, twinkling stars, a bobbing ghost).
- Merges: the two items flow into the merge point (150 ms), the new item grows from 55% with a small overshoot, a ring spreads, and the points rise from the spot.
- prefers-reduced-motion: no drift, no shake, no rings, no bats; merge pop reduced to a quick fade; points appear in place; UI animations become fades of at most 150 ms.
- Light mode: the page fades to --daylight over 600 ms (150 ms with reduced motion); the sleeping pumpkin breathes and Zzz bubbles float up (both still with reduced motion). On waking, each pumpkin in the jar glows once from within (one swell, about 1.5 s, skipped with reduced motion).
- Loading: until the first frame is drawn, a dark skeleton of the same layout (bones in --raised, warm bones in --pumpkin mixed with --raised) with one soft violet sheen every 1.8 s; still with reduced motion. It fades out in 360 ms. The stylesheets are linked in index.html's head, so the page never paints unstyled.
- Never flash more than 3 times per second. Danger pulses are 1 Hz.

## Accessibility
- Visible focus ring: 3px --glow outline with 2px offset.
- All controls reachable by keyboard; buttons have accessible names.
- Do not convey information by color alone (levels also differ in size and shape).
- Touch targets at least 44px.

## Item look (procedural SVG, one function per level)
Seed (tiny, --pumpkin dark), Sprout (green-violet), Gourd (pale orange), Pumpkin (--pumpkin), Jack-o'-Lantern (--pumpkin with glowing --glow face),
Wisp (--ecto flame), Ghost (white-violet with --ecto glow), Harvest Moon (large pale yellow-violet disc). Radius grows about 1.32x per level.
Levels 5 to 8 also get a soft halo with a slow candle flicker.
