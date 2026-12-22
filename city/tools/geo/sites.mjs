// Monuments standing c. AD 1000. Positions: OpenStreetMap footprints where the building or its ruin survives ('s'),
// scholarship on a nearly fixed spot ('p' = probable), or a reasoned guess inside the attested quarter ('g').
// Local frame everywhere: -Z = apse / back, +Z = entrance or main front. az = true azimuth of local -Z.
import { DEG, azOf, grow, r1, r2, roundPts, toWorld, yawOf } from './lib.mjs';

const rect = (w, l, dz = 0, dx = 0) => [[dx - w / 2, dz - l / 2], [dx + w / 2, dz - l / 2], [dx + w / 2, dz + l / 2], [dx - w / 2, dz + l / 2]];
const disc = (r, n = 32) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);
const MW = 'Mueller-Wiener, Bildlexikon zur Topographie Istanbuls (1977)', JAN = 'Janin, La geographie ecclesiastique (1969)', JCB = 'Janin, Constantinople byzantine (1964)', OSM = 'OpenStreetMap footprint';

// Hippodrome axis from the two standing obelisks: Theodosius (-391, 291) and Constantine Porphyrogennetos (-438, 349).
const HA = azOf([-391 + 438, 291 - 349]);                                  // azimuth of the carceres end, about 39 deg
export const HIPPO = { az: HA, c: [-422.5, 329.9], len: 430, w: 123 };
const hipFoot = (() => { const R = 61.5, o = [[-R, -215], [R, -215], [R, 153.5]]; for (let i = 1; i < 24; i++) { const a = i / 24 * Math.PI; o.push([R * Math.cos(a), 153.5 + R * Math.sin(a)]); } o.push([-R, 153.5]); return o; })();
/** Hippodrome-local (x = across, positive = palace side; z = towards the sphendone) to world. */
export const hip = toWorld(...HIPPO.c, yawOf(HA));
const HS = 123.4, hs = toWorld(0, 0, yawOf(HS));

// id, name, x, z, az, foot, { margin, blend, y, dy, conf, note, src, ... }
const S = [];
const add = (id, name, [x, z], az, foot, o = {}) => S.push({ id, name, x, z, az, foot, ...o });

add('hagia-sophia', 'Hagia Sophia', [0, 0], HS, [[-39, -54], [39, -54], [39, 26], [62, 26], [62, 56], [39, 56], [33, 58], [33, 98], [-33, 98], [-33, 58], [-39, 56]], { y: 33, margin: 7, blend: 9, conf: 's', note: 'Apse azimuth 123.4 deg, so -Z points to +X +Z. Footprint = church about 78 x 110 m with narthexes and buttresses, baptistery on the south-west, atrium 66 x 40 m on the west.', src: [OSM, 'Van Nice, Saint Sophia in Istanbul: An Architectural Survey', 'Mainstone 1988'] });
add('hagia-irene', 'Hagia Irene', [73, -152], 130, [[-22, -36], [22, -36], [22, 24], [18, 26], [18, 58], [-18, 58], [-18, 26], [-22, 24]], { dy: -1.5, margin: 5, blend: 9, conf: 's', note: 'Church of 740s rebuilding, 100 m long with atrium.', src: [OSM, 'Peschlow 1977'] });
add('augustaion', 'Augustaion with the column of Justinian', hs([92, 8]), HS, [[-27, -42], [27, -42], [27, 47], [-27, 47]], { y: 32.4, margin: 2, blend: 6, conf: 'p', column: hs([80, 44]).map(r1), note: 'Walled court south of the church, a forecourt rather than an open square by this date. `column` = world position of the column of Justinian (543, about 70 m with statue).', src: ['Mango, The Brazen House (1959)', MW] });
add('patriarchate', 'Patriarchal Palace', hs([54, -6]), HS, rect(18, 56), { y: 33, margin: 1, blend: 4, conf: 'p', note: 'Between the south side of Hagia Sophia and the Augustaion. The Thomaites hall and the library are attested; the plan is conjecture.', src: ['Mango 1959', 'Dark & Kostenec 2014', 'Guilland 1969'] });
add('sampson', 'Hospital of Sampson', hs([-100, 6]), HS, rect(70, 64), { y: 31.8, margin: 1, blend: 8, conf: 's', note: 'Hospital between Hagia Sophia and Hagia Irene, rebuilt by Justinian; walls and a court were excavated beside Hagia Irene. +Z faces west.', src: ['Miller 1990', 'Dark & Kostenec 2014', MW] });
add('strategion', 'Strategion', [-371, -559], 251, rect(72, 58), { margin: 1, blend: 9, conf: 'p', note: 'Old market square above the Neorion with worn porticoes, an obelisk and statue bases. +Z faces the street. Its size is not known.', src: ['Mango, Triumphal Way (2000)', 'Westbrook 2013', JCB] });
add('mangana', 'Palace and arsenal of the Mangana', [500, -335], 270, rect(104, 58), { y: 14, margin: 0, blend: 3, conf: 'p', note: 'Imperial house and arsenal of Basil I on terraces above the eastern sea wall. St George of the Mangana was only built in the 1040s. +Z faces the sea.', src: ['Demangel & Mamboury 1939', MW] });
add('milion', 'Milion', [-171, 54], HS, rect(17, 17), { y: 32.4, margin: 4, blend: 6, conf: 's', note: 'Four-way arch with dome; one pier survives. The Mese starts here.', src: [OSM, 'Mango 1959'] });
add('basilica-cistern', 'Stoa Basilike above the Basilica Cistern', [-202, -35], 138.3, rect(66, 138), { underground: true, conf: 's', note: 'Cistern 138 x 64.6 m, 12 x 28 columns, below the colonnaded court of the Basilike. floorY = cistern floor.', src: [OSM, MW] });
add('hippodrome', 'Hippodrome', HIPPO.c, HA, hipFoot, { y: 31, margin: -15, blend: 14, conf: 's', note: '430 x 123 m. -Z = carceres (NNE), +Z = sphendone (SSW). Spine on the axis of the two obelisks. The pad covers only the arena and inner seats: the south-west end stands on substructures above a falling slope. obelisks in world metres.', obelisks: { theodosius: [-391, 291], serpent: [-415, 320], porphyrogennetos: [-438, 349] }, src: [OSM, 'Golvin & Fauquet 2007', 'Dagron 2011'] });
add('st-euphemia', 'St Euphemia in the Hippodrome (palace of Antiochos)', [-416, 136], 127.7, rect(46, 42), { dy: -1, conf: 's', note: 'Hexagonal hall turned church, relics back since 796.', src: [OSM, 'Naumann & Belting 1966'] });
add('zeuxippos-baths', 'Baths of Zeuxippos', hs([184, 34]), HS, rect(56, 58), { y: 31.5, conf: 'p', note: 'Out of use as baths since the 8th century; part served as prison (Noumera) and silk works.', src: [MW, 'Mango 1959'] });
add('great-palace', 'Great Palace: Daphne and the upper palace', hip([117, 2]), HA + 90, rect(150, 84), { y: 30.5, margin: 2, blend: 8, conf: 'g', parts: ['chalke', 'magnaura', 'palace-peristyle', 'chrysotriklinos', 'pharos-church', 'nea-ekklesia', 'tzykanisterion', 'boukoleon'], note: 'Block beside the Kathisma. +Z faces the Hippodrome. Upper terrace about 31 m, middle 26 m, lower 16 m; the parts are separate sites, the whole precinct is a district polygon.', src: ['Bolognesi Recchi Franceschini 2000', 'Kostenec 2004', 'Bardill 1999'] });
add('chalke', 'Chalke Gate', hs([133, -6]), HS + 90, rect(26, 22), { y: 32, margin: 3, blend: 5, conf: 'p', note: 'Main gate of the Great Palace on the south side of the Augustaion; +Z faces the square (north-north-east).', src: ['Mango 1959'] });
add('magnaura', 'Magnaura', hs([102, -112]), HS, rect(34, 56), { y: 27, conf: 'p', note: 'Basilican throne hall with three apses, east of the Augustaion.', src: ['Mango 1959', 'Kostenec 2004'] });
add('palace-peristyle', 'Apsed Hall and Mosaic Peristyle', hip([213, 0]), HA + 90, [[-33, -48], [33, -48], [33, 48], [-33, 48]], { y: 26, margin: 3, blend: 8, conf: 's', note: 'Excavated 1935-54 (Mosaic Museum): court 66 x 55 m, hall 32 x 16 m with the apse to the south-east. Middle terrace.', src: ['Talbot Rice 1958', 'Bardill 1999'] });
add('chrysotriklinos', 'Chrysotriklinos', [-178, 500], 117, rect(40, 44), { y: 16, margin: 4, blend: 8, conf: 'g', note: 'Octagonal throne room; site on the lower terrace near the Boukoleon is a scholarly guess.', src: ['Featherstone 2006', 'Bardill 2006'] });
add('pharos-church', 'Theotokos of the Pharos', [-116, 545], 117, rect(17, 26), { y: 16, margin: 4, blend: 6, conf: 'g', note: 'Small cross-in-square palace church (842-867), next to the lighthouse.', src: ['Mango 1986', 'Magdalino 2004'] });
add('nea-ekklesia', 'Nea Ekklesia', [-22, 470], 117, [[-19, -24], [19, -24], [19, 48], [-19, 48]], { y: 17, margin: 5, blend: 9, conf: 'g', note: 'Five-domed church of Basil I, 880, with atrium on the west and porticoes to the Tzykanisterion.', src: ['Magdalino 1987', 'Ousterhout 2019'] });
add('tzykanisterion', 'Tzykanisterion', [98, 432], 40, rect(56, 130), { y: 14, margin: 3, blend: 10, conf: 'g', note: 'Imperial polo ground.', src: [JCB] });
add('boukoleon', 'Boukoleon Palace', [-312, 661], 13.6, rect(104, 30), { y: 9, margin: 1, blend: 4, conf: 's', note: 'Sea front 103 m long on top of the sea wall; +Z faces the sea.', src: [OSM, 'Mango 1997'] });
add('sergius-bacchus', 'Sts Sergius and Bacchus', [-659, 645], 108.6, rect(34, 46, 2), { conf: 's', note: 'Octagon in a skewed rectangle, about 34 x 31 m plus narthex and apse.', src: [OSM, 'Van Millingen 1912', 'Svenshon & Stichel 2000'] });
add('philoxenos-cistern', 'Cistern of Philoxenos (Binbirdirek)', [-473, 105], 128, rect(56.4, 64), { underground: true, conf: 's', note: '64 x 56.4 m, 224 columns of double height. Street-level portico and houses above.', src: [OSM, MW] });
add('theodosius-cistern', 'Theodosius Cistern (Serefiye)', [-650, 133], 118, rect(25, 45), { underground: true, conf: 's', note: '45 x 25 m, 32 columns.', src: [OSM] });
add('forum-constantine', 'Forum of Constantine', [-735, -2], 91, disc(66), { margin: 1, blend: 10, conf: 's', note: 'Round forum with two-storey porticoes, porphyry column in the centre (cross in place of the statue only from the 12th century). Arches on the Mese at east and west, Senate on the north.', src: [OSM, 'Mango 1981', 'Bauer 1996'] });
add('forum-theodosius', 'Forum of Theodosius (Forum Tauri)', [-1414, -137], 5, rect(164, 140), { margin: 1, blend: 10, conf: 'p', arch: [-1498, -100], column: [-1424, -160], note: 'Triumphal arch on the Mese at the west (surviving fragments at -1498, -100) and column of Theodosius I. The size of the square is not known.', src: [OSM, 'Naumann 1976', 'Bauer 1996'] });
add('philadelphion', 'Philadelphion', [-1905, -163], 95, rect(46, 64), { margin: 1, blend: 10, conf: 'p', note: 'Widening of the Mese where the north and south branches part, Capitol beside it.', src: ['Berger 1988', 'Mango 1985'] });
add('forum-bovis', 'Forum Bovis', [-2424, 8], 98, rect(84, 104), { margin: 1, blend: 12, conf: 'p', note: 'In the Lycus valley near modern Aksaray; bronze ox head (melted down in the 7th century).', src: [MW, 'Bauer 1996'] });
add('forum-arcadius', 'Forum of Arcadius', [-3108, 90], 78, rect(84, 92), { margin: 1, blend: 12, conf: 's', note: 'Column of Arcadius in the centre, about 47 m; its base survives.', src: [OSM, 'Konrad 2001'] });
add('column-marcian', 'Column of Marcian', [-2501, -765], 145, rect(26, 26), { margin: 1, blend: 6, conf: 's', note: 'Grey granite column on a small square beside the northern Mese.', src: [OSM] });
add('holy-apostles', 'Holy Apostles', [-2545, -1244], 142.9, [[-42, -42], [-16, -46], [-16, -78], [16, -78], [16, -46], [42, -42], [42, 30], [30, 46], [30, 88], [-30, 88], [-30, 46], [-42, 30]], { margin: 6, blend: 12, conf: 'p', note: 'Under the Fatih Mosque; orientation unknown, axis of the Fatih platform used. Cross with five domes, mausoleum of Constantine at the east end, atrium on the west.', src: [OSM, 'Dark & Ozgumus 2002', 'Krautheimer 1964'] });
add('all-saints', 'All Saints (church of Leo VI)', [-2436, -1180], 142.9, rect(24, 36), { conf: 'g', note: 'Next to the Holy Apostles, to the east.', src: ['Downey 1956', JAN] });
add('polyeuktos', 'St Polyeuktos', [-2262, -612], 110.5, [[-26, -32], [26, -32], [26, 58], [-26, 58]], { margin: 3, blend: 8, conf: 's', note: 'Church of Anicia Juliana, 52 x 58 m plus atrium. Still in use in the 10th century: a stop of the Easter procession in the Book of Ceremonies. Abandoned only later.', src: [OSM, 'Harrison 1986', 'Book of Ceremonies I.10'] });
add('myrelaion', 'Myrelaion church and palace', [-2045, 6], 95.4, [[-9, -13], [9, -13], [9, 14], [20, 16], [20, 58], [-22, 58], [-22, 16], [-9, 14]], { margin: 3, blend: 6, conf: 's', note: 'Church of Romanos I (c. 922) on a substructure, palace on the old rotunda to its west.', src: [OSM, 'Striker 1981'] });
add('lips', 'Theotokos of Lips (north church)', [-3041.6, -729.5], 113.7, rect(19, 28), { conf: 's', note: 'Only the north church, dedicated 907. The south church is of the 1280s.', src: [OSM, 'Macridy 1964', 'Marinis 2004'] });
add('stoudios', 'St John Studios', [-4326, 1381], 106.4, [[-15, -17], [15, -17], [15, 19], [16, 19], [16, 58], [-16, 58], [-16, 19], [-15, 19]], { margin: 5, blend: 9, conf: 's', note: 'Basilica of 453/4, 25 x 27 m nave with narthex and atrium; monastery around it.', src: [OSM, MW] });
add('chora', 'Chora monastery (pre-Komnenian church)', [-3444, -2515], 104.5, rect(17, 26), { conf: 'p', note: 'Modest earlier church: the present building dates from about 1077-81 and 1316-21.', src: [OSM, 'Ousterhout 1987'] });
add('blachernae-church', 'Theotokos of Blachernae', [-3158, -3322], 102, [[-19, -40], [19, -40], [19, 34], [34, 34], [34, 10], [48, 10], [48, 40], [19, 48], [-19, 48]], { y: 6, margin: 4, blend: 8, conf: 'p', note: 'Large basilica with side arms, Soros chapel and holy bath on the south. The ayazma survives.', src: [OSM, 'Mango 1998', JAN] });
add('blachernae-palace', 'Palace of Blachernae', [-3236, -3212], 60, rect(90, 46), { margin: 2, blend: 6, conf: 'g', note: 'Terraced halls of the 5th-10th centuries on the hill above the church, before the Komnenian enlargement.', src: ['Mueller-Wiener 1977', 'Tinnefeld 2000'] });
add('st-mokios', 'St Mokios', [-3668, -118], 98, rect(36, 72), { conf: 'g', note: 'Large basilica near the cistern of Mokios, repaired by Basil I. Exact spot unknown.', src: [JAN, 'Berger 1988'] });
add('cistern-aspar', 'Cistern of Aspar', [-2534, -1931], 59 - 90, rect(152, 152), { pit: 10.5, conf: 's', note: 'Open reservoir 152 x 152 m, walls 5.2 m thick, depth 10-11 m. y = floor, rimY = ground around it.', src: [OSM, MW] });
add('cistern-aetius', 'Cistern of Aetius', [-3360, -2085], 138, rect(85, 244), { pit: 12.5, conf: 's', note: 'Open reservoir 244 x 85 m.', src: ['Stolpe 1863', MW] });
add('cistern-mokios', 'Cistern of Mokios', [-3828, -205], 1.5, rect(170, 147), { pit: 11.5, conf: 's', note: 'Open reservoir 170 x 147 m.', src: [OSM, MW] });
add('golden-gate', 'Golden Gate', [-4836, 1727], 72.7, rect(66, 20, 4), { margin: 4, blend: 6, conf: 's', note: 'Triple arch between two marble pylons. +Z faces outside. Centre lies on walls.land.inner.', src: [OSM, 'Bardill 1999', 'Mango 2000'] });
add('marble-tower', 'Marble Tower', [-4975, 2217], 16, rect(16, 16), { y: 2, margin: 2, blend: 5, conf: 's', note: 'Four-storey sea tower and wing; +Z faces the sea.', src: [OSM, 'Peschlow 1995'] });
add('column-goths', 'Column of the Goths', [473, -676], 90, rect(10, 10), { conf: 's', margin: 3, blend: 8, note: 'Granite column, 18.5 m, on the slope of the acropolis.', src: [OSM] });
add('acropolis-orphanage', 'Orphanotropheion with Sts Peter and Paul', [300, -668], 110, rect(70, 60), { conf: 'g', note: 'Great orphanage on the acropolis.', src: [JAN, 'Miller 2003'] });
add('kastellion', 'Kastellion of Galata', [-287, -1530], 126, rect(22, 40), { y: 2.6, margin: 2, blend: 5, conf: 's', note: 'Tower holding the north end of the chain (later Yeralti Camii).', src: [OSM, MW] });
add('damalis', 'Islet of Damalis (Maiden\'s Tower)', [2027, -1392], 270, rect(12, 12), { y: 2.2, margin: 3, blend: 6, conf: 'p', note: 'Bare rock with at most a small post or chapel: the tower of Manuel I is later.', src: [OSM, MW] });

// ---- smaller churches and monasteries ----
const ch = (id, name, x, z, az, w, l, conf, note, src = [JAN]) => add(id, name, [x, z], az, rect(w, l), { minor: true, conf, note, src });
ch('theotokos-chalkoprateia', 'Theotokos of the Chalkoprateia', -152, -148, 124, 34, 66, 's', 'Mid-5th-century basilica west of Hagia Sophia (Acem Aga Mescidi).', ['Lathoud 1924', 'Mango 1969', MW]);
ch('hodegetria', 'Hodegon monastery', 412, 102, 95, 20, 34, 'p', 'Domed hexagon with a holy spring close to the eastern sea wall.', ['Demangel & Mamboury 1939', JAN]);
ch('st-lazarus', 'St Lazarus', 462, -92, 95, 18, 28, 'g', 'Foundation of Leo VI and Basil I near the eastern shore.');
ch('st-demetrius-acropolis', 'St Demetrius on the Acropolis', 440, -812, 100, 14, 22, 'g', 'Near the northern tip.');
ch('st-menas', 'St Menas', 486, -560, 95, 20, 34, 'g', 'On the slope of the acropolis, traditionally on a temple of Poseidon.');
ch('st-anastasia', 'St Anastasia', -880, -168, 110, 22, 40, 'g', 'In the Portico of Domninos, north of the Mese; restored by Basil I.');
ch('forty-martyrs', 'Forty Martyrs', -1160, 42, 100, 26, 44, 'g', 'On the Mese near the Bronze Tetrapylon.');
ch('st-panteleemon', 'St Panteleemon ta Narsou', -760, -640, 105, 18, 30, 'g', 'Quarter of Narses above the Golden Horn.');
ch('st-irene-perama', 'St Irene at the Perama', -812, -980, 115, 24, 44, 'g', 'Near the ferry landing on the Golden Horn.');
ch('theotokos-kyriotissa', 'Theotokos Kyriotissa (Kalenderhane, earlier church)', -1650, -511, 101.2, 20, 34, 's', 'The church before the building of c. 1200, beside the aqueduct.', [OSM, 'Striker & Kuban 1997']);
ch('st-theodore-vefa', 'St Theodore at Vefa (Kilise Camii)', -1657, -857, 110.3, 15, 22, 's', 'Cross-in-square church, 10th-11th century.', [OSM, 'Van Millingen 1912']);
ch('st-laurentius', 'St Laurence', -1716, -1592, 130, 24, 44, 'g', 'Near the Plateia gate, founded by Pulcheria.');
ch('st-isaiah', 'St Isaiah', -2096, -1722, 118, 14, 22, 'g', 'North slope towards the Golden Horn.');
ch('st-theodosia', 'St Theodosia (Gul Camii)', -1989, -2023, 137, 24, 34, 's', 'Large cross-domed church; date disputed between the 9th and 12th centuries.', [OSM, 'Schafer 1973']);
ch('st-euphemia-petrion', 'St Euphemia in the Petrion', -2404, -2222, 110, 16, 26, 'g', 'Convent inside the Petrion.');
ch('st-john-petra', 'St John Prodromos in Petra', -3178, -2436, 105, 18, 30, 'p', 'Early monastery near the cistern of Aetius.');
ch('sts-peter-mark', 'Atik Mustafa Pasa church', -3019, -3336, 110, 16, 20, 's', 'Cross-domed church of the 9th century, dedication uncertain.', [OSM, 'Mathews & Hawkins 1985']);
ch('st-thekla', 'St Thekla at Blachernae', -3108, -3408, 100, 11, 16, 'g', 'Small church near the Horn.');
ch('st-george-charisius', 'St George at the Gate of Charisius', -3716, -2318, 105, 20, 34, 'p', 'Early church by the gate, on the site of Mihrimah Camii.');
ch('st-romanos', 'St Romanos', -4420, -1386, 105, 18, 30, 'g', 'By the gate that bears its name.');
ch('st-anna-deuteron', 'St Anna in the Deuteron', -4120, -932, 105, 18, 32, 'g', 'Quarter of the Deuteron.');
ch('st-andrew-krisei', 'St Andrew in Krisei', -4316, 577, 106, 20, 32, 's', 'Koca Mustafa Pasa Camii; convent of the 8th century.', [OSM, 'Van Millingen 1912']);
ch('dalmatos', 'Monastery of Dalmatos', -4438, 118, 105, 18, 30, 'g', 'Oldest monastery of the city, near the south-western wall.');
ch('st-mamas-xylokerkos', 'St Mamas near the Xylokerkos Gate', -4836, 852, 100, 16, 26, 'g', 'Monastery inside the Gate of Xylokerkos.');
ch('karpos-papylos', 'Sts Karpos and Papylos', -4037, 899, 100, 24, 30, 's', 'Domed rotunda; its crypt survives under H. Menas.', [OSM, MW]);
ch('gastria', 'Monastery of Gastria', -3815, 642, 106.8, 17, 24, 'p', 'Sancaktar Hayrettin Camii by the traditional identification.', [OSM, JAN]);
ch('st-diomedes', 'St Diomedes', -4712, 1886, 100, 18, 30, 'p', 'Monastery inside the Golden Gate, rebuilt by Basil I.');
ch('theotokos-rhabdos', 'Theotokos of the Rhabdos', -3046, 498, 100, 16, 26, 'p', 'Near the Gate of St Aemilianus.');
ch('st-akakios', 'St Akakios at the Heptaskalon', -1902, 318, 100, 20, 34, 'g', 'Near the Marmara harbours, restored by Basil I.');
ch('st-thomas-amantiou', 'St Thomas in Amantiou', -1076, 508, 100, 20, 36, 'g', 'Near the Harbour of Sophia, rebuilt by Leo VI after the fire of 907.');
ch('st-julian-perdix', 'St Julian', -1052, 330, 100, 16, 26, 'g', 'Near the Harbour of Julian.');
ch('pege', 'Theotokos of the Life-giving Spring (Pege)', -5430, 192, 98, 26, 42, 's', 'Suburban sanctuary, Balikli.', [OSM, JAN]);
ch('kosmidion', 'Kosmidion (Sts Kosmas and Damian)', -4130, -4290, 105, 24, 40, 'p', 'Hill above the upper Golden Horn, Eyup.');
ch('chalcedon-euphemia', 'St Euphemia of Chalcedon', 4040, 1690, 100, 26, 60, 'g', 'Basilica on the hill behind Chalcedon harbour.');

// ---- what visitors read ----
// One entry per site, written into data/sites.json by build.mjs. title: short name on screen. aka: other names for the search (Greek,
// Turkish, modern). basis: how the building is known: 'stands' | 'excavated' | 'texts' | 'conjecture'; the interface has a standard line for
// each, basisText replaces it where that line would say too much or too little. views: the same for single viewpoints that differ from the
// rest, by their title. names: more names of single viewpoints. about: for places without a viewpoint of their own.
// Judged one by one from the notes above and the headers of monuments/*.js.
const texts = (o = {}) => ({ basis: 'texts', ...o }), stands = (o = {}) => ({ basis: 'stands', ...o }), dug = (o = {}) => ({ basis: 'excavated', ...o }), guess = (o = {}) => ({ basis: 'conjecture', ...o });
export const PUBLIC = {
  'hagia-sophia': stands({ aka: ['Ayasofya', 'Aya Sofya', 'Holy Wisdom', 'Santa Sofia', 'Great Church', 'Megale Ekklesia', 'Αγία Σοφία'], views: { Atrium: 'excavated', Phiale: 'texts', Sanctuary: ['texts', 'The fittings are known only from texts; their form is conjecture'] } }),
  'hagia-irene': stands({ aka: ['Aya İrini', 'St Irene', 'Holy Peace', 'Αγία Ειρήνη'] }),
  augustaion: texts({ title: 'Augustaion', aka: ['Augusteum', 'Augustaeum', 'Column of Justinian', 'Ayasofya Meydanı', 'Αυγουσταίον'] }),
  patriarchate: texts({ aka: ['Patriarchate', 'Patriarcheion', 'Thomaites', 'Πατριαρχείον'], about: 'The patriarch of Constantinople lived and worked here, beside his church. A great hall, the Thomaites, and a library are recorded.' }),
  sampson: dug({ aka: ['Hospital of Samson', 'Xenon', 'Σαμψών'], about: 'A hospital for the poor, burned in 532 and rebuilt by Justinian between the two great churches.' }),
  strategion: texts({ aka: ['Sirkeci', 'market square', 'Στρατήγιον'], about: 'One of the oldest squares of the city, above the harbours of the Golden Horn. An obelisk and statues stood here.' }),
  mangana: dug({ title: 'Mangana Palace', aka: ['Mangana', 'arsenal', 'Gülhane', 'Μάγγανα'], about: 'An imperial house and arsenal on terraces above the eastern sea wall. Only vaulted substructures were excavated; the buildings shown are conjecture.' }),
  milion: dug({ basisText: 'One pier stands today; the rest is conjecture', aka: ['Million', 'milestone', 'Μίλιον'] }),
  'basilica-cistern': stands({ title: 'Basilica Cistern', aka: ['Yerebatan Sarnıcı', 'Yerebatan Sarayı', 'Sunken Palace', 'Stoa Basilike', 'Βασιλική'], views: { 'Stoa Basilica': 'texts' } }),
  hippodrome: dug({ basisText: 'Known from what stands, from excavation and from texts', aka: ['At Meydanı', 'Sultanahmet Meydanı', 'Atmeydani', 'circus', 'chariot races', 'Ιππόδρομος'], views: { 'Hippodrome: the starting gates': 'texts', 'The gilded horses': ['texts', 'The horses survive in Venice; their place here is known only from texts'], 'Obelisk of Theodosius': 'stands', 'The Serpent Column': ['stands', 'Stands today, without its heads'], 'The obelisk of Constantine VII': ['stands', 'Stands today, without its bronze'], 'The sphendone': ['stands', 'The vaults stand today; the seats are gone'], 'In the seats': 'conjecture', 'Under the seats': 'conjecture', 'The emperor’s box': 'texts' } }),
  'st-euphemia': dug({ title: 'St Euphemia by the Hippodrome', aka: ['Palace of Antiochos', 'Aya Öfemya', 'Αγία Ευφημία'] }),
  'zeuxippos-baths': dug({ basisText: 'Partly excavated; the plan is conjecture', aka: ['Thermae of Zeuxippus', 'Zeuxippus', 'Noumera', 'prison', 'Ζεύξιππος'], views: { 'The great hall': 'conjecture', 'Two statue bases': 'excavated' } }),
  'great-palace': texts({ title: 'Great Palace', aka: ['Sacred Palace', 'Daphne', 'Büyük Saray', 'Triklinos of the Nineteen Couches', 'Μέγα Παλάτιον'] }),
  chalke: texts({ aka: ['Bronze Gate', 'Χαλκή'] }),
  magnaura: texts({ aka: ['Throne of Solomon', 'Μαγναύρα'] }),
  'palace-peristyle': dug({ title: 'Great Peristyle', aka: ['Mosaic Museum', 'Great Palace Mosaics Museum', 'Büyük Saray Mozaikleri Müzesi', 'Apsed Hall', 'mosaics'] }),
  chrysotriklinos: texts({ aka: ['Golden Hall', 'Golden Triclinium', 'throne room', 'Χρυσοτρίκλινος'], views: { 'Garden of the Pharos terrace': 'conjecture' } }),
  'pharos-church': texts({ aka: ['Our Lady of the Pharos', 'Virgin of the Pharos', 'lighthouse church', 'Θεοτόκος του Φάρου'] }),
  'nea-ekklesia': texts({ aka: ['New Church', 'Nea Ecclesia', 'Nea', 'Νέα Εκκλησία'] }),
  tzykanisterion: texts({ aka: ['polo ground', 'Τζυκανιστήριον'] }),
  boukoleon: stands({ basisText: 'Three marble doorways stand; the rest is conjecture', aka: ['Bucoleon', 'Bukoleon Sarayı', 'House of Hormisdas', 'Βουκολέων'] }),
  'sergius-bacchus': stands({ title: 'Saints Sergius and Bacchus', aka: ['Little Hagia Sophia', 'Küçük Ayasofya', 'Sergios and Bakchos', 'Άγιοι Σέργιος και Βάκχος'] }),
  'philoxenos-cistern': stands({ title: 'Cistern of Philoxenos', aka: ['Binbirdirek Sarnıcı', 'Cistern of 1001 Columns', 'Philoxenus', 'Φιλόξενος'], views: { 'Well yard': 'conjecture' } }),
  'theodosius-cistern': stands({ title: 'Cistern of Theodosius', aka: ['Şerefiye Sarnıcı', 'Theodosius Cistern'] }),
  'forum-constantine': texts({ basisText: 'The column stands; the square around it is known only from texts', aka: ['Çemberlitaş', 'Burnt Column', 'Porphyry Column', 'Φόρος Κωνσταντίνου'], views: { 'Column of Constantine': ['stands', 'The column stands today; the statue is known from texts'], 'Senate house': 'texts' } }),
  'forum-theodosius': dug({ title: 'Forum of Theodosius', basisText: 'Known from fragments and texts; the outline is conjecture', aka: ['Forum Tauri', 'Forum of the Bull', 'Beyazıt Meydanı', 'Ταύρος'], views: { 'Arch of Theodosius': ['excavated', 'Known from fragments beside the modern street'], 'Column of Theodosius': ['excavated', 'Known from fragments and texts'] } }),
  philadelphion: texts({ aka: ['Capitol', 'Şehzadebaşı', 'Φιλαδέλφιον'], views: { 'The Tetrarchs': ['texts', 'The sculpture survives in Venice; its setting here is conjecture'] } }),
  'forum-bovis': texts({ aka: ['Forum of the Ox', 'Aksaray', 'Βούς'] }),
  'forum-arcadius': texts({ basisText: 'The base of the column stands; the rest follows drawings and texts', aka: ['Xerolophos', 'Avrat Taşı', 'Cerrahpaşa', 'Φόρος Αρκαδίου'] }),
  'column-marcian': stands({ aka: ['Kıztaşı', 'Column of Marcianus', 'Μαρκιανός'] }),
  'holy-apostles': texts({ aka: ['Church of the Apostles', 'Apostoleion', 'Fatih Camii', 'Fatih Mosque', 'Mausoleum of Constantine', 'Άγιοι Απόστολοι'] }),
  'all-saints': texts({ title: 'All Saints', aka: ['Hagioi Pantes', 'Church of Leo VI', 'Άγιοι Πάντες'] }),
  polyeuktos: dug({ aka: ['Polyeuctus', 'Anicia Juliana', 'Saraçhane', 'Άγιος Πολύευκτος'] }),
  myrelaion: stands({ title: 'Myrelaion', aka: ['Bodrum Camii', 'Bodrum Mosque', 'Palace of Romanos Lekapenos', 'Μυρέλαιον'], views: { 'The palace terrace': 'excavated' } }),
  lips: stands({ title: 'Monastery of Lips', aka: ['Constantine Lips', 'Fenari İsa Camii', 'Θεοτόκος του Λιβός'] }),
  stoudios: stands({ title: 'Monastery of Stoudios', basisText: 'The walls of the church stand as a ruin', aka: ['Studion', 'Studius', 'St John Stoudios', 'İmrahor Camii', 'Μονή Στουδίου'], views: { 'The copying room': 'conjecture' } }),
  chora: guess({ title: 'Chora Monastery', basisText: 'Conjecture; the church that stands here today was built later', aka: ['Kariye Camii', 'Kariye Mosque', 'St Saviour in Chora', 'Μονή της Χώρας'] }),
  'blachernae-church': texts({ title: 'Church of Blachernae', aka: ['Blachernai', 'Vlaherna', 'Ayvansaray', 'Soros', 'holy bath', 'Παναγία των Βλαχερνών'] }),
  'blachernae-palace': texts({ aka: ['Blachernai', 'Vlaherna Sarayı', 'Βλαχέρναι'] }),
  'st-mokios': texts({ aka: ['Mocius', 'Άγιος Μώκιος'] }),
  'cistern-aspar': stands({ aka: ['Çukurbostan', 'Sultanselim', 'Yavuz Selim'] }),
  'cistern-aetius': stands({ aka: ['Karagümrük', 'Vefa stadium', 'Çukurbostan'] }),
  'cistern-mokios': stands({ aka: ['Altımermer', 'Fındıkzade', 'Çukurbostan'] }),
  'golden-gate': stands({ aka: ['Porta Aurea', 'Yedikule', 'Altınkapı', 'Χρυσή Πύλη'], views: { 'Reliefs of the Golden Gate': ['texts', 'The reliefs are lost; they are known from descriptions'] } }),
  'marble-tower': stands({ basisText: 'Stands today; its date is disputed', aka: ['Mermer Kule'] }),
  'column-goths': stands({ aka: ['Gotlar Sütunu', 'Gothic Column'] }),
  'acropolis-orphanage': texts({ title: 'Orphanage of St Paul', aka: ['Orphanotropheion', 'Saints Peter and Paul', 'Ορφανοτροφείον'] }),
  kastellion: stands({ basisText: 'The vaulted basement stands; everything above it is conjecture', aka: ['Yeraltı Camii', 'Galata', 'chain', 'Karaköy'] }),
  damalis: guess({ title: 'Islet of Damalis', aka: ['Maiden’s Tower', 'Kız Kulesi', 'Leander’s Tower'] }),
  'theotokos-chalkoprateia': dug({ basisText: 'Parts of the walls survive; the rest is conjecture', aka: ['Chalkoprateia', 'Acem Ağa Mescidi', 'Mother of God in the Copper Market', 'Χαλκοπρατεία'] }),
  hodegetria: dug({ aka: ['Hodegetria', 'Hodegon', 'Monastery of the Guides', 'Οδηγήτρια'] }),
  'st-lazarus': texts({ aka: ['Άγιος Λάζαρος'] }),
  'st-demetrius-acropolis': texts({ aka: ['Demetrios', 'Άγιος Δημήτριος'] }),
  'st-menas': texts({ aka: ['Minas', 'Άγιος Μηνάς'] }),
  'st-anastasia': texts({ aka: ['Anastasis', 'Αγία Αναστασία'] }),
  'forty-martyrs': texts({ aka: ['Άγιοι Τεσσαράκοντα'] }),
  'st-panteleemon': texts({ title: 'St Panteleemon', aka: ['Pantaleon', 'Quarter of Narses', 'Άγιος Παντελεήμων'] }),
  'st-irene-perama': texts({ aka: ['Αγία Ειρήνη'] }),
  'theotokos-kyriotissa': dug({ title: 'Theotokos Kyriotissa', aka: ['Kalenderhane Camii', 'Kalenderhane Mosque', 'Κυριώτισσα'] }),
  'st-theodore-vefa': stands({ title: 'St Theodore', aka: ['Vefa Kilise Camii', 'Molla Gürani Camii', 'Vefa', 'Άγιος Θεόδωρος'] }),
  'st-laurentius': texts({ aka: ['Laurentios', 'Lawrence', 'Άγιος Λαυρέντιος'] }),
  'st-isaiah': texts({ aka: ['Isaias', 'Ησαΐας'] }),
  'st-theodosia': stands({ title: 'St Theodosia', basisText: 'Stands today; its date is disputed', aka: ['Gül Camii', 'Rose Mosque', 'Αγία Θεοδοσία'] }),
  'st-euphemia-petrion': texts({ aka: ['Petrion', 'Fener', 'Αγία Ευφημία'] }),
  'st-john-petra': texts({ title: 'St John in Petra', aka: ['Prodromos Petra', 'St John the Baptist', 'Πρόδρομος'] }),
  'sts-peter-mark': stands({ title: 'Church by the Blachernae shore', basisText: 'Stands today; its dedication is uncertain', aka: ['Atik Mustafa Paşa Camii', 'Saints Peter and Mark', 'Hazreti Cabir Camii'] }),
  'st-thekla': texts({ aka: ['Thecla', 'Αγία Θέκλα'] }),
  'st-george-charisius': texts({ aka: ['Mihrimah Sultan Camii', 'Edirnekapı', 'Άγιος Γεώργιος'] }),
  'st-romanos': texts({ aka: ['Romanus', 'Άγιος Ρωμανός'] }),
  'st-anna-deuteron': texts({ aka: ['St Anne', 'Αγία Άννα'] }),
  'st-andrew-krisei': stands({ basisText: 'Parts stand in the later mosque; the rest is conjecture', aka: ['Koca Mustafa Paşa Camii', 'Sümbül Efendi', 'Άγιος Ανδρέας εν Κρίσει'] }),
  dalmatos: texts({ aka: ['Dalmatou', 'Δαλμάτου'] }),
  'st-mamas-xylokerkos': texts({ title: 'St Mamas', aka: ['Symeon the New Theologian', 'Άγιος Μάμας'] }),
  'karpos-papylos': stands({ basisText: 'The round basement stands; the church above it is conjecture', aka: ['Carpus and Papylus', 'Ayios Minas', 'Άγιοι Κάρπος και Πάπυλος'] }),
  gastria: texts({ aka: ['Sancaktar Hayrettin Camii', 'Γαστρία'] }),
  'st-diomedes': texts({ aka: ['Yedikule', 'Άγιος Διομήδης'] }),
  'theotokos-rhabdos': texts({ aka: ['Rhabdou', 'Ράβδος'] }),
  'st-akakios': texts({ title: 'St Akakios', aka: ['Acacius', 'Heptaskalon', 'Άγιος Ακάκιος'] }),
  'st-thomas-amantiou': texts({ aka: ['Άγιος Θωμάς'] }),
  'st-julian-perdix': texts({ aka: ['Julianus', 'Perdix', 'Άγιος Ιουλιανός'] }),
  pege: texts({ title: 'Theotokos of the Spring', basisText: 'The spring still flows; the church is known only from texts', aka: ['Pege', 'Pighi', 'Life-giving Spring', 'Zoodochos Pege', 'Balıklı', 'Ζωοδόχος Πηγή'] }),
  kosmidion: texts({ title: 'Kosmidion', aka: ['Saints Cosmas and Damian', 'Eyüp', 'Κοσμίδιον'] }),
  'chalcedon-euphemia': texts({ aka: ['Kadıköy', 'Council of Chalcedon', 'Αγία Ευφημία'] }),
  'aqueduct-valens': stands({ aka: ['Bozdoğan Kemeri', 'Valens Aqueduct', 'Water bridge', 'Αγωγός του Ουάλεντος'] }),
  'land-walls': stands({ title: 'Land Walls', aka: ['Theodosian Walls', 'Walls of Theodosius', 'Land Walls of Theodosius II', 'İstanbul Surları', 'Kara Surları', 'Θεοδοσιανά τείχη'], views: { 'Gate of Charisius': ['stands', 'Stands today, much restored'] }, names: { 'Gate of Charisius': ['Edirnekapı', 'Adrianople Gate'], 'Gate of St Romanus': ['Topkapı'], 'Gate of Rhegion': ['Mevlanakapı', 'Rhesion'], 'Gate of Pege': ['Silivrikapı', 'Selymbria Gate'], 'Gate of Xylokerkos': ['Belgradkapı'], 'Fifth Military Gate': ['Sulukule Kapısı'], 'Walls of Blachernae': ['Ayvansaray'] } }),
};
export const SITES = S;
export const footprint = s => roundPts(s.foot.map(toWorld(s.x, s.z, yawOf(s.az))));
export { DEG, grow, r1, r2, yawOf };
