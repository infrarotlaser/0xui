import { describe, expect, it } from 'vitest'
import {
    backupName,
    collapseUnchanged,
    diffConfigs,
    lineDiff,
    parseBackupName,
    parseConfig,
    summarizeDiff,
} from '@/plugins/configHistory'

const BASE = `# Voron 2.4 350
[include mainsail.cfg]
[include macros/*.cfg]

[printer]
kinematics: corexy
max_velocity: 300
max_accel: 6000   # was 5000 before the belts were tensioned
max_z_velocity: 15

#####################################################################
#   Extruder
#####################################################################

[extruder]
step_pin: EBBCan:gpio18
rotation_distance: 22.6789511
#control: pid
#pid_kp: 26.213
nozzle_diameter: 0.400
pressure_advance = 0.035

[gcode_macro PRINT_START]
description: Heat, home, level and prime
gcode:
    {% set bed = params.BED|default(100)|int %}
    M190 S{bed}
    G28

    # level the gantry
    QUAD_GANTRY_LEVEL
    G28 Z
    G1 X10 Y10 Z0.3 F9000   ; prime line

[stepper_z]
position_max: 330
`

const SAVE_CONFIG = (kp: string, offset: string, mesh: string[]) => `
#*# <---------------------- SAVE_CONFIG ---------------------->
#*# DO NOT EDIT THIS BLOCK OR BELOW. The contents are auto-generated.
#*#
#*# [extruder]
#*# control = pid
#*# pid_kp = ${kp}
#*# pid_ki = 1.912
#*# pid_kd = 89.834
#*#
#*# [beacon]
#*# z_offset = ${offset}
#*#
#*# [bed_mesh default]
#*# version = 1
#*# points =
${mesh.map((row) => `#*# \t  ${row}`).join('\n')}
#*# x_count = 3
#*# y_count = 3
#*# mesh_x_pps = 2
#*# mesh_y_pps = 2
#*# algo = bicubic
#*# tension = 0.2
#*# min_x = 25.0
#*# max_x = 325.0
#*# min_y = 25.0
#*# max_y = 325.0
`

const MESH_A = ['0.012500, 0.002500, -0.017500', '0.020000, 0.000000, -0.010000', '0.035000, 0.015000, 0.005000']
const MESH_B = ['0.010000, 0.002500, -0.015000', '0.020000, 0.000000, -0.010000', '0.031250, 0.012500, 0.002500']

describe('parseConfig', () => {
    const parsed = parseConfig(BASE + SAVE_CONFIG('26.213', '1.985', MESH_A))
    const section = (name: string, saveConfig = false) =>
        parsed.sections.find((s) => s.name === name && s.saveConfig === saveConfig)

    it('reads sections, options and include lines in order', () => {
        expect(parsed.sections.filter((s) => !s.saveConfig).map((s) => s.name)).toEqual([
            'include mainsail.cfg',
            'include macros/*.cfg',
            'printer',
            'extruder',
            'gcode_macro PRINT_START',
            'stepper_z',
        ])
        expect(section('include mainsail.cfg')?.include).toBe(true)
        expect(section('printer')?.options.map((o) => o.key)).toEqual([
            'kinematics',
            'max_velocity',
            'max_accel',
            'max_z_velocity',
        ])
    })

    it('drops comments like Klipper does', () => {
        expect(section('printer')?.options.find((o) => o.key === 'max_accel')?.value).toBe('6000')
        // commented-out options are not options
        expect(section('extruder')?.options.map((o) => o.key)).not.toContain('pid_kp')
        // either separator works
        expect(section('extruder')?.options.find((o) => o.key === 'pressure_advance')?.value).toBe('0.035')
    })

    it('keeps multi-line values together, blank lines and indentation included', () => {
        const gcode = section('gcode_macro PRINT_START')?.options.find((o) => o.key === 'gcode')
        expect(gcode?.multiline).toBe(true)
        expect(gcode?.value.split('\n')).toEqual([
            '{% set bed = params.BED|default(100)|int %}',
            'M190 S{bed}',
            'G28',
            '',
            'QUAD_GANTRY_LEVEL',
            'G28 Z',
            'G1 X10 Y10 Z0.3 F9000',
        ])
        // the raw lines keep the comments, dedented
        expect(gcode?.raw).toContain('# level the gantry')
        expect(gcode?.raw).toContain('G1 X10 Y10 Z0.3 F9000   ; prime line')
        expect(gcode?.raw[0]).toBe('{% set bed = params.BED|default(100)|int %}')
        // the divider comment after the value is not part of it, and the next section still parses
        expect(section('stepper_z')?.options[0]).toMatchObject({ key: 'position_max', value: '330' })
    })

    it('parses the SAVE_CONFIG block as sections of its own', () => {
        const auto = parsed.sections.filter((s) => s.saveConfig).map((s) => s.name)
        expect(auto).toEqual(['extruder', 'beacon', 'bed_mesh default'])
        expect(section('extruder', true)?.options.find((o) => o.key === 'pid_kp')?.value).toBe('26.213')
        expect(section('beacon', true)?.options[0]).toMatchObject({ key: 'z_offset', value: '1.985' })
        const points = section('bed_mesh default', true)?.options.find((o) => o.key === 'points')
        expect(points?.multiline).toBe(true)
        expect(points?.value.split('\n')).toEqual(MESH_A)
    })

    it('merges a section that appears twice and lets the later value win', () => {
        const twice = parseConfig('[printer]\nmax_accel: 3000\n\n[printer]\nmax_accel: 5000\nmax_velocity: 250\n')
        expect(twice.sections).toHaveLength(1)
        expect(twice.sections[0].options.map((o) => [o.key, o.value])).toEqual([
            ['max_accel', '5000'],
            ['max_velocity', '250'],
        ])
    })

    it('handles Windows line endings and lowercases option names', () => {
        const crlf = parseConfig('[tmc2209 stepper_x]\r\ndriver_SGTHRS: 95\r\nrun_current: 0.8\r\n')
        expect(crlf.sections[0].options.map((o) => [o.key, o.value])).toEqual([
            ['driver_sgthrs', '95'],
            ['run_current', '0.8'],
        ])
    })
})

describe('diffConfigs', () => {
    it('reports nothing for identical files and for comment-only edits', () => {
        const a = parseConfig(BASE + SAVE_CONFIG('26.213', '1.985', MESH_A))
        expect(diffConfigs(a, a).sections).toEqual([])
        const commented = BASE.replace('# was 5000 before the belts were tensioned', '# tuned').replace(
            '    # level the gantry\n',
            ''
        )
        expect(diffConfigs(parseConfig(BASE), parseConfig(commented)).sections).toEqual([])
    })

    it('finds changed PID values, z_offset and the bed mesh after a SAVE_CONFIG', () => {
        const before = parseConfig(BASE + SAVE_CONFIG('26.213', '1.985', MESH_A))
        const after = parseConfig(BASE + SAVE_CONFIG('24.880', '2.035', MESH_B))
        const diff = diffConfigs(before, after)

        expect(diff.sections.map((s) => [s.name, s.status])).toEqual([
            ['extruder', 'changed'],
            ['beacon', 'changed'],
            ['bed_mesh default', 'changed'],
        ])
        expect(diff.sections[0].options).toEqual([
            {
                key: 'pid_kp',
                status: 'changed',
                old: '26.213',
                new: '24.880',
                multiline: false,
                lines: null,
                saveConfig: true,
            },
        ])
        expect(diff.sections[1].options[0]).toMatchObject({ key: 'z_offset', old: '1.985', new: '2.035' })

        const mesh = diff.sections[2]
        expect(mesh.options).toEqual([])
        expect(mesh.mesh).toEqual({
            profile: 'default',
            old: { xCount: 3, yCount: 3, range: 0.0525 },
            new: { xCount: 3, yCount: 3, range: 0.0463 },
        })
        expect(summarizeDiff(diff)).toEqual([
            { kind: 'pid', name: 'extruder' },
            { kind: 'option', name: 'z_offset' },
            { kind: 'mesh', name: 'default', status: 'changed' },
        ])
    })

    it('compares what Klipper uses when a value moves into the SAVE_CONFIG block', () => {
        // Klipper comments out [extruder] pid_kp above and writes the new one below
        const before = parseConfig('[extruder]\ncontrol: pid\npid_kp: 26.213\nmax_temp: 300\n')
        const after = parseConfig(
            '[extruder]\n#control: pid\n#pid_kp: 26.213\nmax_temp: 300\n' +
                '\n#*# <---------------------- SAVE_CONFIG ---------------------->\n' +
                '#*# DO NOT EDIT THIS BLOCK OR BELOW. The contents are auto-generated.\n#*#\n' +
                '#*# [extruder]\n#*# control = pid\n#*# pid_kp = 24.880\n'
        )
        const diff = diffConfigs(before, after)
        expect(diff.sections).toHaveLength(1)
        expect(diff.sections[0]).toMatchObject({ name: 'extruder', status: 'changed', saveConfig: false })
        expect(diff.sections[0].options).toMatchObject([
            { key: 'pid_kp', status: 'changed', old: '26.213', new: '24.880', saveConfig: true },
        ])
    })

    it('reports added and removed sections, options and includes', () => {
        const before = parseConfig(BASE)
        const after = parseConfig(
            BASE.replace('[include macros/*.cfg]\n', '')
                .replace('max_accel: 6000   # was 5000 before the belts were tensioned', 'max_accel: 7000')
                .replace('max_z_velocity: 15\n', 'max_z_velocity: 15\nmax_z_accel: 350\n')
                .replace('pressure_advance = 0.035\n', '') +
                '\n[input_shaper]\nshaper_freq_x: 61.8\nshaper_type_x: mzv\n'
        )
        const diff = diffConfigs(before, after)
        expect(diff.sections.map((s) => [s.name, s.status])).toEqual([
            ['printer', 'changed'],
            ['extruder', 'changed'],
            ['input_shaper', 'added'],
            ['include macros/*.cfg', 'removed'],
        ])
        expect(diff.sections[0].options.map((o) => [o.key, o.status, o.old, o.new])).toEqual([
            ['max_accel', 'changed', '6000', '7000'],
            ['max_z_accel', 'added', null, '350'],
        ])
        expect(diff.sections[1].options).toMatchObject([{ key: 'pressure_advance', status: 'removed', old: '0.035' }])
        expect(diff.sections[2].options.map((o) => o.key)).toEqual(['shaper_freq_x', 'shaper_type_x'])
        expect(diff.sections[3].include).toBe(true)
        expect(summarizeDiff(diff)).toEqual([
            { kind: 'option', name: 'max_accel' },
            { kind: 'option', name: 'max_z_accel' },
            { kind: 'option', name: 'pressure_advance' },
            { kind: 'section', name: 'input_shaper', status: 'added' },
            { kind: 'section', name: 'include macros/*.cfg', status: 'removed' },
        ])
    })

    it('shows a changed macro as one entry with a line diff', () => {
        const after = BASE.replace('    G28 Z\n', '    G28 Z\n    BED_MESH_CALIBRATE ADAPTIVE=1\n').replace(
            'M190 S{bed}',
            'M190 S{bed}  ; wait for the bed'
        )
        const diff = diffConfigs(parseConfig(BASE), parseConfig(after))
        expect(diff.sections).toHaveLength(1)
        const gcode = diff.sections[0].options[0]
        expect(gcode).toMatchObject({ key: 'gcode', status: 'changed', multiline: true })
        expect(gcode.lines?.filter((l) => l.type !== 'same')).toEqual([
            { type: 'del', text: 'M190 S{bed}' },
            { type: 'add', text: 'M190 S{bed}  ; wait for the bed' },
            { type: 'add', text: 'BED_MESH_CALIBRATE ADAPTIVE=1' },
        ])
        expect(summarizeDiff(diff)).toEqual([{ kind: 'macro', name: 'PRINT_START' }])
    })

    it('treats a new or deleted mesh profile as one entry', () => {
        const withMesh = parseConfig(BASE + SAVE_CONFIG('26.213', '1.985', MESH_A))
        const extra = parseConfig(
            BASE +
                SAVE_CONFIG('26.213', '1.985', MESH_A) +
                '#*#\n#*# [bed_mesh ASA-110C]\n#*# version = 1\n#*# points =\n#*# \t  0.1, 0.2\n#*# \t  0.0, 0.3\n#*# x_count = 2\n#*# y_count = 2\n'
        )
        const added = diffConfigs(withMesh, extra)
        expect(added.sections).toMatchObject([
            {
                name: 'bed_mesh ASA-110C',
                status: 'added',
                saveConfig: true,
                options: [],
                mesh: { profile: 'ASA-110C', old: null, new: { xCount: 2, yCount: 2, range: 0.3 } },
            },
        ])
        const removed = diffConfigs(extra, withMesh)
        expect(summarizeDiff(removed)).toEqual([{ kind: 'mesh', name: 'ASA-110C', status: 'removed' }])
    })

    it('names a section with many changes instead of listing each option', () => {
        const before = parseConfig(
            '[beacon model default]\nmodel_coef = 1\nmodel_domain = 2\nmodel_range = 3\nmodel_temp = 4\n'
        )
        const after = parseConfig(
            '[beacon model default]\nmodel_coef = 5\nmodel_domain = 6\nmodel_range = 7\nmodel_temp = 8\n'
        )
        expect(summarizeDiff(diffConfigs(before, after))).toEqual([
            { kind: 'section', name: 'beacon model default', status: 'changed' },
        ])
    })
})

describe('lineDiff and collapseUnchanged', () => {
    it('diffs lines by longest common subsequence', () => {
        expect(lineDiff(['a', 'b', 'c', 'd'], ['a', 'c', 'x', 'd'])).toEqual([
            { type: 'same', text: 'a' },
            { type: 'del', text: 'b' },
            { type: 'same', text: 'c' },
            { type: 'add', text: 'x' },
            { type: 'same', text: 'd' },
        ])
        expect(lineDiff([], ['a'])).toEqual([{ type: 'add', text: 'a' }])
    })

    it('folds long unchanged runs and keeps context around changes', () => {
        const a = Array.from({ length: 20 }, (_, i) => `G1 X${i}`)
        const b = [...a]
        b[10] = 'G1 X10 F3000'
        const items = collapseUnchanged(lineDiff(a, b), 2)
        expect(items).toEqual([
            { type: 'skip', count: 8 },
            { type: 'same', text: 'G1 X8' },
            { type: 'same', text: 'G1 X9' },
            { type: 'del', text: 'G1 X10' },
            { type: 'add', text: 'G1 X10 F3000' },
            { type: 'same', text: 'G1 X11' },
            { type: 'same', text: 'G1 X12' },
            { type: 'skip', count: 7 },
        ])
        // a single unchanged line is shown rather than folded
        const short = collapseUnchanged(lineDiff(['a', 'b', 'c', 'd'], ['x', 'b', 'c', 'y']), 1)
        expect(short.map((i) => i.type)).toEqual(['del', 'add', 'same', 'same', 'del', 'add'])
    })
})

describe('backup names', () => {
    it('reads the date from a Klipper backup name', () => {
        expect(parseBackupName('printer-20261124_183005.cfg')).toEqual(new Date(2026, 10, 24, 18, 30, 5))
        expect(parseBackupName('printer.cfg')).toBeNull()
        expect(parseBackupName('printer-20261124-183005.cfg')).toBeNull()
        expect(parseBackupName('printer-20261340_256199.cfg')).toBeNull()
        expect(parseBackupName('crowsnest.conf.2026-11-24-1830')).toBeNull()
    })

    it('writes names that read back to the same date', () => {
        const date = new Date(2026, 0, 2, 3, 4, 5)
        expect(backupName(date)).toBe('printer-20260102_030405.cfg')
        expect(parseBackupName(backupName(date))).toEqual(date)
    })
})
