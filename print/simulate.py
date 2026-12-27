"""How many of the 33 presents are still wrapped when the timer of round 2 goes off? Current rules, 11 players."""
import random

PLAYERS = 11


def play(turns, rng):
    wrapped, opened = [0] * PLAYERS, [0] * PLAYERS

    def open_one(player):
        if wrapped[player]:
            wrapped[player] -= 1
            opened[player] += 1
            return
        others = [i for i in range(PLAYERS) if wrapped[i]]
        if others:
            other = rng.choice(others)
            wrapped[other] -= 1
            opened[other] += 1

    # round 1: until the middle is empty
    middle, player = 33, 0
    while middle:
        throw = rng.randint(1, 6)
        if throw == 3:
            other = rng.randrange(PLAYERS)
            wrapped[player], wrapped[other] = wrapped[other], wrapped[player]
            opened[player], opened[other] = opened[other], opened[player]
        elif throw == 4:
            fewest = min(range(PLAYERS), key=lambda i: wrapped[i] + opened[i])
            wrapped[fewest] += 1
            middle -= 1
        elif throw == 5:
            wrapped[player] += 1
            middle -= 1
        elif throw == 6:
            opened[player] += 1
            middle -= 1
        player = (player + 1) % PLAYERS

    # round 2: a swapped present that is still wrapped gets opened
    for _ in range(turns):
        throw = rng.randint(1, 6)
        if throw == 2:
            open_one(player)
        elif throw == 3 and sum(wrapped):
            if rng.random() < .5:
                open_one(player)
        elif throw == 4 and rng.random() < .5:
            open_one(player)
        player = (player + 1) % PLAYERS
    return sum(wrapped)


rng = random.Random(1)
for seconds in (35, 45, 60):
    turns = 30 * 60 // seconds
    left = sorted(play(turns, rng) for _ in range(20000))
    print(f'{seconds} s per turn, {turns} turns: {sum(left) / len(left):.1f} still wrapped on average, '
          f'usually {left[2000]} to {left[18000]}, everything open in {100 * left.count(0) / len(left):.0f}%')
