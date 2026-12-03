<template>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 500" class="afc-reel" aria-hidden="true">
        <path
            class="afc-reel__rim"
            d="M202.1,0.3h-5v2.3C179,19,165,123.6,165,250s14,231.1,32.2,247.5v2.3h5
          c20.5,0,37.2-111.9,37.2-249.8S222.7,0.3,202.1,0.3z" />
        <path
            class="afc-reel__flange"
            d="M197.1,0.3c20.5,0,37.2,111.9,37.2,249.8s-16.7,249.8-37.2,249.8S160,387.9,160,250
          S176.6,0.3,197.1,0.3z" />
        <path
            class="afc-reel__tube"
            d="M194.6,166.9L194.6,166.9L49.1,167l0,0c6.9,0,12.4,37.2,12.4,83.2c0,44.1-5.1,80.3-11.6,83
          l144.7,0l0,0c6.9,0,12.4-37.2,12.4-83.2C207,204.2,201.4,166.9,194.6,166.9z" />
        <path
            class="afc-reel__filament"
            d="M35,31c18.8-12.1,138-10.4,162.1,0c24.9,10.4,41.1,398.9,0,438.1
          c-37.2,12.2-147.7,11.4-162.1,0C22,458.8,16.2,43,35,31z"
            :style="styleReel" />
        <path
            class="afc-reel__rim"
            d="M42.5,0.3h-5v2.3C19.3,19,5.3,123.6,5.3,250s14,231.1,32.2,247.5v2.3h5
          c20.5,0,37.2-111.9,37.2-249.8S63,0.3,42.5,0.3z" />
        <path
            class="afc-reel__flange"
            d="M37.5,0.3C58,0.3,74.6,112.2,74.6,250S58,499.8,37.5,499.8S0.3,387.9,0.3,250
          S16.9,0.3,37.5,0.3z" />
        <path
            class="afc-reel__hole"
            d="M35.5,171.6c6.5,0,11.6,35.1,11.6,78.4s-5.3,78.4-11.6,78.4S23.9,293.3,23.9,250
          S29,171.6,35.5,171.6z" />
    </svg>
</template>

<script lang="ts">
/**
 * A spool seen from the side (Mainsail AfcFilamentReel): the filament in its
 * color, as thick as the remaining share (down to 37 %, the empty core). The
 * spool itself is drawn in neutral greys so the filament color stands out.
 */
import { Component, Prop, Vue } from 'vue-property-decorator'

@Component
export default class AfcFilamentReel extends Vue {
    @Prop({ type: String, default: '#ff0' }) declare readonly color: string
    @Prop({ type: Number, default: 100 }) declare readonly percent: number

    get styleReel(): Record<string, string> {
        const minScale = 0.37 // 37% is the minimum visible size
        if (this.percent <= 0) return { fill: 'transparent', transform: `scale(1, ${minScale})` }

        const scaleY = minScale + (Math.min(this.percent, 100) / 100) * (1 - minScale)
        return { fill: this.color, transform: `scale(1, ${scaleY})` }
    }
}
</script>

<style scoped>
.afc-reel {
    display: block;
}
.afc-reel__rim {
    fill: var(--ss-fill);
}
.afc-reel__flange {
    fill: var(--ss-icon-faint);
}
.afc-reel__tube {
    fill: var(--ss-raised-2);
}
.afc-reel__hole {
    fill: var(--ss-well);
}
.afc-reel__filament {
    transform-origin: 128px 250px;
    transition:
        transform var(--ss-d-smooth) var(--ss-e-smooth),
        fill 0.25s ease;
}
</style>
