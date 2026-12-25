# Word Isles roadmap

A goal under **Decided** comes from a ruling or from this repository's own documents. Goals are in order. A goal added
later under **Proposed** comes after them, and the owner may strike it. Check what is already live before you plan,
because this page says where the product is going and not what is built. Each task should change something a user can
see, do or rely on.

**How far to go:** on 2026-12-24 the owner asked for better graphics, look, feel, interface and gameplay, and left the
choices to whoever plans and builds. So a better-looking or more enjoyable round is reason enough for a task. Judge
from the round as a player sees it: is it clear what to do, does it look good, is it fun, where would I stop? A play
report, where there is one, has pictures of it. Plan one or two tasks at a time, the ones a player gains most from,
and leave a goal alone once it is reached. If every goal here is reached, plan nothing.

**Who it is for:** someone with two minutes and a phone who likes word games and wants a reason to come back tomorrow.

## Decided

1. **One puzzle that everyone shares.** All players get the same board at the same moment, and one daily puzzle with a
   streak brings them back. The daily puzzle is played once a day. The streak, best score and each day's result
   stay on the device. Past days can be played too, once each, and do not change the streak.
   Random boards are open at any time. The hourly puzzle is played once as well: no reset during its round, and its clock
   does not stop if the player leaves. Every board keeps its letters hidden until the clock starts (owner, 2026-12-24).
2. **A round that feels fair.** Real words are accepted and nonsense is not, every goal can be reached on its board, the
   results show the word that scored most, and each leaderboard ranks scores from its own period.
3. **Learned in the first round.** A new player understands how islands connect and scores a word without help, by touch,
   keyboard or screen reader. The first board loads fast on a phone.
4. **See what you missed.** After a round, show long words that the board held, familiar ones first (owner,
   2026-12-24; built that day, do not redo it).
5. **A result worth sharing.** The daily result shares as a short picture of the round that does not give the words away.
6. **Every moment feels like something.** A scored word, a long word, a goal reached, the last seconds and the end of the
   round each have their own look and sound, and a longer word feels bigger than a short one. No message covers a letter, the
   clock or a goal. Players who asked for less motion or no sound still see everything that happened. The swipe is
   built; do not redo it. The look of the board follows "How the board looks" below.
7. **Rounds that differ.** The three goals of a round come in more kinds than word length and a first, last or contained
   letter, so that two rounds ask for different thinking. A goal of a new kind is worth the same points and can always be
   reached on its board.
8. **Your own story.** A player sees how a round compares with their own earlier rounds, such as a longest word, a best score
   or the days they played. These records are new entries beside the saved games. They stay on the
   device, and what is saved today keeps its entries and its format.
9. **A clear first screen.** It shows at a glance which puzzles are still open, which are done and how they went, and what to
   play next, on a phone without scrolling.

## How the board looks

The owner turned down the redraw of pull request 232 on 2026-12-25: every island looked the same, and all of them glowed.
The owner then asked for a basic look close to the first one, and for other looks as themes that players unlock by playing.
A task that changes the board keeps to this, and its pictures are looked at on a phone.

- **The basic look is the default.** Green islands with uneven shores, a rim of sand and small palms, on a calm sea with
  long waves (`components/island-art.ts`). Every island of a board has a coast of its own.
- **No glow in the basic look.** No halo, blur or soft light around an island. Shapes are flat, with clear edges.
- **A mark means something.** Only an island that is picked, can come next or was refused has a line around it. A theme
  colours its shores as land, inside the coast, and never as a line.
  The rings of a scored word are thin and short, and the letters stay readable under them.
- **The letter comes first.** It is the clearest thing on its island, and nothing covers it.
- **Other looks are themes.** `lib/services/themes.ts` lists them, with the rounds that unlock each one, and
  `components/board-themes.ts` says how each looks. Landmark islands, neon, and seasons and holidays are themes to unlock,
  never the default. A theme changes only the look: letters, links, goals and scores stay the same, and every theme is as
  easy to read as the basic one. What is unlocked and which theme is chosen are saved on the device only. A Claude Code
  session builds these themes by hand; do not plan tasks for them.

## Always true

- One daily puzzle for everyone, and no second try at a board once its answers were shown.
- A change to boards or goals starts with puzzles of a later date. A puzzle that someone may have played never changes.
- What a player did is saved on the device only. The shared leaderboard, and the round claim
  that its scores need, are the one exception.

## Not now

- Accounts, or player data on a server beyond the shared leaderboard.
- A change to scoring or to saved progress, or typing whole words on a keyboard. The owner decides those. New records
  beside the saved games, as in goal 8, are not a change to saved progress.
- Paid services. The leaderboard stays on its free store.
