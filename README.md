<p align="center"><img src="brand-kit/assets/logo.svg" width="560" alt="Kestrel Bay logo"></p>

# Kestrel Bay

An original open-world crime and driving game that runs in the browser. Explore a sunny low-poly coastal city on foot or by car, take jobs, and keep the police off your back.

Built with plain JavaScript and [three.js](https://threejs.org/) (r128, loaded from cdnjs). No build step and no other dependencies.

## Features

- **Open city**: downtown towers, beachfront hotels, a neighbourhood of small houses, docks, two parks, a beach and the sea.
- **Vehicles**: get into any car, including traffic cars (the driver runs off) and police cruisers. Sports cars, sedans, taxis and vans, each with its own handling, brake lights and tyre smoke when you drift.
- **Nitro**: hold Shift (or N) in a car for a boost with exhaust flames. The blue bar under the speedometer refills over time.
- **Stunt ramps**: three orange ramps on the beach. Big air pays a stunt bonus, and a soft landing pays extra.
- **Wrecks and explosions**: damaged cars smoke, then burn; a wrecked car explodes a few seconds later and hurts anything close by.
- **Living streets**: traffic that follows the lanes and stops for obstacles, and pedestrians who walk the sidewalks and flee from trouble.
- **Wanted level (1 to 5 stars)**: crimes only count if they are seen, either by police nearby or by a witness who calls it in. Stay out of sight and the stars wear off. At low levels the police try to arrest you; from 2 stars they shoot. The pink *Fresh Coat* garages clear your heat for $250.
- **Police helicopter** from 4 stars: it circles overhead, keeps you in sight with a searchlight at night and opens fire at 5 stars. Aim up with the pistol to bring it down.
- **Four job types** (yellow rings): a timed package run, a checkpoint street race, a repo job (steal a marked car and drop it off), and a corner store score (rob the till, then lose 3 stars).
- **GPS and city map**: press M (or tap the minimap) for the full map, click to drop a waypoint, and follow the route line on the minimap. Jobs draw their own route.
- **Day and night cycle** with a sky gradient, stars, drifting clouds, lit windows, neon signs, street lamps and headlights.
- **Three radio stations** of music generated in code with the Web Audio API, playing while you drive.
- **HUD**: rotating minimap with blips, cash, health, wanted stars, speedometer, nitro bar and a pause menu.
- **Pickups**: cash, health and pistol ammo around the city.
- **Saving**: cash, jobs done, ammo, stunt records and the graphics setting are kept in your browser.
- **Graphics setting** in the pause menu: *low* turns off shadows and renders at 1x for older devices (the default on phones).
- **Touch controls** on phones and tablets: a joystick and buttons that change in a car (Nitro, Brake, Car, Radio).

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrow keys | Move or drive |
| Mouse | Look around (click the game to lock the mouse) |
| Shift | Sprint, or nitro in a car |
| N | Nitro in a car |
| Space | Jump, or handbrake in a car |
| F or E | Get in or out of a car |
| Left click | Punch or shoot |
| Q | Switch between fists and pistol |
| M | City map (click to set a waypoint) |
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
| `index.html` | Page, styles, HUD markup, title, pause and city map screens |
| `js/world.js` | City generation (merged building meshes), collision, road graph and GPS routing, ramps, minimap image, sky, day and night lighting |
| `js/entities.js` | Character and car models, car physics (jumps, nitro, damage), traffic and pedestrian AI |
| `js/systems.js` | Wanted level, police, jobs, pickups, garages and population |
| `js/fx.js` | Particle effects: tyre smoke, exhaust flames, fire, sparks and explosions |
| `js/extras.js` | Burning wrecks and explosions, the police helicopter, stunt bonuses and saving |
| `js/hud.js` | HUD updates, minimap and city map drawing, keyboard, mouse and touch input |
| `js/audio.js` | Generated radio stations and sound effects |
| `js/game.js` | Setup, player, camera, combat and the main loop |
| `brand-kit/` | Logo, favicon and app icons, with their source files ([brand-kit/README.md](brand-kit/README.md)) |
| `LOGO.md` | The design brief the logo and favicon were made from |

For automated testing, open the page with `?test` in the URL. That adds `KB.step(frames)` so a script can advance the game by hand.
