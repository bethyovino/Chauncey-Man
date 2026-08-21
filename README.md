# Chauncey-Man

A Ms. Pac-Man-style maze chase game, with Chauncey (the puffer fish) as the player character.

Original implementation — HTML5 canvas and vanilla JavaScript, no dependencies, no build step.

## Play locally

Any static file server works:

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173.

## Controls

Arrow keys or WASD.

## Gameplay

- Eat all 246 dots to win.
- Dots are 10 points, power pellets 50, eating a frightened ghost 200.
- Power pellets turn the four ghosts blue for ~6 seconds — eat them for points and they respawn in the house.
- Touching a ghost otherwise costs a life. Three lives.
- The side tunnel on the middle row wraps left to right.

## Files

- `index.html` — markup and canvas
- `style.css` — layout, arcade styling
- `script.js` — maze, movement, ghost AI, rendering
