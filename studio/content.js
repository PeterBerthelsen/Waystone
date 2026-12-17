import { questions, story } from '../packs/table.js'

// Work on a detached draft. Only the main Apply action can change the running game.
export function editBank(root, draft, kind, note) {
  const branching = kind === 'story'
  const items = (draft[kind] ??= structuredClone(branching ? story : questions))
  let index = 0
  const node = (tag, parent, text = '') => {
    const el = document.createElement(tag)
    el.textContent = text
    parent.append(el)
    return el
  }
  function button(parent, name, action) {
    const b = node('button', parent, name)
    b.onclick = action
    return b
  }
  function select(parent, label, list, current, change) {
    const sel = node('select', node('label', parent, label))
    sel.setAttribute('aria-label', label)
    list.forEach((item, i) => sel.add(new Option(item, i)))
    sel.value = String(current)
    sel.onchange = () => change(+sel.value)
    return sel
  }
  function field(parent, label, item, key, max, multi = false) {
    const input = node(
      multi ? 'textarea' : 'input',
      node('label', parent, label),
    )
    input.setAttribute('aria-label', label)
    input.maxLength = max
    if (multi) input.rows = 3
    input.value = item[key]
    input.oninput = () => (item[key] = input.value)
    return input
  }
  function render() {
    root.replaceChildren()
    node('h3', root, branching ? 'Story paths' : 'Question bank')
    const names = items.map(
      (item, i) =>
        i +
        1 +
        ' · ' +
        (item.text || item.prompt || 'Untitled').slice(0, 44) +
        (item.choices?.length === 0 ? '   (ending)' : ''),
    )
    select(root, branching ? 'Scene' : 'Question', names, index, (i) => {
      index = i
      render()
    })
    const item = items[index]
    if (branching) {
      field(root, 'Narration', item, 'text', 240, true)
      item.choices.forEach((choice, j) => {
        const row = node('div', root)
        row.className = 'row bank'
        field(row, 'Choice ' + (j + 1), choice, 0, 60)
        select(row, 'Goes to', names, choice[1], (i) => (choice[1] = i))
        button(row, 'Follow', () => {
          index = choice[1]
          render()
        })
        button(row, 'Remove', () => {
          item.choices.splice(j, 1)
          render()
        })
      })
      if (!item.choices.length)
        node('p', root, 'This scene ends the story. Add a choice to continue.')
      const tools = node('div', root)
      tools.className = 'row'
      button(tools, 'Link scene', () => {
        item.choices.push(['Go on', (index + 1) % items.length])
        render()
      }).disabled = item.choices.length >= 4
      button(tools, 'Branch to new scene', () => {
        item.choices.push(['Continue', items.length])
        items.push({ text: 'The path ends here.', choices: [] })
        index = items.length - 1
        render()
      }).disabled = item.choices.length >= 4 || items.length >= 40
      button(tools, 'Delete scene', () => {
        if (
          items.some(
            (s, i) => i !== index && s.choices.some((c) => c[1] === index),
          )
        )
          return note('Remove the choices pointing to this scene first.')
        items.splice(index, 1)
        for (const n of items)
          for (const c of n.choices) if (c[1] > index) c[1]--
        index = 0
        render()
      }).disabled = index === 0 || items.length <= 2
      node(
        'p',
        root,
        'All scenes must be reachable from scene 1. Every route needs a way to reach an ending.',
      )
    } else {
      field(root, 'Prompt', item, 'prompt', 150, true)
      const answers = node('div', root)
      answers.className = 'bankAnswers'
      item.answers.forEach((a, i) =>
        field(answers, 'Answer ' + (i + 1), item.answers, i, 50),
      )
      select(
        root,
        'Correct answer',
        ['1', '2', '3', '4'],
        item.correct,
        (i) => (item.correct = i),
      )
      const row = node('div', root)
      row.className = 'row'
      button(row, 'Add question', () => {
        items.push({ prompt: '', answers: ['', '', '', ''], correct: 0 })
        index = items.length - 1
        render()
      }).disabled = items.length >= 50
      button(row, 'Delete question', () => {
        items.splice(index, 1)
        index = 0
        render()
      }).disabled = items.length <= draft.settings.rounds
      node(
        'p',
        root,
        'The game draws ' +
          draft.settings.rounds +
          ' questions from this bank of ' +
          items.length +
          '. It shuffles the answer order.',
      )
    }
  }
  render()
}
