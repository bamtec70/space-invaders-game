# Fidelity notes and sources

No ROM was used. Sprites are hand-drawn and every sound is synthesized with Web Audio.
Game rules, timings and tables come from the public annotated disassembly at
Computer Archeology (https://www.computerarcheology.com/Arcade/SpaceInvaders/), pages
Code.html (CA-Code), RAMUse.html (CA-RAM) and Hardware.html (CA-HW). Addresses below are
the routine or table addresses named on those pages so each value can be checked.

Coordinates: the cabinet monitor is rotated 90 degrees, so the playfield is 224 wide by 256 tall.
A sprite at raw position (Xr, Yr) appears at x = Xr - 0x20, top y = 248 - Yr (8 pixel tall sprites).

| Item | Value used | Source |
|---|---|---|
| Screen | 224x256 portrait, 60 Hz, 1 bit per pixel | CA-HW "Video": raster 256x224 at 60Hz, monitor rotated 90 degrees CCW |
| Color overlay | Red strip y 32-63 (saucer row), green strip y 184-239 (shields, cannon) plus the left part of the bottom row (spare cannons), white elsewhere | CA index page: "player's area is green and the flying saucer line is red"; exact strip edges are approximate |
| Rack | 5 rows x 11 aliens, 16 px apart both ways; rows 0-1 octopus 10 pts, rows 2-3 crab 20 pts, row 4 squid 30 pts | CA-Code InitAliens 01C0 (55 aliens), GetAlienCoords 017A (+16 per row/col), AlienScores 1DA0 |
| One alien per frame | Cursor moves to the next live alien each frame; after the last one the reference alien moves. Fewer aliens = faster march | CA-Code CursorNextAlien 0141, MoveRefAlien 01A1, DrawAlien 0100 |
| Rack pause while an alien explodes | 16 frames | CA-Code 152C (expAlienTimer = 0x10), DrawAlien 0105 |
| Rack freeze while cannon explodes | Cursor does not advance when playerOK = 0 | CA-Code 0141 |
| Step size | 2 px right, 2 px left, drop 8 px at an edge (drop step also takes the new direction's 2 px) | CA-Code RackBump 1597, AddDelta 01D9, RAM mirror 1B00 (rackDownDelta F8) |
| Last alien quirk | Right step becomes 3 px when only one alien is left (set at the left-edge bounce) | CA-Code 18F1 |
| Edge detection | Right edge at x 213, left edge at x 9 (lit alien pixels) | CA-Code RackBump 159E (3EA4) and 15B7 (2524) |
| Rack start | First wave Yr 0x78, then 0x60, 0x50, 0x48, 0x48, 0x48, 0x40, 0x40, 0x40, then cycles back to 0x60 | CA-Code AlienStartTable 1DA3 and 0A09 (rack count 1-8) |
| Invasion | Any live alien with Yr below 0x28 kills the cannon and ends the game | CA-Code 016A |
| Cannon | Starts at x 16, moves 1 px per frame, limits x 16 to 185 | CA-Code MovePlayerRight 0382 (D9), MovePlayerLeft 038F (30), RAM mirror 1B10 |
| Player shot | One at a time, 4 px per frame, starts at Yr 0x28, needs a fresh press; misses explode at Yr 0xD8 | CA-Code 1B20 mirror (delta 4), PlayerShotHit 14E4 |
| Alien shots | Rolling (targets the cannon column), plunger (column table entries 0-15, not fired with one alien left), squiggly (entries 6-20). Each runs every 3rd frame | CA-Code GameObj2 0476, GameObj3 04B6, GameObj4 0682, ColFireTable 1D00, 061B |
| Column fire table | 1,7,1,1,1,4,11,1,6,3,1,1,11,9,2,8,2,11,4,7,10 | CA-Code ColFireTable 1D00 |
| Alien shot speed | 4 px per move, 5 px when fewer than 9 aliens | CA-Code SpeedShots 08D8, mirror 1B7E (FC) |
| Reload rate | Score up to 0299: 0x30 steps, up to 1099: 0x10, up to 2099: 0x0B, up to 3099: 0x08, above: 0x07 | CA-Code ShotReloadRate 1AA1 / 1CB8, AShotReloadRate 170E, HandleAlienShot 057C |
| Alien shot explosion | 4 moves | CA-Code 1B30 mirror (blow count 4) |
| Alien fire delay | 0x30 frames at wave start and after a death | CA-Code 02A1, mirror 1B6A |
| Saucer | Timer 0x600 frames (25.6 s) once the rack is below Yr 0x78, needs 8 or more aliens, waits for the squiggly shot, 2 px per move every 3rd frame, row Yr 0xD0 (y 40). Direction from shot count parity | CA-Code TimeToSaucer 0913, GameObj4 069E, 0462 |
| Saucer score | Table 100,50,50,100,150,100,100,50,300,100,100,100,50,150,100; pointer advances on every player shot and wraps after 15, so the 8th shot, the 23rd, and every 15th after score 300 | CA-Code SaucerScrTab 1D54, 0447 (wrap bug noted on that page) |
| Saucer hit | Explosion then score after 7 moves, cleared after 32 moves | CA-Code 06D6 to 0707 |
| Shields | 4 shields 22x16 at x 32, 77, 122, 167, y 192; shot explosions erase pixels; aliens wipe the shields they pass through | CA-Code DrawShield 01F8, CopyShields 0224 (2806), sprite draw routines |
| Bottom line | 1 px line at y 239; alien shot explosions can chip it | CA-Code DrawBottomLine 01CF |
| Lives | 3, extra cannon at 1500 (default DIP) | CA-Code 08D3, 093D |
| March sound | 4 notes, timer from alien count table (0x32..0x01 aliens to 0x34..0x05 frames) | CA-Code TimeFleetSound 1740, FleetDelayExShip 1775, tables 1A11 and 1A21 |
| Text print delay | 7 frames per letter in the attract screens | CA-Code PrintMessageDel 0A99 |
| Attract order | PLAY / SPACE INVADERS, score advance table, alien fixes the upside-down Y (every other loop), demo game, INSERT COIN with the extra C shot away (every other loop) | CA-Code splash 0AEA to 0BE5 |

## House additions (not in the 1978 game)

- Top 5 high score table with 3 initials, saved in localStorage so it survives a reload.
- Start with Enter, Space or a tap instead of a coin. The coin screen text says how.
- Phone buttons: left and right at bottom-left, fire and start at bottom-right.

## Known approximations

- Sprite pixels and the sound waveforms are hand-made to match the look and sound, not copied.
- The demo game uses its own movement pattern.
- One player only (no 2 player alternation).
- The overlay strip edges are close to the cabinet but not measured from a real overlay.
