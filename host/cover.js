import { padLabels } from '../core/opening.js'

function picture(src, className = '') {
  const image = new Image()
  image.alt = ''
  image.draggable = false
  image.className = className
  image.src = src
  return image
}

// One set of decoded pieces feeds the opening, the live board and the score.
export function cover($, pack, media, redraw) {
  const stage = $('#stage')
  const emblem = $('#keepsake')
  stage.dataset.pack = pack.id
  const [primary, secondary] = padLabels(pack.id)
  $('#padA').textContent = primary
  $('#padB').hidden = !secondary
  $('#padB').textContent = secondary || ''
  $('#stick').hidden = pack.id === 'runner'
  $('#stick').setAttribute('aria-label', 'Move')
  $('#full').hidden = !document.fullscreenEnabled
  if (stage.hasAttribute('data-solo')) emblem.hidden = false
  if (!media) return {}
  const font = new FontFace('WaystoneTitle', 'url(' + media.type + ')')
  document.fonts.add(font)
  font.load().then(redraw, redraw)
  stage.classList.add('painted')
  stage.dataset.motif = media.motif || ''
  const scene = $('#postcard')
  if (media.scene) {
    scene.replaceChildren(picture(media.scene))
    scene.hidden = false
  }
  const pieces = media.pieces?.map((src) => picture(src))
  const icons = {}
  for (const [key, src] of Object.entries(media.icons || {})) {
    icons[key] = picture(src)
    icons[key].decode().then(redraw, redraw)
  }
  if (pieces) {
    for (const i of [0, 1, 2]) emblem.append(picture(media.pieces[i], 'sample'))
    for (const img of pieces) img.decode().then(redraw, redraw)
  }
  emblem.append(picture(media.emblem, 'emblem'))
  emblem.hidden = false
  return {
    pieces,
    icons,
    tools: media.tools,
    motif: media.motif,
    scene: !!media.scene,
  }
}

export function decorate(button, art, slot) {
  if (art.tools?.[slot]) button.prepend(picture(art.tools[slot], 'toolArt'))
}

// The compact cover uses a live board preview in the illustration slot.
// Offset sizes ignore the entry animation on the artwork.
export function previewArea($) {
  const slot = $('#keepsake'),
    banner = $('#banner')
  return {
    x: banner.offsetLeft + slot.offsetLeft,
    y: banner.offsetTop + slot.offsetTop,
    width: slot.offsetWidth,
    height: slot.offsetHeight,
  }
}

// Measure the actual panels. An input that wraps or a larger caption must
// move the board and its hit targets together, including after rotation.
export function playArea($) {
  const canvas = $('#surface').getBoundingClientRect()
  const box = (selector) => $(selector).getBoundingClientRect()
  const score = box('.scorebar')
  const panel = box('.promptCard')
  const lift = Math.max(0, Math.ceil(panel.height))
  const clearance = (lift ? lift + 6 : 0) + 'px'
  const padStyle = $('.movePad').style
  if (padStyle.getPropertyValue('--pad-clearance') !== clearance)
    padStyle.setProperty('--pad-clearance', clearance)
  const pad = box('.movePad')
  const rail = getComputedStyle($('.scorebar')).getPropertyValue('--side')
  if (rail && rail !== '0px') {
    const gutter = score.right - canvas.left + 8
    return {
      x: gutter,
      y: 6,
      width: canvas.width - 2 * gutter,
      height: canvas.height - 12,
    }
  }
  const top = Math.max(score.bottom, box('.overlay').bottom) - canvas.top + 7
  let bottom = canvas.height - 5
  for (const r of [panel, pad]) {
    if (r.height) bottom = Math.min(bottom, r.top - canvas.top - 5)
  }
  return {
    x: 0,
    y: top,
    width: canvas.width,
    height: Math.max(1, bottom - top),
  }
}
