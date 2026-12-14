# Counterform

When a team switches from a 4-4-2 to a 4-2-3-1, who drops into midfield? Counterform maps the same eleven players into the new shape, animates the move and highlights each role a coach needs to review.

![Counterform formation lab showing eleven players, their movement paths and a list of changed roles](docs/walkthrough.png)

This standalone edition adapts the formation catalog and assignment engine from Soccer Counter. It uses a synthetic squad and local proposals. There are no API keys, model calls, tracking feeds or account requirements.

## Run the demo

From the repository root, serve the files over HTTP with Python 3.9 or newer.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local formation lab](http://127.0.0.1:8000/) in a modern browser. The application uses native JavaScript modules. No package installation or build step is needed.

1. Select **Replay** to see the starting lineup reorganize. Drag the timeline to inspect individual moves.
2. In the default example, follow number 10 from left striker (LS) to central attacking midfielder (CAM). Six players change role labels. Number 1 stays in goal.
3. Change the target to **3-5-2** or swap the two shapes. The solver recomputes the assignment for the entire lineup.
4. Select **Test a duplicate role**. The proposed lineup now repeats a slot. The validator explains the rejection and keeps the last valid board visible. Select **Restore valid proposal** to retry.

## How it works

| Stage | Responsibility |
| --- | --- |
| [Formation catalog](formations.mjs) | Defines 20 shapes with normalized pitch coordinates, named slots and playing units. |
| [Proposal validation](engine.mjs) | Accepts only a recognized formation and its 11 distinct role labels. The catalog supplies all coordinates. |
| [Assignment](engine.mjs) | Finds a minimum-cost one-to-one mapping while keeping the goalkeeper in goal. |
| [Playback](app.mjs) | Interpolates coordinates by player number and displays the role changes. Only a successful plan replaces the current one. |

The solver combines movement distance with penalties for changing roles, crossing units and moving into central defense. An outfield player cannot take the goalkeeper slot. Role continuity is a preference. A legal lineup is a requirement.

Picking the nearest player for the first opening can strand another player far from their only reasonable destination. The solver tries the remaining choices and remembers the best result for each subset of assigned players. With 11 players, there are at most 2,048 subsets. Runtime scales as O(n × 2ⁿ) and memory as O(2ⁿ) for this fixed-size assignment problem.

### Example proposal

A recommendation service could send this object to `plan('4-4-2', proposal)`. The demo constructs it locally. It rejects extra fields, including attempts to override coordinates.

```json
{
  "formation": "4-2-3-1",
  "slots": ["GK", "LB", "LCB", "RCB", "RB", "LDM", "RDM", "LAM", "CAM", "RAM", "ST"]
}
```

## Verify the engine

Run the tests with Node.js 20 or newer.

```sh
node --test engine.test.mjs
```

The [seven tests](engine.test.mjs) cover all 400 ordered formation pairs, a case where the nearest-player strategy loses, malformed proposals, invalid lineups and playback boundaries. They exercise the domain layer independently of the browser.

## What still needs human judgment

A valid assignment establishes that every slot has a player. It cannot establish each player's skill, fitness or eligibility. The diagram uses illustrative coordinates and straight-line movement, so intermediate paths can cross. The output helps a coach review a proposed shape. It makes no predictions about match results.
