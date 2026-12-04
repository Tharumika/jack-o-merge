# Requirements Document

## Introduction

Jack-o-Merge is a haunted drop-and-merge browser game. The player drops spooky items into a jar. Two touching items of the same level merge into one item of the next level, scoring points. The run ends when the pile stays above the doom line. This spec covers the complete core loop: physics, dropping, merging, scoring, game over, effects, settings, accessibility, and performance.

Product rules come from `.kiro/steering/product.md`, visual rules from `.kiro/steering/design-system.md`, and technical constraints from `.kiro/steering/tech.md`.

## Glossary

- **Game**: the whole browser application.
- **Play_Area**: the canvas showing the jar, using a fixed logical coordinate space of 480 × 720 units, scaled to fit the screen.
- **Jar**: the container with a floor and left and right walls. Inner area spans x = 30 to 450, floor at y = 690.
- **Item**: a circular game piece with a level from 1 to 8 (Seed, Sprout, Gourd, Pumpkin, Jack-o'-Lantern, Wisp, Ghost, Harvest Moon).
- **Dropper**: the holder above the jar that carries the current Item before release.
- **Next_Item**: the Item that will move into the Dropper after the current Item is released.
- **Doom_Line**: a horizontal line across the jar at y = 265, 50 units below the jar's rim (y = 215).
- **Run**: one game from start until game over.
- **Game_Time**: simulated time, advanced only by physics steps. It does not advance while the tab is hidden.
- **HUD**: the score, best score, and Next_Item display.
- **Light_Mode**: a toggle that puts the pumpkins to sleep: the Run pauses behind a warm white sleep screen until the player wakes them. It replaced the earlier Plain mode.
- **Welcome_Voice**: the short "Halloween is here!" clip played once per visit on the first user gesture.
- **Reduced_Motion**: the user's operating-system preference `prefers-reduced-motion: reduce`.

## Requirements

### Requirement 1: Jar and physics

**User Story:** As a player, I want items to fall and stack realistically inside a jar, so that where I drop matters.

#### Acceptance Criteria

1. THE Game SHALL draw the Jar with a floor and left and right walls inside the Play_Area.
2. THE Game SHALL simulate each Item as a circle with gravity, so that Items fall, collide, roll, and stack on the floor, the walls, and each other.
3. THE Game SHALL keep every Item inside the Jar walls and above the floor.
4. THE Game SHALL advance physics in fixed steps of 1000/60 ms, independent of the display refresh rate.
5. IF more than 100 ms of real time passes between two frames, THEN THE Game SHALL simulate at most 100 ms of Game_Time for that frame.
6. THE Game SHALL give each Item level a radius of 16 × 1.32^(level − 1) units, so that a level 8 Item fits inside the Jar.

### Requirement 2: Dropper

**User Story:** As a player, I want to aim and drop items with mouse, touch, or keyboard, so that I can play on any device.

#### Acceptance Criteria

1. WHILE a Run is active, THE Dropper SHALL hold the current Item at y = 70, at a horizontal position where the whole Item fits between the Jar walls.
2. WHEN the player moves a mouse or drags a finger over the Play_Area, THE Dropper SHALL follow the pointer's horizontal position, clamped to the Jar.
3. WHILE the left or right arrow key is held, THE Dropper SHALL move in that direction at 480 units per second, clamped to the Jar.
4. WHEN the player clicks, lifts a finger from the Play_Area, or presses Space, THE Game SHALL release the current Item from the Dropper position.
5. IF a release is requested less than 500 ms of Game_Time after the previous release, THEN THE Game SHALL ignore the request.
6. WHEN an Item is released, THE Dropper SHALL take the Next_Item as its new current Item, and THE Game SHALL choose a new Next_Item.
7. WHILE a Run is active and Space is pressed, THE Game SHALL prevent the page from scrolling.

### Requirement 3: Next-item preview

**User Story:** As a player, I want to see the next item, so that I can plan my drops.

#### Acceptance Criteria

1. THE Game SHALL choose each new Item's level at random from levels 1 to 4, with weights 4 : 3 : 2 : 1 for levels 1, 2, 3, 4.
2. THE HUD SHALL show the Next_Item as both its art and its name in text.
3. WHERE the URL contains `?seed=<integer>`, THE Game SHALL use that seed, so that the same seed always produces the same sequence of Item levels.
4. IF the `seed` URL parameter is missing or is not a valid integer, THEN THE Game SHALL use a random seed.

### Requirement 4: Merging

**User Story:** As a player, I want two matching items to merge into the next one up the chain, so that I can climb toward the Harvest Moon.

#### Acceptance Criteria

1. WHEN two Items of the same level N, where N < 8, have been in continuous contact for at least 100 ms of Game_Time, THE Game SHALL remove both Items and add one Item of level N + 1 at the midpoint of their centers.
2. WHEN a merge creates an Item of level L, THE Game SHALL add L × (L + 1) / 2 points to the score.
3. WHEN two level 8 Items have been in continuous contact for at least 100 ms of Game_Time, THE Game SHALL remove both Items and add a bonus of 100 points, without creating a new Item.
4. IF one Item is in qualifying contact with more than one same-level Item in the same physics step, THEN THE Game SHALL merge it with exactly one of them in that step.
5. IF two touching Items separate before 100 ms of contact, THEN THE Game SHALL reset the contact timer for that pair.
6. THE Game SHALL NOT merge Items of different levels.
7. THE Game SHALL NOT create Items above level 8.

### Requirement 5: Scoring and best score

**User Story:** As a player, I want to see my score and beat my best, so that I want to play again.

#### Acceptance Criteria

1. THE HUD SHALL display the current score and the best score using tabular numerals.
2. WHEN a Run starts, THE Game SHALL set the score to 0.
3. THE Game SHALL NOT decrease the score during a Run.
4. WHEN the score exceeds the best score, THE HUD SHALL show the new best score.
5. WHEN a Run ends, or the page is hidden, THE Game SHALL save the best score to localStorage under the key `jack-o-merge:best`.
6. IF localStorage is unavailable, throws an error, or holds a value that is not a non-negative integer, THEN THE Game SHALL use a best score of 0 and continue without errors.

### Requirement 6: Game over

**User Story:** As a player, I want a clear and fair game over, so that I understand why the run ended.

#### Acceptance Criteria

1. THE Game SHALL draw the Doom_Line across the Jar at y = 265.
2. WHEN the top edge of any single Item has been above the Doom_Line continuously for 2000 ms of Game_Time, THE Game SHALL end the Run.
3. IF an Item's top edge moves below the Doom_Line before 2000 ms, THEN THE Game SHALL reset that Item's doom timer.
4. WHILE any Item's top edge is above the Doom_Line, THE Game SHALL show a warning on the Doom_Line that pulses no faster than 2 times per second.
5. WHEN the Run ends, THE Game SHALL stop releases and merges, and SHALL show a game over dialog with the final score, the best score, and a Restart button that receives keyboard focus.
6. WHEN the player activates Restart, THE Game SHALL remove all Items, set the score to 0, and start a new Run.

### Requirement 7: Light mode, sound, and reduced motion

**User Story:** As a player who needs a break, or who is sensitive to motion or sound, I want to pause into a calm screen, turn sound off, and see less motion, so that I can play comfortably without losing any gameplay.

#### Acceptance Criteria

1. THE Game SHALL offer a Light_Mode toggle and a Mute toggle, SHALL save only Mute under the localStorage key `jack-o-merge:settings`, and SHALL open with Light_Mode off.
2. WHILE Light_Mode is on, THE Game SHALL pause the Run (no physics steps, no Game_Time, no releases), SHALL cover the page with a modal sleep screen, and SHALL play no gameplay sounds and no music.
3. WHILE Mute is on, THE Game SHALL play no audio: no sound effects, no music, and no Welcome_Voice.
4. WHILE Reduced_Motion is active, THE Game SHALL draw no fog drift and no screen shake, and SHALL replace the merge pop animation with a fade lasting at most 150 ms.
5. THE Game SHALL apply identical physics, merge, scoring, and game-over rules regardless of Light_Mode, Mute, and Reduced_Motion.
6. THE Game SHALL NOT flash any element more than 3 times per second.
7. THE Game SHALL create its audio context, and start the background music and the Welcome_Voice, only inside a user-gesture handler.
8. WHEN the player wakes the pumpkins (the wake button or Esc), THE Game SHALL resume the Run from exactly the state it had when Light_Mode was turned on.
9. WHILE the page is hidden, THE Game SHALL play no audio.

### Requirement 8: Keyboard, touch, and focus

**User Story:** As a player using only a keyboard or only a touch screen, I want full control of the game, so that I can play without a mouse.

#### Acceptance Criteria

1. THE Game SHALL be playable from the start screen through game over and Restart using only Tab, Enter, Space, and the arrow keys.
2. THE Game SHALL be playable from the start screen through game over and Restart using only touch.
3. WHEN an interactive control receives keyboard focus, THE Game SHALL show a 3 px `--glow` outline with a 2 px offset.
4. THE Game SHALL give every button an accessible name and a touch target of at least 44 × 44 CSS px.
5. WHEN a Run ends, THE Game SHALL announce the final score through a polite live region.
6. THE Game SHALL disable browser scroll and zoom gestures on the Play_Area (`touch-action: none`).
7. THE Game SHALL make Item levels distinguishable by size and shape, not by color alone.
8. THE Game SHALL show no horizontal scrollbar at viewport widths from 320 px to 1920 px.

### Requirement 9: Performance

**User Story:** As a player, I want smooth motion, so that the game feels good on an ordinary laptop.

#### Acceptance Criteria

1. WHILE up to 60 Items are in the Jar, THE Game SHALL keep the 95th-percentile frame time at or below 16.7 ms in Chrome on a mid-range laptop.
2. THE Game SHALL pre-render each Item level's art once per device pixel ratio and reuse it every frame.
3. THE Game SHALL limit active particles to 200.
4. THE Game SHALL size the canvas backing store to the device pixel ratio, capped at 2.

### Requirement 10: Privacy and offline

**User Story:** As a player, I want a game that collects nothing about me, so that I can play safely, including kids.

#### Acceptance Criteria

1. THE Game SHALL make no network requests after the page and its bundled assets have loaded.
2. THE Game SHALL store only the best score and settings in localStorage, and nothing else.
3. THE Game SHALL draw its art procedurally (Canvas, CSS, SVG path data) and synthesize its sound effects with Web Audio; its only media files SHALL be locally bundled fonts and two locally bundled, credited audio files (the background music and the Welcome_Voice).
4. THE Game SHALL NOT fetch the background music before the first user gesture.
