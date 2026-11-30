import Vue from 'vue'
import Vuetify from 'vuetify'
import { Touch, Ripple } from 'vuetify/lib/directives'

Vue.use(Vuetify, {
    directives: { Touch, Ripple },
})

export default new Vuetify({
    theme: {
        dark: true,
        options: { customProperties: true },
        // Stageshow status colors (src/assets/styles/stageshow/tokens.css). Primary is
        // replaced at runtime by the "primary color" UI setting.
        themes: {
            dark: {
                primary: '#3b82f6',
                secondary: '#2a2a2f',
                accent: '#3b82f6',
                info: '#3b82f6',
                success: '#22c55e',
                warning: '#f59e0b',
                error: '#ef4444',
            },
        },
    },
    icons: {
        iconfont: 'mdiSvg',
    },
    breakpoint: {
        mobileBreakpoint: 768,
    },
})
