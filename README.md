# Walter’s Golf

A nine-hole round for one to four players through an alpine resort. Par 35, 3,023 yards. Play with a keyboard, mouse, touchscreen or paired motion controller. The game stores local rounds after each shot, including the current scorecard, in the playing browser. A completed solo round sets a local personal best.

## Start a game

Use Node 20 or newer. Run `npm ci` once on a clean checkout, then `npm start`. Open [the local game](http://127.0.0.1:4173/) in a WebGL 2 browser. The server binds to loopback. For development, `npm run dev` serves [the Vite version](http://127.0.0.1:5173/). The two URLs have separate saved rounds. Use the built game for phone play.

Scan the opening screen’s QR code with your phone, tap **Enable motion**, and grant permission. When **Ready to swing!** appears, start from either screen. For keyboard or touch play, choose **Play golf** or **Continue** directly. Sound and flyover preferences are saved in this browser. Each new hole opens with a three-second flyover. Click anywhere or press Space, Enter or Escape to skip. Resuming mid-hole and replaying a hole skip the flyover automatically. The system reduced-motion setting disables flyovers and confetti.

| Action | Keyboard | On screen |
| --- | --- | --- |
| Take a shot | Hold Space, release at the desired power | Hold and release Swing |
| Rehearse | Hold P and release | Hold and release Practice |
| Aim | Left or right arrow, 1° per step | Arrows either side of the angle |
| Choose club | Up or down arrow | Tap the club for the bag or use its chevrons |
| Scout the selected range | C | Open the map and select Scout view |
| See the scorecard, replay a hole or restart | Escape | Pause or the hole banner |
| Cancel a held keyboard swing | Escape | Release a paired phone's pad before impact |
| Continue at the end of a hole | Enter | Next hole |
| Toggle audio | M | Speaker icon |

For button and keyboard swings, the meter accelerates to 100% in 1.35 seconds and stays full as power builds beyond it. Practice uses the same timing. Putts use a steady 1.9-second meter. The bar turns red when an overswing can affect your aim. Through 105% your aim stays true before wind and terrain effects. Above 105%, extra power adds a random left or right miss, up to 4° at 110% and 8° at 115%. Each shot and practice swing gets its own result. Power sweeps back down if you keep holding. Practice holds at the maximum and leaves a white mark. Putts stop at 100% with no random miss. The red pointer estimates the power to reach pin depth. Allow for wind and the green's break. When the pin is beyond the selected club, use the map to place a drive or lay up. Practice uses the same simulation and reports the predicted distance or hazard. Desktop sound starts after your first key or pointer input.

In the rough, woods lose 30% of their stock distance, irons lose 25%, and wedges and chips lose 15%. The lie label shows the current reduction. The club yardages and shot guides already include it.

On sloping lies, the stance and shot follow the terrain. An uphill stance adds loft and costs carry. A downhill stance lowers the flight. For the right-handed golfer, a ball above the feet tends left and a ball below the feet tends right. The shot preview includes these effects. Rough absorbs most of the first landing. Fairway grass slows the ball progressively, while greens allow longer rolls. On Glacier Run only, the ball can bounce or roll back in bounds before it stops. Water still counts on contact.

The white dots follow the projected shot through the air to first contact. They use the red pointer's power, or full power when the pin is out of reach. Charging a real shot updates the line. Practice swings leave the line and landing zone at the target power. The side view above the club shows the same arc, power and carry to first contact. The gold dot marks the landing. Rollout can take the ball farther. Press C or tap View to scout the landing area. The dots, carry readout, practice distance, map and red pointer assume calm air. Wind affects the live ball in flight. Use the arrow to judge direction and speed. Above 105%, the line shows the center of the possible shots before the random miss is drawn.

Gentle putts roll a little farther below half power. Every green has its own contours. The faint grid appears when you line up a putt. Small marks move downhill, moving farther on steeper slopes. The dots show only the opening 40% of the distance to the cup, capped at 3 feet 9 inches. Read the rest of the break from the grid and the slope arrow.

The arrow shows which way the wind pushes the ball. Wind varies from 3 to 18 mph across the course and can shift up to 45° either side of each hole’s prevailing direction. Speed and direction are set once per hole for all players. The flag and ball follow the same course bearing. The arrow rotates relative to the camera as you turn. Replaying a hole or resuming a saved round keeps the same wind. With a putter it points downhill and shows the grade instead. One putter uses the same scale everywhere. Power sets the initial speed, so level-ground distance is 38 yards times the square of the power fraction. A 25% stroke goes about 2.4 yards, 50% goes 9.5 yards and 75% goes about 21.4 yards. The meter labels stay fixed while the slope changes. The ball rotates with distance, slows under rolling resistance and accelerates down slopes. Flight and bounces play at 1.8 times the simulated rate, rollout at 2.6 times and putts at 1.6 times before any close-up slow motion. The red pointer uses a simulated putt with cup capture disabled to estimate the power needed to reach the hole. A downhill putt needs less power, and a side slope still needs an aim adjustment. Water and out-of-bounds shots cost one extra stroke and return to the previous lie. At five over par the game picks up the ball. Replay hole clears just that hole. New round clears the scorecard and retains the personal best.

## Pin positions, contact and records

Each new hole draws a pin on a gentle part of the green, clear of the collar and bunkers. Tee distances reflect that placement. The whole group shares the pin. Replay and Continue keep it, including the center pin in older saves.

Release inside the gold window for perfect contact. It follows the calm-air target, or full power on longer shots. This changes feedback only. Close calls from at least two yards can briefly play in slow motion. Reduced motion skips the cuts, slow motion and celebration particles.

Open the scorecard with Escape or the hole banner and choose **Hats & personal records**. Each round starts with a random hat for every golfer. Players keep distinct hats through every turn, replay and reload. Choosing another player’s hat swaps the two hats. Bare is available as a manual choice. Solo play tracks the longest drive finishing on a fairway on a par four or five, longest putt made, closest non-putt finishing on the green, and lowest completed score for each hole. Pickups and practice swings do not count toward these records.

## Cross-device multiplayer

Open the same game server on each laptop. On a trusted LAN, run `WALTERS_HOST=0.0.0.0 npm start` on one computer and use its LAN address (for example, `http://192.168.1.20:4173`) on the others. For internet play, use the same deployed HTTPS site. A join code works only on the server where it was created.

1. Select **Multiplayer → Create lobby**. Share the six-character code with friends.
2. Friends select **Multiplayer**, enter the code and choose **Join**. Each laptop gets one golfer. Anyone can share the code, edit names, or choose **Add local player** for someone sharing their controls. There are four spots total.
3. Pair phones on the laptop that controls each golfer. Anyone can select **Start round** once two or more golfers are online. New players cannot join after tee-off.
4. Only the current golfer’s laptop or paired phone takes the shot. Everyone sees the shots and scorecard. Any laptop can advance, replay or restart for everyone.

Reloading the same tab reconnects to the session. If a laptop leaves, remove its offline golfers before starting or use **Take over** on their turn. The creator can leave without ending play for others. Online rounds are temporary and expire when the server loses the room. They leave local saves untouched.

## Local multiplayer

Choose **Multiplayer** on the title screen. Enter names or leave the defaults. Use **Add player** for a third or fourth golfer. Everyone can share the laptop controls. For motion play, select **Pair phone** beside each golfer and scan that player’s code with their phone using the instructions below. You can mix laptop and phone players. Only the current player’s phone can control play.

**Start round** replaces the saved round. Everyone tees off in list order on the first hole. After tee shots, the farthest unfinished ball plays next, even if the same person plays twice. Exact distance ties rotate. The lowest score on the previous hole tees off first, with ties retaining tee order. The map marks other balls with player numbers. Press Escape for the group scorecard. Replay hole resets the hole for everyone. Lowest total strokes wins, with shared wins for ties.

Use **Title screen** from the pause menu or hole results to set up another group. To switch back to solo, reduce the group to two and choose **Play solo**, then **Start round**. Reloading keeps the golfers and their shots. Pair phones again using the phone icon during each golfer’s turn.

## Phone play

For hosted play at https://golf.ysc.dev, open the game on the big screen and scan the pairing code with the phone. Tap Enable motion and grant access. Tailscale is only needed for the private Mac route below.

Deploy with Node 24, `npm ci`, `npx wrangler login` and `npm run deploy`. Test with `node scripts/check-pairing.js https://golf.ysc.dev`. To test locally use `npm run build` and `npx wrangler dev --port 8789`, then run the same check without the URL.

### Private Mac route

On this Mac the existing Tailscale Serve route points to port 4173. If the route needs restoring, run

    /Applications/Tailscale.app/Contents/MacOS/Tailscale serve --bg --https=8443 4173

To turn the route off, run

    /Applications/Tailscale.app/Contents/MacOS/Tailscale serve --https=8443 off

With Tailscale connected on both devices, select the phone icon on the laptop. Scan the QR code, open in Safari and tap Enable motion. Use a clear space and a secure grip. Take your golf stance with the screen facing up and rear camera toward the ground. Swing naturally from side to side. Swing with your thumb off to practice. The golfer plays the full animation once the swing registers. Hold the pad with your right thumb from rest through your backswing and forward swing to shoot. Lift during the backswing to cancel. Once the forward swing starts, you can lift up to 160 ms before contact. Lift after a shot to rearm. Tap the current club to pick from the clubs available for your lie. The picker shows adjusted yardages. View switches the scout camera. Next hole advances a completed hole.

Tap **Scorecard** on your phone to check everyone’s scores, even while waiting for your turn. Scores update as you play. Tap **Back to controller** to resume motion controls.

Tap **View** to scout. Changing clubs, aiming and practicing keep the camera there. Tap **View** again or press the shot pad to return to your golfer.

**Phone swings** use rotation to raise the club and detect the forward swing. The game measures acceleration during the return. It accepts a curved swing without requiring the phone to pass through an exact position. A stalled backswing clears automatically. Practice and live shots use the same detection and power settings. The pad determines whether contact moves the ball.

**Power** combines 70% forward effort with 30% backswing length. Short backswings limit power, so you can swing through a chip or tap-in. A chip or putt tops out at 100%. Full swings can reach 115%, with overswing spread above 105%. Phones without changing rotation readings use the older acceleration-based travel controls.

## Course notes

Each hole has original terrain and hazards. The following real holes informed specific shot decisions. Distances, slopes and sightlines have been adapted for arcade play.

| Hole | Par | Yards | Design reference |
| --- | ---: | ---: | --- |
| 1 · Mirror Lake | 3 | 155 | Water runs along the left. A wide apron lets a short iron bounce onto the green. |
| 2 · Pine Bend | 4 | 348 | The grouped bunkers on [St Andrews 16](https://www.theopen.com/st-andrews-150th-open/course-guide) encourage a safer route on the left. |
| 3 · Phillips Park | 4 | 448 | Based on [Phillips Park #16 in Aurora](https://parbookgolf.com/golf-courses/phillips-park-golf-course-aurora-il#hole-16). The [tee and approach photos](https://www.golfscout.net/golf-holes/phillips-park-golf-course-aurora-illinois#hole-16) informed the hollow, left cart path, trees and paired right bunkers. The elevated tee overlooks a valley. The ridge hides the flag from the tee and from short drives. The landing area is tighter and the climb and bunker depth are tuned for play. |
| 4 · Lookout Point | 3 | 107 | [Pebble Beach 7](https://www.pebblebeach.com/content/uploads/PebbleBeach-Scorecard.pdf) supplied the short blue-tee yardage for a windy downhill wedge. |
| 5 · Split Rock | 4 | 388 | The [Pebble Beach 8 gold tees](https://www.pebblebeach.com/content/uploads/PebbleBeach-Scorecard.pdf) inspired a placement shot before a carry over an inlet. |
| 6 · Glacier Run | 5 | 538 | A prevailing tailwind favors the right ridge carry. A broad left fairway curves right around the lake. Carry the wooded corner from the tee to reach a narrower right fairway, or cross the water on your second shot. |
| 7 · Lodge Lane | 4 | 371 | A shallow green, front bunker and stone wall recall the [Road Hole](https://www.theopen.com/st-andrews-150th-open/course-guide). |
| 8 · Kingfisher Isle | 3 | 137 | The original game's island challenge draws on the [Sawgrass 17 yardage book](https://tpc.com/sawgrass/wp-content/uploads/sites/51/2020/07/2019-Rory-PS-Yardage-Book-1-1.pdf#page=45). |
| 9 · Summit Club | 5 | 531 | A sweeping lakeside finish takes its yardage from the [Pebble Beach 18 gold tees](https://www.pebblebeach.com/content/uploads/PebbleBeach-Scorecard.pdf). |

## Implementation and checks

- `src/holes.js` supplies the same yard-based height and lie functions to the terrain, map and ball simulation. The green is centered at the origin. The active hole carries the pin coordinates in yards.
- `src/physics.js` integrates a Three.js velocity vector at 120 Hz. It includes gravity, wind, long-club drag, impact damping, rolling resistance, slope and speed-dependent cup capture. Render frames interpolate the path. The trees share collision positions with the rendered forest. Buildings, bridges and resort props are decorative.
- `models/alpine.glb` contains the golfer, clothing, clubs, bag, chalet and resort props. Regenerate with Blender 3.6 from the project root using `blender -b -t 4 -P models/build.py`. The build script also loads `equipment.py`, `player.py` and `resort.py`. Blender is only needed to rebuild the asset.
- `src/foliage.js` draws needle, leaf and granite textures once. The trees and bushes use instanced, intersecting planes with alpha testing to leave gaps in the foliage.
- `src/audio.js` uses Web Audio for the swing, contact, landing, ambience and score jingles. A made shot drops into the cup with a hollow rattle before the score jingle. Practice swings keep just the air sound. A faint breeze swells and fades beneath occasional bird calls. Each gust uses a different section of filtered noise. The original synthesized impacts draw on [Titleist’s acoustic design notes](https://mediacenter.titleist.com/en-US/239661-titleist-introduces-all-new-gt-driver-line/), the short crack described in the [GT2 review](https://pluggedingolf.com/titleist-gt2-driver-review/), the solid strike in the [T100 review](https://pluggedingolf.com/2025-titleist-t100-irons-review/) and the softer putter sound in the [Pro V1 comparison](https://pluggedingolf.com/titleist-pro-v1-and-pro-v1x-golf-ball-review/).
- `npm test` checks motion recognition, the nine-hole route, club selection, hazards, wind, bounce, roll and putting. `npm run build` builds the production client. Restart the server after server changes. Refresh and pair again after a rebuild.

## Production builds

Cloudflare Workers Builds runs `npm run build` and `npx wrangler deploy` on pushes to `player-cards-and-pacing`. Each successful deployment updates https://golf.ysc.dev.
