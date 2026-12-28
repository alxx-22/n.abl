# Table football

A 3D football table with moulded plastic players who look slightly worried, filmed like a real match. Our second look with depth, light and a real camera, and the first one built
entirely in code.

## How it is made

- **Everything is a model** in `world.js`: the table, the rods, the players, the managers, the trophy, the desert, the doorway. No photos, no downloads.
- **A virtual camera** moves like a match camera: low, behind a shoulder, from above for tactics.
- **Fast things blur.** Each fast frame is five to nine exposures laid on top of each other.
- **The crowd is out of focus.** It is dots, and it only has to feel full.
- **Faces do very little:** two eyes, two eyebrows, one mouth. Six expressions are enough.
- **The caption shows each word only when it is said.** On a joke, a caption that is all there from the start gives it away.

## Why it works

Everyone has played it, and the players can't move their arms, so nothing they do can help. Two teams in the same shirt are funny before anybody says a word.

## Watch out for

- **Plain shirts.** No badge, sponsor or real kit, and nobody who looks like a real player.
- **Lift the action.** The bottom third is captions and Instagram's buttons, so the camera is shifted up in every shot.
- **Off the rods when they need to be.** For a walk, a spin or a row, use `loose()`: the same player, standing on his own feet.
- **Show who the shot is about.** For a goal, hide every rod except the two that matter.
- **Light the face.** With the lamp behind them, the players' faces go dark.
- **White paper near the camera flashes.** Keep it low and off-white, and run the flash check.
- **Render it in four separate commands:** six minutes instead of 25. The README has the line.

**The code:** `marketing/reel-lab/united-v-united/`
