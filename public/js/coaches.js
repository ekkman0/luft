/** The three coaches. They are made up, like the bots. */
export const COACHES = [
  {
    id: 'anselm', name: 'Anselm', full: 'Anselm Falk', style: 'trader', white: 'd4', black: { e4: 'e5', d4: 'Nf6' },
    face: 'anselm',
    about: 'Calm and patient. Likes small advantages and long endgames.',
    start: 'You begin. No clock, so take your time.', first: "I'll begin. Nothing fancy.", resume: 'Where were we? Your move.',
    again: 'Good. Look at what I want to do, then choose.', onward: "Fine. Let's see if I can use it.", undo: 'Sure. Try something else.',
    praise: ['Yes. Simple and good.', "That's the move.", 'Hard to improve on that.'],
    won: 'Well played. You earned that.', lost: 'Small mistakes add up. We can go again.', drawn: 'A draw is fair here.',
  },
  {
    id: 'zara', name: 'Zara', full: 'Zara Bell', style: 'attacker', white: 'Nf3', black: { e4: 'c5', d4: 'Nf6' },
    face: 'zara',
    about: 'Quick and direct. Always asks what the threat is.',
    start: "OK, you've got white. Let's go.", first: "OK, I'm going first. Here we go.", resume: "OK, we're back. Your move.",
    again: 'OK, back up. What am I threatening?', onward: "All right, we keep playing. Let's see.", undo: 'Yeah, no problem. Take it back.',
    praise: ['Yep, that works.', 'OK, nice. Very clean.', "That's just a good move."],
    won: 'OK, wow. Good game!', lost: 'Good game. You were in it for a while.', drawn: "Draw. I'll take it.",
  },
  {
    id: 'monty', name: 'Monty', full: 'Monty Marlow', style: 'balanced', white: 'e4', black: { e4: 'c6', d4: 'd5' },
    face: 'monty',
    about: 'Loud and friendly. Explains everything and celebrates with you.',
    start: 'You have the white pieces! Take the centre and get your pieces out.', first: "I'll start. Watch the centre!", resume: "You're back! Let's finish this.",
    again: 'Thank you. Checks, captures, threats. Look at those first!', onward: "You're keeping it? Brave. I respect it.", undo: 'Of course. That stays between us.',
    praise: ["Yes! That's what I wanted to see!", 'Beautiful. Keep going!', 'Look at you, playing real chess!'],
    won: 'You did it! What a game!', lost: 'So close! Look at the review, you learn a lot there.', drawn: 'A draw! Nobody has to be sad.',
  },
];
export const coachById = (id) => COACHES.find((c) => c.id === id) || COACHES[0];
export const coachNamed = (full) => COACHES.find((c) => c.full === full) || COACHES[0];
