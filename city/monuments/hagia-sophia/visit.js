// What the visitor is told: jump points, area names.
import { D } from './dims.js'
import { ATR, BAP, SKEUO } from './outside.js'

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
export function visit(m) {
  // Floors, not eyes: the engine adds the height of a person. Headings are written in degrees here, m.stop wants radians.
  const E = 0, G = D.F2, rad = Math.PI / 180
  const stop = (id, s) => m.stop(id, { ...s, yaw: s.yaw * rad, pitch: s.pitch * rad })
  stop('atrium', { title: 'Atrium', x: 15, y: E - 0.06, z: 88, yaw: -20, pitch: 13, note: 'The forecourt of the Great Church: walks on three sides, two columns between each pair of piers. Its plan is known from Salzenberg’s survey of 1847 and from excavation.' })
  stop('phiale', { title: 'Phiale', x: 0, y: E - 0.06, z: 64.6, yaw: 180, pitch: 4, note: 'Fountain for washing before entering. The form with twelve columns, basin and pine cone follows descriptions and surviving parallels.' })
  stop('west-front', { title: 'West front', x: 4.5, y: E - 0.06, z: 67.5, yaw: -6, pitch: 16, note: 'Slabs of the first marble facing still hang on this front; that they covered the other walls too, as shown here, is conjecture. The flying buttresses are often dated to the ninth century, though the date is disputed.' })
  stop('narthex', { title: 'Inner narthex', x: -14, y: E, z: 43.6, yaw: 68, pitch: 10, note: 'Nine bays and nine doors to the church. The tall middle one was reserved for the emperor and his company.' })
  stop('imperial-door', { title: 'Imperial Door', x: 2.7, y: E, z: 43.9, yaw: -26, pitch: 40, note: 'Mosaic of about 900: Christ enthroned with an emperor prostrate before him, often identified as Leo VI.' })
  stop('nave', { title: 'Nave, under the dome', x: 3.2, y: E, z: 12, yaw: -8, pitch: 24, note: 'Built 532–537. The first dome fell in 558; the higher one of 562 has forty ribs and forty windows, and its crown is about 55.6 m above the floor.' })
  stop('dome', { title: 'The dome', x: -1.5, y: E, z: 5, yaw: 0, pitch: 68, note: 'The west arch and part of the dome fell in the earthquake of 989. The Armenian architect Trdat rebuilt them, and the church reopened in 994. The six-winged angels below it are later than 1000; the crosses shown in their place are conjecture.' })
  stop('bema', { title: 'Sanctuary', x: 3.4, y: E, z: -21.6, yaw: -14, pitch: 14, note: 'Silver templon, altar and ciborium after Paul the Silentiary’s poem of 563. The Virgin in the apse was unveiled in 867.' })
  stop('omphalion', { title: 'Omphalion', x: 9.3, y: E, z: -4.4, yaw: 0, pitch: -24, note: 'Discs of coloured marble set round a circle of granite, traditionally the place where emperors were crowned.' })
  stop('north-aisle', { title: 'North aisle', x: -25.4, y: E, z: 9.5, yaw: 8, pitch: 7, note: 'Columns of green Thessalian marble carry gold vaults. Women and catechumens are said to have stood in the aisles and galleries.' })
  stop('north-gallery', { title: 'North gallery', x: -24.8, y: G, z: 19, yaw: 32, pitch: 5, note: 'Reached by a ramp without steps. On the pier: Emperor Alexander, mosaic of 912–913.' })
  stop('west-gallery', { title: 'West gallery', x: 0, y: G, z: 42.6, yaw: 0, pitch: 4, note: 'A green marble disc marks the place of the empress’s throne, opposite the apse.' })
  stop('south-gallery', { title: 'South gallery', x: 25.4, y: G, z: 9.5, yaw: -10, pitch: 5, note: 'Used by the imperial family and for church councils. The famous Deesis mosaic was only made after 1261, so it is not here yet.' })
  stop('marble-door', { title: 'Marble door', x: 25.4, y: G, z: 19.5, yaw: 0, pitch: 2, note: 'Two false door leaves of marble, carved with panels, close off the eastern part of the south gallery. Their date and purpose are unknown; the carving shown here is simplified.' })
  stop('holy-well', { title: 'Holy Well', x: 31.2, y: E, z: -29.6, yaw: 8, pitch: -4, note: 'The Book of Ceremonies names a Holy Well near the south-east entrance, where the emperor lit candles. Its exact place and its form are not known; both are conjecture here.' })
  stop('vestibule', { title: 'South-west vestibule', x: 38.6, y: E, z: 45.75, yaw: -90, pitch: 22, note: 'Mosaic of the late tenth century: Justinian offers the church and Constantine the city to the Virgin.' })
  stop('baptistery', { title: 'Baptistery', x: BAP.x - 1.2, y: E, z: BAP.z + 17, yaw: 4, pitch: 8, note: 'Square outside, eight-sided within. It became a sultan’s tomb in the seventeenth century; its marble font survives.' })
  stop('sacristy', { title: 'Skeuophylakion', x: -42.5, y: E - 0.1, z: -24, yaw: -65, pitch: 6, note: 'Round treasury for the vessels of the church. The sunken, walled yard around it is conjecture.' })
  m.zone('Atrium of Hagia Sophia', rect(-ATR.xo, 55.6, ATR.xo, ATR.zo))
  m.zone('Hagia Sophia, outer narthex', rect(-31, 47.4, 31, 55.6), -2, 9)
  m.zone('Hagia Sophia, inner narthex', rect(-31, 37.4, 31, 47.4), -2, 12.5)
  m.zone('Hagia Sophia, west gallery', rect(-31, 37.4, 31, 47.6), 12.5, 24)
  m.zone('Hagia Sophia, sanctuary', rect(-7.4, -44, 7.4, -27), -2, 40)
  m.zone('Hagia Sophia, nave', rect(-16.2, -27, 16.2, 37.4), -2, 57)
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'north' : 'south', q = (a, b, c, d) => (s < 0 ? rect(-c, b, -a, d) : rect(a, b, c, d))
    m.zone(`Hagia Sophia, ${n} aisle`, q(16.2, -37.5, 35.3, 37.4), -2, 12.5)
    m.zone(`Hagia Sophia, ${n} gallery`, q(16.2, -37.5, 35.3, 37.4), 12.5, 24)
    m.zone(`Hagia Sophia, ${n} ramp`, q(35.3, 32, 46.3, 43.4), -2, 18)
    m.zone(`Hagia Sophia, ${n}-west vestibule`, q(31, 43.4, 46.3, 48.4), -2, 9)
  }
  m.zone('Baptistery of Hagia Sophia', rect(BAP.x - 7.6, BAP.z - 10.2, BAP.x + 7.6, BAP.z + 10.8))
  m.zone('Skeuophylakion, the treasury', rect(SKEUO.x - 7.5, SKEUO.z - 7.5, SKEUO.x + 8.5, SKEUO.z + 7.5))
}
