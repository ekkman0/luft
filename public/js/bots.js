// name, rating, style, first move, reply to e4, about, hello, when they win, when they lose, portrait
const T = [
['Josh', 250, 'queen', 'e4', 'e5', 'Learned how the horse moves on Tuesday.', "Hey! Which one's the horse again?", 'Wait, I won? I WON?', 'Good game! I forgot the queen could do that.', 'sky|2|round|fringe,brn|wide|up|button|grin|hoodie,coral|freckles'],
['Mia', 280, 'edges', 'a4', 'a5', 'Moves the pawns at the side first because they look lonely.', "Hi! I'm going to move this little one first.", 'My pawns are so proud right now.', 'You were nice to my pawns. Mostly.', 'rose|1|small|pigtails,red|dot|up|button|smile|overalls,teal|freckles blush'],
['Grandpa Otto', 310, 'pawns', 'e4', 'e5', "Taught the whole family to play. Doesn't remember all the rules.", 'Sit down, sit down. Did you eat?', 'Ha! The old man still has it.', 'My glasses were dirty. Again?', 'moss|1|wide|ring,wht|happy|up|big|smile|vneck,wine|old glasses moustache'],
['Dex', 340, 'queen', 'e4', 'e5', 'Brings the queen out on move two. Every time.', 'Queen time. Queen time. Queen time.', 'Told you. Queen.', "OK so the queen can get trapped. Noted.", 'sun|5|round|flat,blk|dot|one|round|smirk|tee,red|phones,blue'],
['Lena', 370, 'balanced', 'e4', 'e5', 'Plays on the bus. Usually misses her stop.', 'I have about nine minutes. Go!', "Yes! And that was my stop. Oh no.", "I blame the bumpy road.", 'mint|2|heart|lowbun,brn|lash|flat|line|smile|jacket,blue|rings'],
['Pavol', 400, 'grabber', 'e4', 'd5', 'If it can be taken, he takes it.', 'Anything you leave lying around is mine.', 'Took everything. Beautiful.', 'I ate too much.', 'sand|2|wide|buzz,drk|narrow|flat|big|smirk|stripes,navy|stubble'],
['Suki', 430, 'knights', 'Nf3', 'Nf6', 'Will trade a rook to keep a knight.', 'The knights are named Miso and Tofu. Be careful.', 'Miso did that!', 'You took Tofu. I need a minute.', 'coral|2|heart|bob,blk|happy|up|button|smile|tee,cream|streak,pnk'],
['Benji', 460, 'attacker', 'e4', 'e5', 'Checks you whenever possible, for no reason.', 'Check! Sorry, habit.', 'So many checks. One of them had to work.', 'I ran out of checks.', 'plum|4|small|curly,drk|wide|up|round|teeth|hoodie,sun|'],
['Aunt Rosa', 490, 'turtle', 'e3', 'e6', "Never crosses the middle of the board. It's rude.", 'You come to me, dear. I have biscuits.', 'You see? Patience.', 'Well! Straight through the front door.', 'rose|3|round|bun,gry|lash|flat|round|lips|shirt,wine|old glasses rings'],
['Tyrell', 520, 'balanced', 'd4', 'e5', 'Watched one opening video at double speed.', 'I know, like, a third of the London.', 'The video was right!', "The video didn't cover that.", 'stone|6|long|dreads,blk|dot|flat|round|smile|tee,yellow|'],
['Ivana', 550, 'castler', 'e4', 'e5', 'Castles first, asks questions later.', "Give me four moves and I'll be safe.", 'Safe king, happy life.', 'My castle had a hole in it.', 'sky|1|heart|long,bln|lash|up|line|smile|turtle,wine|'],
['Marcus', 580, 'trader', 'e4', 'e5', 'Trades pieces until he understands the position.', 'Want to swap queens? No pressure.', 'Fewer pieces, fewer problems.', 'I traded my way into that.', 'sand|6|square|buzz,blk|sleepy|flat|round|flat|shirt,teal|goatee'],
['Bea', 610, 'pawns', 'f4', 'f5', 'Student. Plays during lectures.', "Shh. I'm in the second row.", 'Learned more here than in the lecture.', 'He asked me a question. I panicked.', 'mint|3|round|curly,brn|side|worry|button|small|overalls,green|pencil'],
['Kofi', 640, 'attacker', 'e4', 'c5', 'Footballer. Sees every game as a counterattack.', 'Kick off!', 'Top corner.', "We go again next week.", 'coral|7|long|flat,blk|dot|flat|round|grin|stripes,red|'],
['Wendy', 670, 'balanced', 'c4', 'e6', 'Runs the bakery. Up since three.', "The bread has twenty minutes. That's plenty.", 'Done, and the loaves are perfect.', 'I smell burning. Not just my position.', 'sun|2|wide|topknot,red|happy|up|round|smile|overalls,cream|blush band,wine'],
['Rafi', 700, 'queen', 'e4', 'e5', 'Knows the four-move checkmate. Only the four-move checkmate.', 'Nothing suspicious about this queen.', 'Four moves! Well, more or less.', 'You knew it. They always know it.', 'plum|4|heart|spiky,blk|narrow|one|sharp|smirk|jacket,ink|'],
['Hana', 730, 'bishops', 'g3', 'g6', 'Puts bishops on long diagonals and waits.', "Take your time. My bishops aren't going anywhere.", 'The long diagonal always pays.', 'You closed the diagonal. Cruel.', 'stone|1|round|bob,blk|dot|flat|line|small|turtle,teal|glasses'],
['Big Steve', 760, 'attacker', 'e4', 'e5', 'Truck driver. Loves the open road and open files.', 'Rolling out.', 'Delivered.', 'Flat tyre. It happens.', 'sky|2|wide|mullet,brn|dot|flat|big|grin|vneck,orange|bigbeard cap,red,navy'],
['Zuzka', 790, 'knights', 'Nc3', 'Nc6', 'Skips maths to play chess. Her teacher is also in this app.', 'If Mr. Novak asks, I was sick.', "Don't tell my teacher!", 'Maybe I should go to maths.', 'rose|1|heart|pony,pnk|wide|one|button|smirk|hoodie,lilac|freckles'],
['Samir', 820, 'grabber', 'e4', 'd5', 'Will grab the poisoned pawn. Knows it is poisoned.', "Free pawn? Don't mind if I do.", 'It was delicious.', 'It was poisoned.', 'moss|4|square|side,blk|dot|thick|big|smile|shirt,orange|moustache'],
['Greta', 850, 'turtle', 'd4', 'e6', 'Builds a wall and dares you to climb it.', 'The wall is finished. Good luck.', 'Nobody gets past the wall.', 'I should have made it thicker.', 'stone|1|square|side,bln|narrow|flat|sharp|flat|turtle,ink|'],
['Tomáš', 880, 'balanced', 'e4', 'c6', 'Plays one game before bed. Then six more.', 'Just one game. I mean it this time.', 'One more?', 'I can\'t go to sleep on that. One more.', 'navy|2|round|fringe,drk|sleepy|flat|line|small|tee,stone|stubble'],
['Nneka', 920, 'attacker', 'e4', 'c5', 'Nurse. Calm until she sees your king.', 'Long shift. I need to attack something.', 'That was very therapeutic.', 'Clean hit. Well done.', 'mint|6|heart|lowbun,blk|lash|up|round|lips|vneck,blue|rings'],
['Viktor', 960, 'trader', 'd4', 'd5', 'Believes every game should end with kings and pawns.', 'Shall we skip to the endgame?', 'The endgame never lies.', 'We should have traded sooner.', 'sand|1|long|ring,gry|sleepy|flat|sharp|flat|suit,grey|old'],
['Chloe', 1000, 'balanced', 'e4', 'e5', 'Reached 1000 last week and has told everyone.', 'Four digits. Did I mention that?', '1001, here I come.', "Don't you dare send me back to 999.", 'coral|1|round|wavy,red|happy|up|button|grin|tee,white|freckles'],
['Idris', 1030, 'pawns', 'd4', 'Nf6', 'Architect. Cares a lot about pawn structure.', 'Good foundations first.', 'Solid work, if I say so myself.', 'The structure failed inspection.', 'sky|5|long|buzz,blk|dot|flat|line|smile|turtle,sand|square beard'],
['Paulina', 1060, 'bishops', 'b3', 'b6', 'Potter. Everything she does is slightly off centre.', "I like it when it's a bit crooked.", 'Out of the kiln in one piece!', 'Cracked. Happens to the best pots.', 'sand|3|heart|topknot,drk|closed|up|line|smile|overalls,brown|rings'],
['Leo', 1090, 'queen', 'e4', 'd5', 'Actor. Every move is a scene.', '(enters, stage left)', 'And... curtain.', 'A tragic ending. I loved it.', 'wine|2|heart|side,bln|side|one|sharp|smirk|suit,plum|scarf'],
['Dorota', 1120, 'castler', 'Nf3', 'e5', 'Accountant. Counts material twice.', "I've already counted the pieces. All 32.", 'The numbers add up.', "There's an error somewhere in my columns.", 'stone|1|long|bob,brn|dot|flat|line|flat|shirt,navy|square'],
['Jamal', 1150, 'attacker', 'e4', 'c5', 'Street chess regular. Slams the clock.', 'Five bucks says I get your king.', 'Next! Who\'s next?', 'OK, OK. You can play.', 'orange|6|square|buzz,blk|narrow|one|big|grin|jacket,red|bucket,ink,ink goatee'],
['Yuki', 1180, 'balanced', 'Nf3', 'Nf6', 'Says sorry before every capture.', 'Hello! Sorry in advance.', 'Sorry! Good game!', "That's all right. Sorry I made it hard.", 'mint|1|round|fringe,blk|happy|worry|button|small|hoodie,mint|blush'],
['Father Anton', 1210, 'bishops', 'e4', 'e5', 'Village priest. Partial to bishops.', 'Peace be with you. Your king is another matter.', 'Forgive me. That was a little too fun.', 'A humbling lesson. Thank you.', 'plum|2|wide|ring,gry|closed|flat|round|smile|turtle,ink|old'],
['Carmen', 1240, 'grabber', 'e4', 'e5', 'Sells vegetables at the market. Always gets the better price.', 'For you? Special price: one pawn.', 'Pleasure doing business.', 'You drove a hard bargain.', 'red|3|round|wavy,blk|lash|one|round|lips|vneck,green|rings band,yellow'],
['Finn', 1270, 'edges', 'h4', 'h5', "Pushes the h-pawn. Won't say why.", 'h4. You heard me.', 'Never doubt the h-pawn.', 'The h-pawn did its best.', 'sky|1|long|mohawk,grn|sleepy|flat|sharp|smirk|jacket,wine|rings'],
['Mr. Novak', 1300, 'balanced', 'd4', 'd5', 'Maths teacher. Knows exactly where Zuzka is.', 'Show your working, please.', 'Full marks to me.', 'Correct. Well reasoned.', 'moss|2|long|side,gry|dot|flat|big|small|vneck,brown|glasses moustache old'],
['Aisha', 1330, 'knights', 'Nf3', 'Nf6', 'Med student. Memorises openings the way she memorises bones.', 'Eleven moves of theory, then we improvise.', 'Textbook.', "That's not in my notes. It is now.", 'rose|4|heart|bald|lash|up|line|smile|jacket,teal|hijab,navy'],
['Gus', 1360, 'attacker', 'f4', 'f5', 'Plays gambits on principle.', "Have a pawn. Have two!", 'Worth every pawn.', 'You just kept taking them. Fair.', 'sun|1|wide|wild,red|wide|up|round|grin|stripes,green|bigbeard'],
['Linh', 1400, 'turtle', 'd4', 'g6', 'Never in a hurry. Never.', "I've made tea. We have time.", 'Slowly, slowly, and then all at once.', 'You broke through. Lovely idea.', 'moss|2|heart|long,blk|closed|flat|line|small|shirt,cream|'],
['Oskar', 1440, 'trader', 'e4', 'c6', "Chess club treasurer. Yes, you still owe dues.", "Before we start: it's twelve euros a year.", "I'll put that in the minutes.", "I'll put that in the minutes. In small letters.", 'grey|1|square|ring,bln|dot|flat|big|flat|shirt,wine|square stubble'],
['Priya', 1480, 'attacker', 'e4', 'c5', 'Software engineer. Refactors your kingside.', 'Deploying on a Friday. Watch this.', 'Shipped.', 'Works on my machine.', 'coral|4|heart|pony,blk|narrow|up|line|smirk|hoodie,ink|phones,teal'],
['Bruno', 1520, 'grabber', 'd4', 'd5', 'Chef. Prepares everything in advance.', 'Tonight we have king, lightly pressed.', 'My compliments to me.', 'Overcooked. Entirely my fault.', 'orange|3|wide|short,blk|happy|thick|big|smile|jacket,cream|curl'],
['Elsa', 1560, 'bishops', 'c4', 'e6', 'Librarian. Has read the book you learned from.', 'Quiet, please.', 'Returned on time and in good condition.', "I'll have to look that one up.", 'plum|1|long|bun,brn|narrow|flat|sharp|small|turtle,moss|glasses pencil'],
['Dmitri', 1600, 'balanced', 'd4', 'Nf6', 'Night-shift guard. Plays the same opening until sunrise.', 'Quiet night. Good for chess.', 'All secure.', 'You got past me.', 'navy|1|square|buzz,gry|sleepy|flat|big|flat|turtle,green|beard beanie,ink,grey'],
['Folake', 1640, 'attacker', 'e4', 'e6', 'Trial lawyer. Objects to your last move.', 'The evidence is against you.', 'I rest my case.', "I'll appeal.", 'sun|6|heart|afro,blk|lash|one|round|lips|suit,wine|rings'],
['Henrik', 1680, 'turtle', 'c4', 'c6', 'Lighthouse keeper. Sees attacks from far away.', 'Fog tonight. I can still see your plan.', 'Safe harbour.', "That one came out of the fog.", 'teal|1|long|short,wht|narrow|flat|big|flat|turtle,cream|bigbeard beanie,navy,navy old'],
['Camila', 1720, 'queen', 'e4', 'c5', 'Tango dancer. Leads.', 'Follow my lead.', 'And hold the pose.', 'You led that one beautifully.', 'wine|3|heart|lowbun,blk|lash|up|sharp|lips|vneck,red|rings'],
['Arjun', 1760, 'knights', 'd4', 'Nf6', 'Twelve years old. Already bored of beating adults.', 'Is this going to take long?', 'You can have a rematch if you want.', 'Whoa. How did you see that?', 'sky|4|small|short,blk|dot|one|button|flat|tee,orange|medal'],
['Sylvie', 1800, 'balanced', 'd4', 'e6', 'Perfumer. Has a nose for weak squares.', 'Something about f7 smells off.', 'Notes of cedar and victory.', 'Mm. A bitter finish.', 'rose|1|long|side,blk|closed|up|sharp|lips|turtle,ink|'],
['Kwame', 1840, 'trader', 'Nf3', 'c5', 'Watchmaker. Everything in its right place.', 'Tick.', 'Tock.', 'You found the loose screw.', 'sand|7|long|bald|narrow|flat|round|small|shirt,brown|goatee glasses'],
['Ingrid', 1880, 'attacker', 'e4', 'e5', 'Ski jumper. Commits fully or not at all.', 'No brakes from here.', 'Clean landing.', 'Too much speed. No regrets.', 'mint|1|square|pony,bln|narrow|angry|line|smirk|jacket,blue|band,red'],
['Mateo', 1930, 'edges', 'b4', 'b5', 'Opens on the wrong side of the board, on purpose.', 'You prepared for e4? Shame.', 'Nobody studies this one.', "So somebody did study it.", 'orange|3|heart|curly,blk|side|one|sharp|smirk|vneck,teal|stubble'],
['Rosalind', 1980, 'bishops', 'Nf3', 'g6', 'Astronomer. Thinks in long lines.', 'I can see quite far tonight.', 'Right on schedule.', 'I missed that one. It was very bright, too.', 'navy|1|heart|wavy,gry|wide|up|line|smile|turtle,plum|glasses old'],
['Captain Reyes', 2030, 'attacker', 'e4', 'c5', 'Retired from the navy. Did not retire from giving orders.', 'All hands. Forward.', 'Target sunk.', 'Permission to speak freely? Excellent game.', 'teal|3|square|buzz,gry|narrow|angry|big|flat|jacket,navy|patch stubble'],
['Noor', 2090, 'balanced', 'd4', 'Nf6', 'Plays simuls against whole schools and wins them all.', "I'm playing thirty others too. Take your time.", 'Next board, please.', 'You were the only one today. Well done.', 'lilac|3|heart|bald|narrow|flat|line|smile|suit,ink|hijab,wine'],
['Aleksander', 2150, 'trader', 'd4', 'd5', 'Has ground down better players than both of us.', "I hope you're not in a rush.", 'Move 74. As planned.', 'You outlasted me. That is rare.', 'stone|1|long|side,brn|sleepy|flat|sharp|flat|suit,navy|'],
['Mei', 2210, 'attacker', 'e4', 'c5', 'Sacrifices first, calculates later. She has always calculated.', 'I may leave some pieces lying around.', 'The pieces were optional.', 'You took them all and lived. Bravo.', 'red|1|heart|bob,blk|narrow|angry|line|smirk|jacket,ink|streak,wht'],
['Old Emil', 2270, 'knights', 'e4', 'e5', 'Beat a world champion once, in 1974. Has the scoresheet.', "Have I shown you the scoresheet?", "I'll put it next to the other one.", 'Now you have a scoresheet too.', 'moss|2|long|wild,wht|narrow|thick|big|small|vneck,grey|old bow,wine'],
['Tatiana', 2330, 'balanced', 'd4', 'e6', 'Ballet at six, chess at seven, no patience since.', 'Posture. Then we play.', 'Precise. As it should be.', 'Good. Again, from the beginning.', 'rose|1|long|bun,blk|narrow|flat|sharp|flat|turtle,ink|rings'],
['Diego', 2390, 'grabber', 'c4', 'c5', 'Poker professional. Chess is where he relaxes.', 'No bluffs here. Unfortunately.', 'I had it the whole time.', 'I should have folded on move twenty.', 'green|3|square|short,drk|dot|flat|sharp|smirk|suit,ink|shades stubble'],
['Amara', 2450, 'attacker', 'e4', 'e6', 'International Master at sixteen. Still has homework.', 'I have an essay due. Quick one?', 'OK, back to the essay.', 'That was way better than the essay.', 'sun|7|round|afro,drk|dot|up|round|grin|hoodie,wine|phones,cream'],
['Lars', 2510, 'turtle', 'c4', 'c6', 'Has drawn more games than most people have played.', 'I offer you a long evening.', 'I almost feel bad.', 'You found the one crack.', 'sky|1|square|short,bln|sleepy|flat|line|flat|turtle,grey|beard'],
['Saoirse', 2570, 'bishops', 'd4', 'g6', 'Plays blindfold for fun. Can hear you hesitate.', "I won't be looking at the board.", 'I saw that coming. So to speak.', 'I did not see that. Ha!', 'plum|1|heart|long,red|closed|flat|line|smile|jacket,green|freckles'],
['Rustam', 2630, 'balanced', 'e4', 'e5', 'Grandmaster. Speaks four languages, none of them during games.', '...', 'Thank you for the game.', 'Very strong. Really.', 'grey|3|square|side,blk|narrow|thick|big|flat|suit,ink|beard'],
['Anneliese', 2690, 'pawns', 'd4', 'd5', 'Endgame composer. One pawn is enough.', 'Every pawn is a promise.', 'The pawn arrives.', 'A perfect study. You should publish it.', 'sand|1|long|lowbun,wht|narrow|flat|sharp|small|shirt,ink|glasses old rings'],
['Kenji', 2750, 'attacker', 'e4', 'c5', 'Bullet specialist. Has already pre-moved this sentence.', 'gl', 'gg', 'gg. wow', 'coral|2|heart|spiky,blk|narrow|flat|sharp|smirk|hoodie,ink|phones,red streak,blu'],
['Beatriz', 2810, 'balanced', 'd4', 'Nf6', 'Top ten in the world for nine years. Hates losing at anything.', "Don't be nervous. Be accurate.", 'You defended well until move thirty.', 'I need to see that game again. Tonight.', 'teal|3|heart|side,drk|narrow|one|line|small|suit,wine|rings'],
['Magda', 2870, 'trader', 'Nf3', 'Nf6', "Squeezes until there's no air left.", 'Comfortable? That will change.', 'No air. It happens.', 'You made yourself some luft. Smart.', 'wine|1|square|short,wht|narrow|flat|sharp|flat|turtle,ink|square rings'],
['The Professor', 2960, 'balanced', 'c4', 'e6', 'Nobody knows the name. The chair by the window is reserved.', 'I have seen this position before. In 1981.', 'As expected.', 'Curious. Most curious.', 'moss|2|long|ring,wht|closed|thick|big|small|suit,brown|old glasses beard bow,red'],
['Zero', 3060, 'attacker', 'e4', 'c5', 'Plays from a dark room. Nobody has met them.', 'connected.', 'disconnected.', 'who are you?', 'ink|4|heart|bald|narrow|angry|sharp|flat|turtle,ink|hood,grey'],
['Unit 64', 3200, 'balanced', 'd4', 'Nf6', 'The machine in the basement. One circuit per square.', 'READY.', 'RESULT: EXPECTED.', 'RESULT: UNEXPECTED. SAVING GAME FOREVER.', 'robot'],
];

const D4_REPLY = { c5: 'Nf6', e5: 'd5', c6: 'd5', e6: 'e6', d5: 'd5', Nf6: 'Nf6', g6: 'g6', b6: 'b6', a5: 'a5', h5: 'h5', f5: 'f5', b5: 'b5', Nc6: 'd5' };

export const BOTS = T.map(([name, rating, style, white, reply, about, hi, win, lose, face]) => ({
  id: name.normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').trim().toLowerCase().replace(/ +/g, '-'),
  name, rating, style, white, black: { e4: reply, d4: D4_REPLY[reply] }, about, hi, win, lose, face,
}));
export const botById = (id) => BOTS.find((b) => b.id === id);

export const GROUPS = [
  ['Just learned the rules', 0, 500], ['Playing for fun', 500, 900], ['Club night', 900, 1400],
  ['Tournament players', 1400, 2000], ['Masters', 2000, 2700], ['Good luck', 2700, 9999],
].map(([title, lo, hi]) => ({ title, bots: BOTS.filter((b) => b.rating >= lo && b.rating < hi) }));

export const STYLE_TEXT = {
  balanced: 'Plays a bit of everything', attacker: 'Goes straight for your king', trader: 'Loves swapping pieces', turtle: 'Defends first', pawns: 'Pushes pawns',
  queen: 'Queen out early', knights: 'Fond of knights', bishops: 'Fond of bishops', edges: 'Plays on the edge', grabber: 'Takes everything', castler: 'King safety first',
};

/** Closest character to a rating, used as the face in puzzles. */
export const nearest = (rating, seed = 0) => {
  const near = [...BOTS].sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating)).slice(0, 5);
  return near[seed % near.length];
};
