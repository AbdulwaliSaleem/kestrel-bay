# Kestrel Bay

An original open-world crime and driving game that runs in the browser. Explore a sunny low-poly coastal city on foot or by car, take jobs, and keep the police off your back.

Built with plain JavaScript and [three.js](https://threejs.org/) (r128, loaded from cdnjs). No build step and no other dependencies.

## Features

- **Open city**: downtown towers, beachfront hotels, a neighbourhood of small houses, docks, two parks, a beach and the sea.
- **Vehicles**: get into any car, including traffic cars (the driver runs off) and police cruisers. Sports cars, sedans, taxis and vans, each with its own handling.
- **Living streets**: traffic that follows the lanes and stops for obstacles, and pedestrians who walk the sidewalks and flee from trouble.
- **Wanted level (1 to 5 stars)**: crimes only count if they are seen, either by police nearby or by a witness who calls it in. Stay out of sight and the stars wear off. At low levels the police try to arrest you; from 2 stars they shoot. The pink *Fresh Coat* garages clear your heat for $250.
- **Four job types** (yellow rings): a timed package run, a checkpoint street race, a repo job (steal a marked car and drop it off), and a corner store score (rob the till, then lose 3 stars).
- **Day and night cycle** with lit windows, street lamps and headlights.
- **Three radio stations** of music generated in code with the Web Audio API, playing while you drive.
- **HUD**: rotating minimap with blips, cash, health, wanted stars, speedometer and a pause menu.
- **Touch controls** on phones and tablets: a joystick and Fire, Jump, Car and Radio buttons.

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrow keys | Move or drive |
| Mouse | Look around (click the game to lock the mouse) |
| Shift | Sprint |
| Space | Jump, or handbrake in a car |
| F or E | Get in or out of a car |
| Left click | Punch or shoot |
| Q | Switch between fists and pistol |
| R | Change radio station |
| H | Horn |
| P or Esc | Pause |

## Run it locally

The game loads its scripts by relative path, so serve the folder over HTTP rather than opening `index.html` directly:

```sh
python -m http.server 8765
```

Then open <http://localhost:8765> in a browser with WebGL.

## Project layout

| File | What it does |
| --- | --- |
| `index.html` | Page, styles, HUD markup, title and pause screens |
| `js/world.js` | City generation, collision, road graph, minimap image, day and night lighting |
| `js/entities.js` | Character and car models, car physics, traffic and pedestrian AI |
| `js/systems.js` | Wanted level, police, jobs, pickups, garages and population |
| `js/hud.js` | HUD updates, minimap drawing, keyboard, mouse and touch input |
| `js/audio.js` | Generated radio stations and sound effects |
| `js/game.js` | Setup, player, camera, combat and the main loop |
