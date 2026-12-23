# Winkwater: the design

A puzzle game for a phone, for a child of about six. The player turns a garden in the sky with one finger. What touches in the picture is joined.

Two designers worked on this independently (A and B). One critic for each design judged it, first from the pictures alone, then with the text. This document is the combined result. The base is design A. All statements about children are guesses until a child has played.

The screen shows the name of the game and icons. It shows no other text.

## Lore

1. Wink is a watering can with one eye, and what touches in the picture touches for Wink.
2. All gardens were once one large flower, and dandelions carried its pieces into the sky.
3. The pieces are dry now, and their buds are closed and wait.
4. Wink waters each garden: it turns green, the dandelion lets go, and a small cloud leads to the next garden.
5. At the end the player turns the sky once more, and from one side the ten gardens are one flower again.

## Rules of the world

1. **What touches in the picture is joined,** for feet, for water and for the two halves of a butterfly.
2. **Water makes things grow, and grown things stay.** Nothing that has grown can be removed.
3. **Flowers look at the player.** The light comes from the side of the player.

| Object             | Rule                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Cloud              | One cloud. It rains into the spring of the garden, and after the win it leads to the next one  |
| Stone path         | For feet. Flat gates                                                                           |
| Channel            | For water. A bare gutter without stone, round gates. Too narrow for feet                       |
| Bud at a gate      | Wink pours, and it grows to the gate that it touches in the picture                            |
| Pool with a leaf   | Water that arrives lifts the leaf. When the water stops, the leaf sinks slowly                 |
| Cup flower         | Catches water and keeps it. It gives it away when its other side is joined                     |
| Fern               | Drinks once and becomes a floor                                                                |
| Bamboo, lotus      | The finger pulls the bamboo and turns the lotus                                                |
| Orange stripes     | Only on handles that the finger can move. Nothing else has them                                |
| Sunflower          | Turns to the player in quarters. When Wink stands on it, it bends and stays                    |
| Butterfly          | Lives when its halves join. It opens the closed flower in the path, and the petals are a floor |
| Dandelion          | Holds a dry garden. After the win it flies away                                                |
| Bees and ladybirds | Come only into green gardens                                                                   |
| Wind               | The speed of the finger. It bends grass and moves no part                                      |

Dry gardens are pale, not yellow, so orange stays free for the handles.

## Mechanics

| #   | Mechanic                                                      | From | New idea                            | Risk   |
| --- | ------------------------------------------------------------- | ---- | ----------------------------------- | ------ |
| 1   | Stem: a watered bud keeps a joint after the turn              | A    | Store a view                        | Middle |
| 2   | Stream: water runs over joints and lifts Wink                 | A    | Join a way for something else       | Low    |
| 3   | Reflection: the missing wing is in the water                  | A    | The partner is not a real object    | Middle |
| 4   | Cup and fern: water waits while the view changes              | B    | Save now, use later                 | Middle |
| 5   | Butterfly: join a figure, not a road                          | A    | Partly new                          | Low    |
| 6   | Sunflower: the turn moves a part, the weight of Wink stops it | A    | The look is a tool                  | High   |
| 7   | Bamboo and lotus: lift and turn                               | A    | None. They change which views exist | Low    |

Prototypes came first for 1, 4 and 6. Three new players tested them, each one mechanic, from pictures only. They are AI agents, not children.

| Prototype    | Solved    | Hints asked | Understood | Fun    | Decision |
| ------------ | --------- | ----------- | ---------- | ------ | -------- |
| Stem         | 6 actions | 0           | 4 of 5     | 5 of 5 | Stays    |
| Cup and fern | 8 actions | 0           | 5 of 5     | 4 of 5 | Stays    |
| Sunflower    | 8 actions | 0           | 4 of 5     | 5 of 5 | Stays    |

What changed after them: a grown stem is shown from the side for two seconds. A bud that finds no gate reaches out and comes back. The sunflower answers a touch and stands beside Wink. In each garden, both ends stay visible on the way into a view, and a test measures it.

## Levels

| #   | New idea                          | Moment                                                    |
| --- | --------------------------------- | --------------------------------------------------------- |
| 1   | What touches in the picture joins | Two islands are one, and after the win they are apart     |
| 2   | Stem                              | The turn after the pouring: a small bud is a long bridge  |
| 3   | Stream                            | The water rises under Wink                                |
| 4   | Bamboo                            | Wink rides up through the picture                         |
| 5   | Cup and fern                      | The cup carries its water into another view               |
| 6   | A stem and a joint in one stream  | The water runs over three islands                         |
| 7   | Sunflower                         | It looks at the player                                    |
| 8   | Butterfly of two halves           | Two halves become one living animal                       |
| 9   | Reflection                        | A wing leaves the water                                   |
| 10  | The order: lift, grow, join       | The largest flower opens, then ten gardens are one flower |

## What the critics changed

| Problem                                                        | Repair                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Start views hide Wink or the first gates                       | A test: in the start view Wink, the goal and the first pair are visible                                  |
| A water drop as the help button looks like "pour"              | The help button is a hand. It also comes after repeated wrong tries                                      |
| A wrong try gets no clear answer                               | Each wrong try shows what is missing: the drop falls beside the gate, the wrong wing shows its pale back |
| Feet and water ways look the same                              | Different material, width and gate shape                                                                 |
| A tap on the root removes the bridge                           | Removed. Stems stay                                                                                      |
| The finale is made of ten equal pieces, and its stem has a gap | Each piece keeps the landmark of its garden. The stem is closed. Wink stands on it                       |
| Wink only watches                                              | Wink walks in every level and pours at the end of each                                                   |

## Checks for the picture

1. Water falls only where the player can use it: from an open gate of the puzzle. No waterfall for decoration.
2. On a phone of 320 pixels, the way that Wink can walk is clear in each view, also next to the large flower and the leaf on the pool.
3. Readability is judged in the dry state. The player looks at it most of the time.
4. The finale is a puzzle. The player turns the sky, and the camera does not help.

## Refused

| Idea                                    | From | Reason                                                                                                |
| --------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| Snail that moves when a house hides it  | A    | Action, cause and answer are all invisible. A chance solution is likely                               |
| Tap a stem to roll it up                | A    | A child who wants to cross removes the bridge                                                         |
| Empty can as the answer to a wrong try  | A    | It says "no water", but the direction is wrong                                                        |
| Hanging pots as the world               | B    | The big pots hide joints, and the ways are too short for walking                                      |
| Reflection in the eye as an explanation | B    | A cut of a film does not explain it. Playing does                                                     |
| Spring that sinks under a full cup      | B    | Its steps are the same as those of the cup alone. The leaf on the pool already shows weight and water |
| Arm with one lip                        | B    | The first natural tap turns it the wrong way, and the lotus already turns                             |
| Two rings at the same time, as a level  | B    | The views are too close to each other. Level 6 joins two gaps in one stream                           |
| Eight small clouds as a counter         | B    | Two kinds of clouds. The green gardens in the menu show the progress                                  |
