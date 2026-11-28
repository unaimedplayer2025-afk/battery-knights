# BATTERY KNIGHTS vs SPACENET

A 3D browser brawler. You are the caped lead knight of a chained army whose glowing chest battery packs command a swarm of red-eyed orb robots. Fight SpaceNet's top-hat cyborg army through a ruined, rain-soaked town, fill your FURY meter, overload your battery pack, and finish the giant SpaceNet Prime machine with a cinematic button-prompt finisher.

**Play:** https://unaimedplayer2025-afk.github.io/battery-knights/

## Controls
| Key | Action |
|---|---|
| WASD / arrows | move |
| J / left click | sword combo (tap up to 3 times) |
| K | heavy punch (in FURY: ground slam shockwave) |
| Shift | dodge roll |
| F | FURY MODE when the meter is full |
| Q / right click | send the orb swarm to attack |
| E | recall the orbs |
| R | Overcharge: every orb bursts (costs 50 battery) |
| Space | mash during finishers |
| M | mute music |

Waves: 1) troopers, 2) + runners, 3) + red-laser gunners, 4) SpaceNet Prime.
Quality: add `?q=low`, `?q=med` or `?q=high` to the link (it drops automatically if the game runs slow).

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000/.
Play test: `node tools/play-tests.js http://127.0.0.1:8811/index.html` (real keypresses, real time).
