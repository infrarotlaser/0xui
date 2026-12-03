// Tool macros that carry a Spoolman spool (`variable_spool_id`), as toolchanger and multi-extruder
// setups define them, plus [save_variables]. The Spoolman panel then offers a spool per tool
// (SpoolmanToolsDropdown): SET_GCODE_VARIABLE MACRO=T0 VARIABLE=spool_id VALUE=… and SAVE_VARIABLE.
// Use it with the spoolman add-on, not with afc (AFC has T0-T3 commands of its own).
//
//   node tools/mock-moonraker/server.mjs --flags spoolman,spoolman_tools

const TOOLS = { T0: 1, T1: 5 }

export default {
    flag: 'spoolman_tools',

    objects: () => ({
        ...Object.fromEntries(Object.entries(TOOLS).map(([t, id]) => [`gcode_macro ${t}`, { spool_id: id }])),
        save_variables: {
            variables: Object.fromEntries(Object.entries(TOOLS).map(([t, id]) => [`${t.toLowerCase()}__spool_id`, id])),
        },
    }),

    settings: () => ({
        ...Object.fromEntries(
            Object.entries(TOOLS).map(([t, id], i) => [
                `gcode_macro ${t.toLowerCase()}`,
                {
                    gcode: `ACTIVATE_EXTRUDER EXTRUDER=${i ? `extruder${i}` : 'extruder'}\nSET_ACTIVE_SPOOL ID={printer["gcode_macro ${t}"].spool_id}`,
                    description: `Select tool ${i}`,
                    variable_spool_id: String(id),
                },
            ])
        ),
        save_variables: { filename: '~/printer_data/config/variables.cfg' },
    }),

    commands: { SAVE_VARIABLE: 'Save arbitrary variables to disk' },

    gcode: {
        ...Object.fromEntries(Object.keys(TOOLS).map((t) => [t, (p) => p.respond(`// ${t} selected`)])),
        SET_GCODE_VARIABLE: (p, { kv }) => {
            const key = `gcode_macro ${kv.MACRO}`
            const variable = String(kv.VARIABLE ?? '').toLowerCase()
            if (!p.o[key]) throw new Error(`Unknown gcode_macro '${kv.MACRO}'`)
            if (!(variable in p.o[key])) throw new Error(`Unknown gcode_macro variable '${variable}'`)
            const value = Number(kv.VALUE)
            p.set(key, { [variable]: Number.isFinite(value) ? value : kv.VALUE })
        },
        SAVE_VARIABLE: (p, { kv }) => {
            const value = Number(kv.VALUE)
            const variables = {
                ...p.o.save_variables.variables,
                [String(kv.VARIABLE).toLowerCase()]: Number.isFinite(value) ? value : kv.VALUE,
            }
            p.set('save_variables', { variables })
        },
    },
}
