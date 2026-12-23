import { context } from '@reatom/core'
import { afterEach, expect, test, vi } from 'vitest'
import { solve } from './logic/game'
import { levels } from './levels'
import { reatomApp, reatomGame } from './model'

const named = (name: string) => levels.find((level) => level.name === name)!

test('undo cancels an active walk, then removes one committed move at a time', () => {
  context.start().run(() => {
    const game = reatomGame(named('Drawer'))
    const start = game.state()
    game.move('drawer')
    game.finishMotion(game.motion()!.id)
    const joined = game.state()
    game.walk(game.level.goal)
    const walk = game.motion()!
    game.move('drawer')
    expect(game.motion()).toBe(walk)
    game.undo()
    game.finishMotion(walk.id)
    expect(game.state()).toBe(joined)
    game.walk(game.level.goal)
    game.finishMotion(game.motion()!.id)
    expect(game.complete()).toBe(true)
    game.undo()
    expect(game.state()).toBe(joined)
    game.undo()
    game.undo()
    expect(game.state()).toBe(start)
  })
})

test('undo cancels a held drag before undoing the preceding walk', () => {
  context.start().run(() => {
    const game = reatomGame(named('Drawer'))
    const start = game.state()
    game.walk(1)
    game.finishMotion(game.motion()!.id)
    const walked = game.state()
    game.drag.set('drawer')
    game.undo()
    expect(game.drag()).toBeNull()
    expect(game.state()).toBe(walked)
    game.undo()
    expect(game.state()).toBe(start)
  })
})

test('reset and level changes release the held part', () => {
  context.start().run(() => {
    const app = reatomApp(levels)
    app.play(0)
    const game = app.game()
    game.drag.set('drawer')
    game.reset()
    expect(game.drag()).toBeNull()
    game.drag.set('drawer')
    app.completed.set(1)
    app.play(1)
    expect(app.game().level).toBe(levels[1])
    expect(game.drag()).toBeNull()
    expect(app.game().drag()).toBeNull()
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('replay all shortest solutions with public actions, hints and progression', () => {
  context.start().run(() => {
    const app = reatomApp(levels)
    app.play()
    for (const [i, level] of levels.entries()) {
      const game = app.game()
      expect(app.index()).toBe(i)
      expect(game.level).toBe(level)
      for (const c of solve(level).witness!) {
        game.showHint()
        const hint = game.hint()!
        expect(hint.command).toEqual(c)
        if ('walk' in hint.command) game.walk(hint.command.walk)
        else game.move(hint.command.move)
        const motion = game.motion()!
        expect(motion.from).toBe(game.state())
        expect(motion.route).toEqual(hint.route)
        expect(game.hint()).toBeNull()
        game.finishMotion(motion.id)
      }
      expect(game.complete()).toBe(true)
      expect(app.completed()).toBe(i + 1)
      app.next()
    }
    expect(app.screen()).toBe('finale')
    app.home()
    expect(app.game().level).toBe(levels[0])
  })
})

for (const [i, level] of levels.entries()) {
  test(
    level.name + ' hints lead to the goal from every reachable state',
    () => {
      context.start().run(() => {
        const game = reatomGame(level)
        const solution = solve(level)
        const seen = new Set<string>()
        function visit() {
          const state = game.state()
          const key = JSON.stringify(state)
          if (seen.has(key)) return
          seen.add(key)
          let next = state
          for (let n = 0; next.robot !== level.goal; n++) {
            if (n >= solution.reached) throw Error('Hint cycle at ' + key)
            next = solution.hint(next)!.after
          }
          const step = solution.hint(state)
          if (step) {
            game.showHint()
            expect(game.hint()?.command).toEqual(step.command)
            if ('move' in step.command) game.move(step.command.move)
            else game.walk(step.command.walk)
            expect(game.hint()).toBeNull()
            game.finishMotion(game.motion()!.id)
            expect(game.state()).toEqual(step.after)
            game.undo()
          }
          for (const { command, after } of game.moves()) {
            if (seen.has(JSON.stringify(after))) continue
            if ('walk' in command) game.walk(command.walk)
            else game.move(command.move, command.delta)
            game.finishMotion(game.motion()!.id)
            visit()
            game.undo()
          }
        }
        visit()
        expect(seen.size).toBe(solution.reached)
      })
    },
  )

  test(
    level.name + ' cancels walks across reset, undo and replay',
    async () => {
      const data = new Map<string, string>()
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => data.get(key),
        setItem: (key: string, value: string) => data.set(key, value),
      })
      context.start().run(() => {
        const app = reatomApp(levels)
        app.completed.set(i)
        app.sound.set(false)
      })
      await Promise.resolve()
      context.start().run(() => {
        const app = reatomApp(levels)
        app.play()
        const old = app.game()
        const destination = old.scene().edges[level.start][0].to
        expect(old.level).toBe(level)
        expect(app.sound()).toBe(false)
        old.walk(destination)
        const id = old.motion()!.id
        old.reset()
        old.walk(destination)
        const second = old.motion()!.id
        old.finishMotion(id)
        expect(old.motion()?.id).toBe(second)
        old.undo()
        old.finishMotion(second)
        expect(old.state().robot).toBe(level.start)
        old.walk(destination)
        const third = old.motion()!.id
        app.openLevels()
        app.play(i)
        const game = app.game()
        expect(game).not.toBe(old)
        game.walk(destination)
        old.finishMotion(third)
        game.finishMotion(third)
        expect(old.motion()).toBeNull()
        expect(game.motion()).not.toBeNull()
        expect(game.state().robot).toBe(level.start)
      })
    },
  )
}

test('tap direction wraps or reverses at the stops', () => {
  context.start().run(() => {
    const level = named('Valve')
    const valve = reatomGame({
      ...level,
      mechanisms: [
        { ...level.mechanisms[0], wrap: true, detents: [0, 1, 2, 3], start: 3 },
      ],
    })
    valve.move('valve')
    expect(valve.motion()!.after.poses).toEqual([0])
    const garden = reatomGame(named('The flat way up'))
    for (const pose of [1, 0, 1, 2]) {
      garden.move('drawer')
      garden.finishMotion(garden.motion()!.id)
      expect(garden.state().poses[1]).toBe(pose)
    }
  })
})

test('unreachable walks and disabled controls report feedback', () => {
  context.start().run(() => {
    const game = reatomGame(named('Always up'))
    game.walk(game.level.goal)
    expect(game.feedback()?.kind).toBe('unreachable')
    expect(game.enabled().size).toBe(0)
    game.move('crank')
    expect(game.feedback()?.kind).toBe('refused')
    game.walk(game.level.mechanisms[0].pad!)
    expect(game.feedback()).toBeNull()
    game.finishMotion(game.motion()!.id)
    expect(game.enabled().has('crank')).toBe(true)
  })
})

function completeFirst() {
  const app = reatomApp(levels)
  app.play()
  app.sound.set(false)
  const game = app.game()
  for (const command of solve(game.level).witness!) {
    if ('walk' in command) game.walk(command.walk)
    else game.move(command.move, command.delta)
    game.finishMotion(game.motion()!.id)
  }
  expect(app.completed()).toBe(1)
  expect(app.sound()).toBe(false)
}

test('reload restores completed count and mute, rejects invalid data', async () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
  })
  context.start().run(completeFirst)
  await Promise.resolve() // Flush Reatom change hooks before a reload.
  context.start().run(() => {
    const app = reatomApp(levels)
    expect(app.sound()).toBe(false)
    app.play()
    expect(app.index()).toBe(1)
  })
  for (const raw of [String(levels.length + 1), '-1', '1.5', '"false"', '{']) {
    for (const key of data.keys()) data.set(key, raw)
    context.start().run(() => {
      const app = reatomApp(levels)
      expect(app.sound()).toBe(true)
      expect(app.completed()).toBe(0)
    })
  }
})

test('blocked storage keeps progress and mute in memory', async () => {
  const fail = () => {
    throw Error('Storage disabled')
  }
  vi.stubGlobal('localStorage', { getItem: fail, setItem: fail })
  context.start().run(completeFirst)
  await Promise.resolve()
})

test('an explicit drag overrides the drawer hint and undo restores normal taps', () => {
  context.start().run(() => {
    const level = named('Drawer')
    const game = reatomGame({
      ...level,
      mechanisms: [{ ...level.mechanisms[0], detents: [0, 2, 3] }],
    })
    game.showHint()
    expect(game.hint()?.command).toEqual({ move: 'drawer', delta: -1 })
    game.move('drawer', 1)
    expect(game.motion()?.after.poses).toEqual([2])
    expect(game.hint()).toBeNull()
    game.undo()
    game.move('drawer')
    expect(game.motion()?.after.poses).toEqual([2])
  })
})
