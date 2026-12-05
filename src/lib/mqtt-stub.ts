// Used instead of the MQTT library in the build stored on the lights (npm run build:wled):
// that page talks to the panel directly, so it never needs internet mode.
export function connect(): never { throw new Error('Internet mode is not available on the lights\' own page') }
