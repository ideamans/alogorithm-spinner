// import すると <facet-blob> を登録する。登録せずに使うなら '@ideamans/facet-blob/core'
import { defineFacetBlob } from './element.js'

export * from './core.js'
export * from './player.js'
export * from './element.js'

defineFacetBlob()
