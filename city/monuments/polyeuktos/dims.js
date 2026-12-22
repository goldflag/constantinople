// Measures shared by all parts of St Polyeuktos. The church is drawn in a frame whose y = 0 is its floor, T metres above the atrium.
import { hypot, max, min, sqrt } from '../../kit/geom.js'
import { M } from '../../kit/materials.js'

export const T = 4.2
/** Nave: half width, thickness of its walls. Exedrae: inner radius, thickness. */
export const N = 9, ND = 0.95, R = 4.1, RT = 1.15, RO = R + RT
/** Outer walls: inner and outer face. Row of columns that parts the two aisles. */
export const IN = 24.25, OUT = 25.4, CX = 19.2
/** z from west to east: front, inside of the front, west wall of the nave (outer, inner face), east wall (inner, outer face). */
export const ZF = 24, ZN = 22.85, ZWo = 18.55, ZW = 17.4, ZE = -26.7, ZEo = -28
/** Seven bays of 6.3 m; the even ones carry the exedrae. */
export const B = 6.3, BAYS = Array.from({ length: 7 }, (_, i) => ZW - B * (i + 0.5)), EXZ = [BAYS[1], BAYS[3], BAYS[5]]
/** Heights: lower storey, gallery floor, upper storey, springing of the half domes, sill of the clerestory, ceiling, wall head, ridge. */
export const HL = 5.7, G = 5.75, HU = 11.4, YD = 13.7, YC = 18.15, CEIL = 23.2, HEAD = 23.7, RIDGE = 28.4
export const EAVE = 11.35, SLOPE = 0.06 // lead roofs over the galleries
/** Start of the stair up to the gallery; end of the raised sanctuary floor and its height. */
export const XS = 17.25, ZS = -12.95, YS = 0.18
/** Vaults of aisles and galleries: springing above the floor and rise. */
export const SPR = 3.45, RISE = 1.95

/** Flat bay (x along the wall, z out of it) → bay of an exedra, hollow towards +Z. */
export const bend = ([x, y, z]) => { const t = x / R, q = R - z; return [q * Math.sin(t), y, R - q * Math.cos(t)] }
/** Inner edge of the aisle at z: the backs of nave walls and exedrae (back) or their fronts. */
export const edge = (z, back = true) => {
  const r = back ? RO : R, d = min(...EXZ.map((c) => Math.abs(z - c)))
  return max(back ? N + ND : N, d < r ? N + sqrt(r * r - d * d) : 0)
}
/** Height of the lead roof over the aisles. */
export const lead = (x, z = 0) => EAVE + SLOPE * min(OUT + 0.4 - Math.abs(x), z > ZWo ? ZF + 0.3 - z : 1e9)
/** Frames along the nave: fn(s, frame of the wall seen from the nave, x to the right). */
export const wallFrame = (g, s, z, fn) => g.at(s * N, 0, z, (-s * Math.PI) / 2, fn)

export const MASON = [M.bands, 0xefe2d0], BRICK = [M.brick, 0xe9d4c4], STONE = [M.marble, 0xe9e0d0], INNER = [M.plaster, 0xece1cc], GOLD = [M.goldmosaic, 0xffffff], LEAD = [M.lead, 0xe4e2dc]
export const POEM = `ΕΥΔΟΚΙΗ ΜΕΝ ΑΝΑCCΑ ΘΕΟΝ CΠΕΥΔΟΥCΑ ΓΕΡΑΙΡΕΙΝ ΠΡΩΤΗ ΝΗΟΝ ΕΤΕΥΞΕ ΘΕΟΦΡΑΔΕΟC ΠΟΛΥΕΥΚΤΟΥ ΑΛΛ ΟΥ ΤΟΙΟΝ ΕΤΕΥΞΕ ΚΑΙ ΟΥ ΤΟCΟΝ ΟΥ ΤΙΝΙ ΦΕΙΔΟΙ
ΟΥ ΚΤΕΑΤΩΝ ΧΑΤΕΟΥCΑ ΤΙΝΟC ΒΑCΙΛΕΙΑ ΧΑΤΙΖΕΙ ΑΛΛ ΩC ΘΥΜΟΝ ΕΧΟΥCΑ ΘΕΟΠΡΟΠΟΝ ΟΤΤΙ ΓΕΝΕΘΛΗΝ ΚΑΛΛΕΙΨΕΙ ΔΕΔΑΥΙΑΝ ΑΜΕΙΝΟΝΑ ΚΟCΜΟΝ ΟΠΑΖΕΙΝ
ΕΝΘΕΝ ΙΟΥΛΙΑΝΗ ΖΑΘΕΩΝ ΑΜΑΡΥΓΜΑ ΤΟΚΗΩΝ ΤΕΤΡΑΤΟΝ ΕΚ ΚΕΙΝΩΝ ΒΑCΙΛΗΙΟΝ ΑΙΜΑ ΛΑΧΟΥCΑ ΕΛΠΙΔΑC ΟΥΚ ΕΨΕΥCΕΝ ΑΡΙCΤΩΔΙΝΟC ΑΝΑCCΗC
ΑΛΛΑ ΜΙΝ ΕΚ ΒΑΙΟΙΟ ΜΕΓΑΝ ΚΑΙ ΤΟΙΟΝ ΕΓΕΙΡΕΙ ΚΥΔΟC ΑΕΞΗCΑCΑ ΠΟΛΥCΚΗΠΤΡΩΝ ΓΕΝΕΤΗΡΩΝ ΠΑΝΤΑ ΓΑΡ ΟCCΑ ΤΕΛΕCCΕΝ ΥΠΕΡΤΕΡΑ ΤΕΥΞΕ ΤΟΚΗΩΝ
ΟΡΘΗΝ ΠΙCΤΙΝ ΕΧΟΥCΑ ΦΙΛΟΧΡΙCΤΟΙΟ ΜΕΝΟΙΝΗC ΤΙC ΓΑΡ ΙΟΥΛΙΑΝΗΝ ΟΥΚ ΕΚΛΥΕΝ ΟΤΤΙ ΚΑΙ ΑΥΤΟΥC ΕΥΚΑΜΑΤΟΙC ΕΡΓΟΙCΙΝ ΕΟΥC ΦΑΙΔΡΥΝΕ ΤΟΚΗΑC
ΕΥCΕΒΙΗC ΑΛΕΓΟΥCΑ ΜΟΝΗ Δ ΙΔΡΩΤΙ ΔΙΚΑΙΩ ΑΞΙΟΝ ΟΙΚΟΝ ΕΤΕΥΞΕΝ ΑΕΙΖΩΩ ΠΟΛΥΕΥΚΤΩ ΚΑΙ ΓΑΡ ΑΕΙ ΔΕΔΑΗΚΕΝ ΑΜΕΜΦΕΑ ΔΩΡΑ ΚΟΜΙΖΕΙΝ
ΠΑCΙΝ ΑΕΘΛΗΤΗΡCΙΝ ΕΠΟΥΡΑΝΙΟΥ ΒΑCΙΛΗΟC ΠΑCΑ ΧΘΩΝ ΒΟΑΑ ΠΑCΑ ΠΤΟΛΙC ΟΤΤΙ ΤΟΚΗΑC ΦΑΙΔΡΟΤΕΡΟΥC ΠΟΙΗCΕΝ ΑΡΕΙΟΤΕΡΟΙCΙΝ ΕΠ ΕΡΓΟΙC
ΠΟΥ ΓΑΡ ΙΟΥΛΙΑΝΗΝ ΑΓΙΟΙC ΟΥΚ ΕCΤΙΝ ΙΔΕCΘΑΙ ΝΗΟΝ ΑΝΑCΤΗCΑCΑΝ ΑΓΑΚΛΕΑ ΠΟΥ CΕΟ ΜΟΥΝΗC ΕΥCΕΒΕΩΝ ΟΥΚ ΕCΤΙΝ ΙΔΕΙΝ CΗΜΗΙΑ ΧΕΙΡΩΝ
ΠΟΙΟC Δ ΕΠΛΕΤΟ ΧΩΡΟC ΟC ΟΥ ΜΑΘΕ CΕΙΟ ΜΕΝΟΙΝΗΝ ΕΥCΕΒΙΗC ΠΛΗΘΟΥCΑΝ ΟΛΗC ΧΘΟΝΟC ΕΝΝΑΕΤΗΡΕC CΟΥC ΚΑΜΑΤΟΥC ΜΕΛΠΟΥCΙΝ ΑΕΙΜΝΗCΤΟΥC ΓΕΓΑΩΤΑC
ΕΡΓΑ ΓΑΡ ΕΥCΕΒΙΗC ΟΥ ΚΡΥΠΤΕΤΑΙ ΟΥ ΓΑΡ ΑΕΘΛΟΥC ΛΗΘΗ ΑΠΟCΒΕΝΝΥCΙΝ ΑΡΙCΤΟΠΟΝΩΝ ΑΡΕΤΑΩΝ ΟCCΑ ΔΕ CΗ ΠΑΛΑΜΗ ΘΕΟΠΕΙΘΕΑ ΔΩΜΑΤΑ ΤΕΥΧΕΙ
ΟΥΔ ΑΥΤΗ ΔΕΔΑΗΚΑC ΑΜΕΤΡΗΤΟΥC ΓΑΡ ΟΙΩ ΜΟΥΝΗ CΥ ΞΥΜΠΑCΑΝ ΑΝΑ ΧΘΟΝΑ ΔΕΙΜΑΟ ΝΑΟΥC ΟΥΡΑΝΙΟΥ ΘΕΡΑΠΟΝΤΑC ΑΕΙ ΤΡΟΜΕΟΥCΑ ΘΕΟΙΟ
ΙΧΝΕCΙ Δ ΕΥΚΑΜΑΤΟΙCΙΝ ΕΦΕCΠΟΜΕΝΗ ΓΕΝΕΤΗΡΩΝ ΠΑCΙΝ ΑΕΙΖΩΟΥCΑΝ ΕΗΝ ΤΕΚΤΗΝΑΤΟ ΦΥΤΛΗΝ ΕΥCΕΒΙΗC ΞΥΜΠΑCΑΝ ΑΕΙ ΠΑΤΕΟΥCΑ ΠΟΡΕΙΗΝ
ΤΟΥΝΕΚΑ ΜΙΝ ΘΕΡΑΠΟΝΤΕC ΕΠΟΥΡΑΝΙΟΥ ΒΑCΙΛΗΟC ΟCCΟΙC ΔΩΡΑ ΔΙΔΩCΙΝ ΟCΟΙC ΔΩΜΗCΑΤΟ ΝΗΟΥC ΠΡΟΦΡΟΝΕΩC ΕΡΥΕCΘΕ CΥΝ ΥΙΕΙ ΤΟΙΟ ΤΕ ΚΟΥΡΑΙC
ΜΙΜΝΟΙ Δ ΑCΠΕΤΟΝ ΕΥΧΟC ΑΡΙCΤΟΠΟΝΟΙΟ ΓΕΝΕΘΛΗC ΕΙCΟΚΕΝ ΗΕΛΙΟC ΠΥΡΙΛΑΜΠΕΑ ΔΙΦΡΟΝ ΕΛΑΥΝΕΙ`.replace(/\s+/g, ' ')
void hypot
