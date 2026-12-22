// The order also fixes the random seed sequence for details. Keep the
// browser, the lighting bake and the collision tests on identical geometry.
import { atrium } from './garden'
import { entrance, silhouette } from './entrance'
import { crown } from './vaults'
import { basilica } from './basilica'
import { liturgy } from './sanctuary'
import { ramp } from './ramp'

export function reconstruct() {
  atrium()
  entrance()
  silhouette()
  crown()
  basilica()
  liturgy()
  ramp()
}
