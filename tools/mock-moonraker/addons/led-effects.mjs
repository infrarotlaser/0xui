// klipper-led_effect: effects that rewrite their LEDs on every frame while they run, so a SET_LED on
// those LEDs is gone at once. A stopped effect turns its LEDs off once and then leaves them alone.

const EFFECTS = {
    logo_rainbow: { light: 'neopixel sb_leds', from: 1, to: 2, leds: '\nneopixel:sb_leds (1-2)' },
    nozzle_heat: { light: 'neopixel sb_leds', from: 3, to: 3, leds: '\nneopixel:sb_leds (3)' },
    strip_breathing: { light: 'neopixel led_strip', from: 1, to: 30, leds: '\nneopixel:led_strip' },
}

const eachEffect = (fn) => Object.fromEntries(Object.entries(EFFECTS).map(([k, v]) => [`led_effect ${k}`, fn(v)]))

function paint(printer, { light, from, to }, color) {
    const data = printer.o[light].color_data.map((v) => [...v])
    for (let i = from - 1; i < to; i++) data[i] = color
    printer.set(light, { color_data: data })
}

function setEnabled(printer, name, enabled) {
    const key = `led_effect ${name}`
    if (printer.o[key].enabled === enabled) return
    printer.set(key, { enabled })
    if (!enabled) paint(printer, EFFECTS[name], [0, 0, 0, 0])
}

export default {
    flag: 'led_effects',
    objects: () => eachEffect(() => ({ enabled: false })),
    settings: () => eachEffect(({ leds }) => ({ leds, autostart: false, frame_rate: 24 })),
    commands: {
        SET_LED_EFFECT: 'Starts or Stops the specified led_effect',
        STOP_LED_EFFECTS: 'Stops all led_effects',
    },
    gcode: {
        SET_LED_EFFECT(printer, { kv }) {
            if (!EFFECTS[kv.EFFECT]) throw new Error(`The value '${kv.EFFECT}' is not valid for EFFECT`)
            setEnabled(printer, kv.EFFECT, !(parseInt(kv.STOP ?? '0') >= 1))
        },
        STOP_LED_EFFECTS(printer) {
            for (const name of Object.keys(EFFECTS)) setEnabled(printer, name, false)
        },
    },
    tick(printer) {
        const t = Date.now() / 1000
        const wave = (shift) => Math.round((0.5 + 0.5 * Math.sin(t + shift)) * 100) / 100
        for (const [name, effect] of Object.entries(EFFECTS)) {
            if (printer.o[`led_effect ${name}`]?.enabled) paint(printer, effect, [wave(0), wave(2), wave(4), 0])
        }
    },
}
