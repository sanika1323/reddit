# No One Gets Out

*"Unless someone answers."*

A third-person psychological horror game that runs inside a Reddit post (Devvit Web).

At midnight your phone rings: **"Sister · unknown number."** A little girl asks you to come over and play. You walk into Blackwell Estate with a flashlight, and you have **10 minutes** to reach her. The house is not just a place to explore. It is trying to keep you.

## How to play

| Action | Desktop | Phone |
|---|---|---|
| Walk forward / back | W / S | Left thumb up / down |
| Turn | A / D, arrow keys, or drag the mouse | Left thumb sideways, or right thumb |
| Run | Shift | Push the left stick to its edge |
| Tilt the view | Drag the mouse up / down | Right thumb up / down |
| Use / inspect / answer | E or click | Tap the object, or the Use button |
| Pause | Esc or the pause button | Pause button |

## The night

1. **The staircase and the passage.** The house reacts as you move: blackouts, footsteps behind you, whispers, a shadow at the top of the stairs, the girl for half a second.
2. **Don't let her move.** Red light, green light against the ghost at the end of the passage. Walk while she looks away, freeze when she turns. **Caught twice and you never leave.**
3. **The Forgotten Maze.** Five of her things hide a letter: look at each one up close to search it. Her toys lie on the floor. **Step on one and the house takes you.**
4. **Her little box.** Unscramble the five letters into the word that opens her chest. **A new word every game** (650+ words).
5. **Remember me.** Watch her toys stop in order, then click them back in that order. **Three mistakes and she keeps you.**
6. **The Last Connection.** In her bedroom, rewire her broken telephone using the terminal markings, the faded diagram inside the casing and the repairman's note on her nightstand. **Two tries.**
7. **Answer her call** and find out what happened to her.

Every way to lose ends the same way: the lights die, a bolt slides shut, and you are **trapped**.

## Replay and Reddit

- **Leaderboard:** your fastest escape is saved under your Reddit username (top 10 on the end screen and the title screen).
- **Coins and rating:** escape faster to earn more coins (100–1,000) and a rating from S to C. Your coins add up across runs.
- **Every run is different:** a new word, new letter hiding places and a new maze layout each time.

## Built with

Devvit Web · React 19 · three.js (React Three Fiber, drei, postprocessing) · TypeScript · Vite · Hono · Redis (Devvit) · Web Audio API (all sound effects are synthesised live in the browser).

## Testing notes for judges

- Open the post and tap **Answer the call**. Choose **New Game** on the title screen; **Continue** resumes your furthest stage.
- Sound on is strongly recommended (headphones best).
- A full run takes about 6–10 minutes.

## Development

```
npm install
npm run dev      # devvit playtest
npx devvit upload
```
