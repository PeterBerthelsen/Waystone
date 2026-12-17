// Hand-written narrative structure keeps very small models away from branch indexing.
export function fable(prompt, style) {
  const setting = {
    alpine: 'snowbound pass',
    orchard: 'orchard',
    lagoon: 'sunken city',
    ember: 'lantern market',
  }[style.theme]
  const town = /underwater|sunken/i.test(prompt) ? 'sunken city' : setting
  const object =
    prompt
      .toLowerCase()
      .match(
        /\b(key|letter|bell|book|locket|coin|crown|map|compass|watch|ring|flute|feather|mirror)\b/,
      )?.[0] || style.relic
  const courier = /postmaster|post office/i.test(prompt)
    ? 'postmaster'
    : style.guide
  return [
    {
      text:
        'The ' +
        courier +
        ' has delivered your last memory to the wrong address. In the empty envelope you find a tiny brass ' +
        object +
        ' and a set of directions in your own handwriting.',
      choices: [
        ['Follow the directions', 1],
        ['Ask for the letter back', 2],
      ],
    },
    {
      text:
        'At the edge of the ' +
        town +
        ', someone is humming the tune you used to sing. A stranger holds out an empty hand.',
      choices: [
        ['Hand over the ' + object, 3],
        ['Sing the second verse', 4],
      ],
    },
    {
      text:
        'The ' +
        courier +
        ' shows you the receipt. You sent the memory yourself, ten years from today. There is still time to change the address.',
      choices: [
        ['Send it back to tomorrow', 5],
        ['Deliver it yourself', 6],
      ],
    },
    {
      text:
        'The stranger smiles and suddenly you remember your own face at seven. The tune comes back too. You leave the brass ' +
        object +
        ' in those small hands.',
      choices: [],
    },
    {
      text:
        'Two voices turn into a chorus. Every window in the ' +
        town +
        ' opens. Nobody remembers who wrote the tune. Everybody remembers how it ends.',
      choices: [],
    },
    {
      text: 'A decade passes before you hear that knock again. This time you remember to put two cups on the table.',
      choices: [],
    },
    {
      text:
        'The address is a bench overlooking the ' +
        town +
        '. You sit down beside an older version of yourself and spend the afternoon trading stories.',
      choices: [],
    },
  ]
}
const space = [
  ['Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Earth', 'Mars'],
  [
    'Which planet has the Great Red Spot?',
    'Jupiter',
    'Earth',
    'Mars',
    'Saturn',
  ],
  [
    'Which planet is known for its bright, wide rings?',
    'Saturn',
    'Mercury',
    'Earth',
    'Mars',
  ],
  [
    'Which planet is called the Red Planet?',
    'Mars',
    'Uranus',
    'Venus',
    'Neptune',
  ],
  ['Which planet is our home?', 'Earth', 'Mars', 'Venus', 'Mercury'],
  ['Which planet is the largest?', 'Jupiter', 'Mars', 'Neptune', 'Saturn'],
  [
    'Which planet is farthest from the Sun?',
    'Neptune',
    'Mars',
    'Uranus',
    'Venus',
  ],
  ['What does Earth orbit?', 'The Sun', 'The Moon', 'Mars', 'Saturn'],
  ['How many planets orbit our Sun?', 'Eight', 'Five', 'Ten', 'Seven'],
  [
    'Which planet is between Mercury and Earth?',
    'Venus',
    'Uranus',
    'Saturn',
    'Neptune',
  ],
]
export function bank(prompt, n) {
  if (/planet|solar system|space|astronomy/i.test(prompt))
    return space
      .slice(0, n)
      .map(([prompt, ...answers]) => ({ prompt, answers, correct: 0 }))
  if (/math|addit|arithmetic/i.test(prompt))
    return space
      .slice(0, n)
      .map((_, i) => ({
        prompt: i + 3 + ' + ' + (i + 5) + ' = ?',
        answers: [8, 6, 9, 11].map((x) => String(x + i * 2)),
        correct: 0,
      }))
}
