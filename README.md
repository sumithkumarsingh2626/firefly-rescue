# Firefly Rescue 3D

A retro 3D maze game for all ages. Collect every firefly, dodge the hopping frogs and get home to the lantern house.

## Features
- 100 levels: 10 handmade, 90 generated from a fixed seed so every player gets the same maze
- Five modes: Easy, Normal, Hard, Timed and Night
- Tunnels: walk into a glowing hole in a wall and come out on the other side
- Level transitions with an iris wipe and a title card
- Level select, with progress saved in the browser
- Co-op multiplayer: enter the same room code (up to 4 players)
- Touch, swipe, on-screen buttons or keyboard (arrow keys or WASD)
- Pixel-style 3D graphics in WebGL, with sound effects

## Play
Open `index.html` in a browser. There is nothing to install.

To put it online for free with GitHub Pages: go to Settings, then Pages, choose "Deploy from a branch", pick `main` and `/ (root)`, and save.

## Project layout
| Path | What it is |
| --- | --- |
| `index.html` | The finished game in one file |
| `src/head.html` | Page markup and styles |
| `src/levels.js` | Handmade levels, level generator and tunnel logic |
| `src/game.js` | Game engine, 3D renderer, controls and multiplayer |
| `build.py` | Combines `src/` into `index.html` |

After editing anything in `src/`, run `python3 build.py` to rebuild `index.html`.

## Multiplayer
Multiplayer uses PeerJS (free public service) when the game is hosted as a normal web page. The first player to enter a code hosts that room and the others connect to them. Everyone shares the same collected fireflies and the same frogs.
