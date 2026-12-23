# Lanternturn

A small puzzle game for a phone. The roads fell apart, and Pim, a robot, wants to light the lanterns. The player turns the world with one finger until the pieces meet on the screen. The rule is the same as in [Lanternfold](../lanternfold): **if two floors look connected, they are connected**.

**[Play it](https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/t3/lanternturn-find-the-view/examples/lanternturn/live.html)**, best on a phone.

- **Swipe** to look from another side. Close to the right view, the picture goes there by itself.
- **Tap** a place to go there.
- **Drag** a wheel to turn a boat, or a lift to pull it up and down. Pim can ride on both.
- **The lamp** shows the next move. It also comes when nobody plays for a while.

```sh
pnpm install
pnpm dev
```

The game has no server and no files to load. Progress stays in `localStorage`. The texts are in English and Russian.

## Seven levels

| Level            | Idea                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| One look         | One view makes the whole road.                                         |
| Two looks        | The road needs two views, one after the other.                         |
| Higher!          | From below the island is too steep. A lift changes which views exist.  |
| The ferry        | A boat takes Pim in through one view and lets Pim out through another. |
| Behind the tower | A tower hides the road. Down, it opens the view; up, it carries Pim.   |
| Two friends      | A boat and a lift can meet only when both are in the right place.      |
| Around the world | All of this, with four views.                                          |

## How it works

The camera is parallel. So two open ends of a path land on the same place of the screen in **exactly one direction**: along the line between them. Nobody has to try all angles. [`src/views.ts`](src/views.ts) takes every pair of ends, gets that direction, and checks that nothing hides the two floors. The result is the complete list of views for one pose of the parts.

- **Only ends can join.** They have a gate, and every other side has a low wall. So a floor that only lies behind another one never looks like a way.
- **The pull.** The picture holds some degrees around a view and pulls a little before that. Long gaps need a better aim, but it is never a hunt for a pixel.
- **The model.** A level is the pose of the parts, the direction of the camera and the place of Pim. Everything else is computed:

```ts
const scene = computed(() => scenes(state())) // views that exist for this pose
const seen = computed(() => pull(look(), scene().views)) // what the camera shows
const graph = computed(() => scene().graphs[seen().view] ?? scene().still) // where Pim can go
```

The engine, the robot, the sounds and the menus come from [Lanternfold](../lanternfold). Only what is new for free views lives here.

## Tests

```sh
pnpm test            # the rules of every level
pnpm dev --port 5299 # then, in another terminal:
pnpm test:play       # real touches, clumsy fingers, and finished pictures from all sides
```

[`test/rules.ts`](test/rules.ts) searches everything a player can do. It fails when a level works without a view or without one of its parts, when somebody can get stuck, when a joint exists that the level does not name, when a floor is half hidden at a joint, or when a part cuts into something on its way.

## The public link

The link above always opens the newest tested version. [`live.html`](live.html) names the commit that starts. After a change: push it, open the link with `#commit=` and the new commit at the end, play, and then write this commit into `tested` in `live.html`.

## A new level

A level is a file in [`src/levels`](src/levels). Give it the paths, the open ends and an empty `wanted` list, and run `pnpm test`. The test prints every joint that exists, and the shortest solution.
