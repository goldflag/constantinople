import { places, placeKey, locationInfo } from './visit'

const arrow = '<svg viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>'
export function compass() {
  const ticks = Array.from(
    { length: 64 },
    (_, j) => '<path transform="rotate(' + j * 5.625 + ' 50 50)" d="M50 9v' + (j % 4 ? 2.3 : 5) + '"/>',
  ).join('')
  document.getElementById('compass').innerHTML = `
 <svg viewBox="0 0 100 100">
   <circle cx="50" cy="50" r="47" fill="#151719" fill-opacity=".51" stroke="#fce0a7" stroke-opacity=".84"/>
   <circle cx="50" cy="50" r="43.5" stroke-opacity=".65" stroke-width=".7"/>
   <g opacity=".85">${ticks}</g>
   <text x="50" y="28">N</text><text x="78.5" y="54.6">E</text><text x="50" y="81">S</text><text x="21.5" y="54.6">W</text>
   <g id="needle" stroke-width=".6">
    <path fill="#fff4dd" d="M50 25 56 50 50 47 44 50Z"/><path fill="#e8ad50" d="M50 25 56 50 50 47Z"/>
    <path fill="#302820" d="M50 75 44 50 50 53 56 50Z"/><path fill="#f1d9a2" d="M50 75 50 53 56 50Z"/>
    <circle cx="50" cy="50" r="2.2" fill="#f1c273"/>
   </g>
 </svg>`
  return document.getElementById('needle')
}
function plan({ x, z, yaw, level }) {
  const upstairs = level === 'ramp' || level === 'gallery'
  return `<svg class="plan" viewBox="-4 -10 163 112" aria-label="Plan of the atrium and church. The gold arrow shows your location." role="img">
   <g stroke="#f6ddb1" stroke-opacity=".74" fill="#f2d7ab09" stroke-width=".7">
     <path d="M3 6h61V2h77v28q13 6 0 12v28H64v-4H3ZM9 12h51v48H9z" fill-rule="evenodd"/>
     <path d="M35 66v-1H15v31h44V66h-9M15 87h6v9m0-9h6v9m0-9h6v9m0-9h6v9m0-9h6v9m0-9h6v9m0-9h6v9M45 71h12v12H45z"/>
     <path d="M64 6v60m7-64v68M78 2v68M78 20h62M78 52h62M93 2v68m32-68v68M65 6v-12H76V6M78 29q0-10 14-10M78 43q0 10 14 10M141 29q0-10-15-10M141 43q0 10-15 10"/>
     <circle cx="51" cy="77" r="5"/><circle cx="109" cy="36" r="16"/>
     <circle cx="36.5" cy="36" r="4"/><circle cx="36.5" cy="36" r="2"/>
     <path d="M109 35h16v-7h16v16h-16v-7h-16z"/>
     <path d="M9 12h51v48H9zM58 12v48M93 20h32m-32 32h32" stroke-dasharray=".45 4" stroke-linecap="round" stroke-width="1.74" fill="none"/>
   </g>
   ${upstairs ? '<path d="M138 13.7H74v44.6h64M74 13.7V6" stroke="#e9b96b" fill="none" stroke-linejoin="round" stroke-width="1.95"/>' : ''}
   <g fill="var(--muted)" stroke="none" font-family="Source Sans 3" font-size="5.6" text-anchor="middle"><text x="34" y="24">Atrium</text><text x="109" y="85">${upstairs ? 'Upper promenade' : 'Church'}</text></g>
   <g transform="translate(${109 - z} ${36 + x}) rotate(${(yaw * 180) / Math.PI})"><circle r="5.1" fill="#daa650" fill-opacity=".25" stroke="none"/><path d="m4 0-7 3.1 1.6-3.1-1.6-3.1z" fill="#fcd696" stroke="#ffce72" stroke-width=".68"/></g>
 </svg>`
}
export function guide(zone, player) {
  const place = locationInfo(zone, player.lane)
  // Present nearby destinations first on the upper level.
  const entries = Array.from(places.entries())
  if (player.level !== 'ground') entries.sort((a, b) => Number(!!b[1].level) - Number(!!a[1].level))
  return `<h3>${place.name}</h3><p>${place.note}</p>${plan(player)}
 <div class="places">${entries
   .map(
     ([i, item]) => `
   <button data-index="${i}" class="${i === zone ? 'selected' : ''}"><kbd>${placeKey(i)}</kbd>${item.name}${i === zone ? '<small>Here</small>' : arrow}</button>`,
   )
   .join('')}</div>
 <button class="textBtn" data-page="history">About the reconstruction ${arrow}</button>`
}
export function controls(gpu) {
  const controls = [
    ['Walk', 'W A S D'],
    ['Look around', 'Drag or use arrow keys'],
    ['Capture mouse', 'Click the scene'],
    ['Release mouse', 'Esc'],
    ['Run', 'Hold Shift while walking'],
    ['Open guide', 'M'],
    ['Jump to a location', '1 – 9, 0'],
    ['North or south gallery', 'N or P'],
    ['Hide or show interface', 'H'],
    ['Toggle sound', 'V'],
  ]
  if (document.fullscreenEnabled) controls.push(['Fullscreen', 'F'])
  return `${controls.map(([name, keys]) => '<div class="control">' + name + '<b>' + keys + '</b></div>').join('')}
 <p>On a touchscreen, use the left stick to walk and drag the scene to look around. Push the stick to the edge to run.</p>
 <p>Rendering with ${gpu ? 'WebGPU' : 'WebGL 2 fallback'}.</p>
 <button class="textBtn" data-page="guide">Location guide ${arrow}</button>`
}
export function history() {
  return `<p>This walk imagines the Great Church of Constantinople around AD 1050, more than five centuries after its dedication in 537.</p>
 <p>The dome, half-domes, galleries, two narthexes and apse follow the surviving church in broad proportions. The Imperial Gate, apse and south gallery use photographs of surviving mosaics. The west front extends the pattern of surviving Proconnesian marble slabs across the façade. Its original extent and state of repair in 1050 are uncertain.</p>
 <p>The fountain, roof details, colours, hanging lamps and sanctuary furnishings are interpretations. A photograph of the 11th-century Christ Pantokrator at Daphni stands in for the lost dome mosaic. The terrace, market, sea view and soundscape evoke the period. You can walk through areas where access would once have been restricted.</p>
 <h3>Further reading</h3>
 <ul>
 <li><a href="https://dergipark.org.tr/tr/pub/arkeolojiveetnografya/article/1057013" target="_blank" rel="noopener">Marble cladding on the west façade</a></li>
 <li><a href="https://smarthistory.org/middle-byzantine-mosaics-hagia-sophia/" target="_blank" rel="noopener">Zoe and Constantine IX in the south gallery</a></li>
 <li><a href="https://www.ime.gr/chronos/09/en/pl/867/t/main/t10bm.html" target="_blank" rel="noopener">The lost dome mosaic</a></li>
 <li><a href="https://www.archnet.org/sites/1989" target="_blank" rel="noopener">Archnet’s architectural survey</a></li>
 <li><a href="https://www.byzantium1200.com/hagia.html" target="_blank" rel="noopener">Hagia Sophia in Byzantium 1200</a></li>
 <li><a href="https://ukar.ff.cuni.cz/cs/veda-a-vyzkum/projekty/ukoncene/hagia-sophia-project/" target="_blank" rel="noopener">The Hagia Sophia Project</a></li></ul>
 <p>Imperial Gate photograph by <a href="https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Imperial_Gate_mosaic.jpg" target="_blank" rel="noopener">Myrabella</a>. South gallery photograph by <a href="https://commons.wikimedia.org/wiki/File:Empress_Zoe_mosaic_Hagia_Sophia.jpg" target="_blank" rel="noopener">Myrabella</a>. Apse photograph by <a href="https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Constantinople_Theotokos.JPG" target="_blank" rel="noopener">Gryffindor</a>. The same <a href="https://commons.wikimedia.org/wiki/File:Angel-in-hagia-sophia.jpg" target="_blank" rel="noopener">seraph photographed by Remataklan</a> appears on all four pendentives. Daphni photograph by <a href="https://commons.wikimedia.org/wiki/File:Coupole_de_l%27%C3%A9glise_du_monast%C3%A8re_de_Daphni.jpg" target="_blank" rel="noopener">Papesse Hortense</a>. Sky and surface textures from <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a>.</p>
 <button class="textBtn" data-page="guide">Location guide ${arrow}</button>`
}
