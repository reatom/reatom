# Notes

What we learned while building Lanternturn. The [README](README.md) says how to build on the engine. This file says what went wrong, what is checked, and what is not.

## What new players did not understand

Three players who did not know the game played it from screenshots only. The last one solved all seven levels in 104 gestures, with one hint. None of them was a child, and none used a real phone.

| What they did not understand                                                                                      | What we changed                                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **The camera can also go up and down.** In level 3 the player turned only to the sides, until the hint showed it  | The level opens with the camera sinking from above (`opening`). The level needs exactly this direction |
| **Is the height wrong, or the side?** In level 5 the search for the angle was longer than the puzzle, 25 gestures | From 27° on, a line of light hangs between the two gates. It gets shorter in the right direction       |
| **A tower that cannot go lower did not react**                                                                    | A pull at the end of the way tilts the camera                                                          |
| **Where do I go now?** After the first joint, an early player went on turning                                     | A light runs over the new way, and the hand taps at its end                                            |
| **Join the whole road at once?** An early player tried this in a level that needs two views                       | Now it is the idea of level 1. Level 2 then needs two views                                            |
| **How do I turn the boat?**                                                                                       | A bent arrow at the wheel, until the first pull                                                        |
| **Where is Pim?** A roof or a tree was in front, at the start of level 6 and after a win                          | The house stands on the other side. After a win the camera looks for a free side                       |
| **The same sentence after every win** lost its effect by level 3                                                  | No text at all. A line of light, the moon, and seven lights at the end                                 |

Still open: Pim behind a building is a pale shape and can seem to stand somewhere else. Two roads that almost touch look walkable, and only the closed gates say no. Level 7 felt like a longer level 6. These repairs were not played by a new player.

## Pictures that lied

| What the player saw                                              | Cause                                                                     | What finds it now                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| A floor behind another one looked like a crossing                | Every side of a path was open                                             | Gates on the ends, low walls on all other sides                           |
| A joint was joined, but a tower covered a part of the floor      | Only the edges were compared                                              | `rules.ts`: a half hidden joint is an error                               |
| Stairs from behind looked like a saw                             | Bare steps                                                                | They have side walls. Only an eye finds this                              |
| The side walls flickered in 92 of 99 pictures                    | Wall and steps at the same depth                                          | `picture.mjs` draws in two orders and compares                            |
| Pim could go while a gap of 11 pixels was open                   | A boat landed near a view, and the way opened before the camera was there | `touch.mjs` measures the gap in every moment when the way is open         |
| Two views 0.19° apart counted as one                             | Tolerance too big. Only in a made-up level                                | Views are equal below 0.001°, and a rule rejects views that are too close |
| In Lanternfold: a pillar in front of the beam that must cover it | A closed impossible figure has no correct order of depth                  | `misdrawn` in `world.ts`, with many points on every side                  |

**What no check finds**

- Two floors that overlap and only _look_ like a way although their gates are closed. The gates help, but only a person can judge it.
- A tree or a roof that covers the side of a path at a joint. The rules know only blocks, and `picture.mjs` reads only the middle of the path, 0.2 tiles to each side.
- A tree or a roof that a moving part cuts into. The rules check the way of a part only against blocks.
- Pim between two floors in the middle of a false step.
- Another graphics card. All pictures come from one computer.

## What the picture check does during a move

- **At rest:** every pose of all parts, all around, at three heights of the camera. Both checks run: same depth and seams.
- **A part on its way:** at 12, 50 and 88 % of every notch, from six sides. Only the check for the same depth.
- **A turn of the camera:** only as single pictures at fixed angles, not as a film. Seams are read only in the exact view, not while the picture is pulled into it.
- `touch.mjs` watches the movement itself: the camera never jumps more than 2.5° in one frame when a part lands in a view.

## Time for a frame

Level 7 at 390×844 with three pixels for each point, in Chromium on an Apple M4 Pro. The processor was slowed down by the browser. The graphics card was not, so this says nothing about the graphics card of a phone. **No real phone was measured.**

| Processor      | `update`, median / 95 % | `render`, median / 95 % | Frame, median / 95 % |
| -------------- | ----------------------- | ----------------------- | -------------------- |
| full speed     | 0.1 / 0.3 ms            | 0.2 / 0.4 ms            | 16.6 / 17.5 ms       |
| 4 times slower | 0.4 / 1.0 ms            | 0.8 / 1.4 ms            | 16.7 / 17.6 ms       |
| 6 times slower | 0.6 / 1.5 ms            | 1.4 / 2.6 ms            | 16.6 / 18.0 ms       |

A turn of the camera and a move of a part cost the same as rest. The most expensive thing is `render`: 37 draw calls and 53,000 triangles. All views of a new pose take 1.2 ms at the slowest setting, once for each pose. A hint takes less than 1 ms. The lights of the finale came later and are not measured.

## What we would do differently

- **`views.ts` has three jobs.** The geometry of joints, the feel of the pull, and the solver should be three files. The visibility of a floor is measured with 49 points. An exact overlap of polygons would be better.
- **`model.ts` waits by asking again** every 30 ms whether parts and camera are at rest. It should wait for the atom.
- **`stage.ts` is too long.** Fingers, camera, parts and robot should be separate. The view and the model also share one flag, `glide`, because a way may open only when the camera has arrived. Plan this from the beginning.
- **Every part with a `mover` can be pulled by a finger.** The engine of Lanternfold knows `auto` parts, but the free views do not use them yet.

## What a new rule touches

**Water that needs a joint**

1. `End` gets a kind, and `allJoints` pairs only ends of the same kind. Otherwise water joins a path.
2. "Where is water" is a `computed` from the graph of the current view: go from the source over all open edges.
3. If the water stops when the view is lost, this is all. If something stays wet, it belongs to the state, and `solveTurns` must apply the rule after every turn, not only after a pull.

**A part that grows**

1. It is a `slide` with `auto: true`. `canMove` already refuses it, but `pick` in `stage.ts` must ignore it too.
2. The model needs one place that sets its value when the rule fires. `placePieces` then moves it on the screen by itself.
3. `solveTurns` needs the same rule as the model. Write it once as a pure function `(state, view) => state` and use it in both. The function `settle` in `world.ts` does this for Lanternfold, but it does not know the view.
4. `statesOf` lists all poses of all parts, also those that can never happen together. Reduce the list to the states that the solver really reaches, or the rules report faults that no player can see.
5. A growing part must not grow into Pim. A pull is refused in this case. A rule cannot be refused, so decide what happens.
