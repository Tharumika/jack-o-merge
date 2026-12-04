# Jack-o-Merge: Product

## One line
A haunted drop-and-merge game: drop spooky items into a jar, merge two identical items into the next one up the chain, and stop the pile from crossing the doom line.

## Audience
Anyone, including kids and older players. Understandable in 5 seconds. No account, no backend, no permissions.

## Merge chain (8 levels)
1 Seed -> 2 Sprout -> 3 Gourd -> 4 Pumpkin -> 5 Jack-o'-Lantern -> 6 Wisp -> 7 Ghost -> 8 Harvest Moon.
Two Harvest Moons that touch vanish for a big bonus.

## Rules
- The player moves a dropper left/right above the jar (mouse, touch, or arrow keys) and drops with click, tap, or Space.
- The next item is random from levels 1 to 4. A preview shows what is next.
- Two items of the same level that touch merge into one item of the next level at their midpoint, with a score gain.
- Game over: any item stays above the doom line for 2 continuous seconds.
- Best score saved in localStorage.

## Non-negotiables
- Fully playable with keyboard only, and with touch.
- Dark mode is the default and is never stored: the game always opens on the Start screen, ready to play.
- A "Light mode" toggle puts the pumpkins to sleep: the Run pauses exactly where it is (items, velocities, score, next item, doom countdown) and the page fades to warm white with a sleeping pumpkin and "Wake them up 🌙". Waking fades back to night, the pumpkins glow once, and the Run resumes (or the Start screen returns if no Run had started). Light mode never changes a rule.
- No data is collected or sent anywhere. No network calls at runtime.
- Item art, scenery, and sound effects are procedural (SVG, CSS, Canvas, Web Audio). No image files.
- The only audio files are in `src/audio/`: the generated background music ("Something Stirs in the Patch") and the "Halloween is here!" welcome voice (Somnium_Vox, Pixabay Content License), both 96 kbps MP3 and credited in README.md. Both start on the first user gesture; the music streams (preload none) and loops quietly under the effects. Keep any new audio file small, licensed, and credited.
- The only third-party art is open-source icon path data, vendored unmodified in `src/icons/` with its license and credited in README.md: Lucide (ISC) for UI icons, game-icons.net (CC BY 3.0) for Halloween silhouettes. Add an icon only from these sets, with its author.

## Experience
- A merge guide shows the whole chain and the points per merge; tiers 5 to 8 unlock per Run with a toast.
- Motion explains the rules: merged items flow into the new one, a ring spreads from the spot, points rise from it, a landing ghost shows where the item will settle.
- Danger is readable: the doom line heats up, a countdown badge, outlines on the items that are too high, a heartbeat.
- No flashing faster than 3 times per second.

## Out of scope
Accounts, leaderboards, multiplayer, ads, purchases, backend.
