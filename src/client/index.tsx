/** Client entry: the DSH module loader calls createClientPlugin(React, ReactDOM). */

import type { ReactAPI, ReactDOMAPI } from './react.js'
import { createVeneryPlugin } from './plugin.js'

export function createClientPlugin(React: ReactAPI, ReactDOM: ReactDOMAPI): ReturnType<typeof createVeneryPlugin> {
  return createVeneryPlugin(React, ReactDOM)
}
