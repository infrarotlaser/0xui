<template>
    <div class="ssf">
        <h3 class="set-title ssf__title">{{ title }}</h3>
        <ss-text-field :value="value" :placeholder="placeholder" class="ssf__field" @input="$emit('input', $event)">
            <template #append>
                <ss-button
                    v-if="value"
                    variant="ghost"
                    size="sm"
                    icon-only
                    :icon="icons.X"
                    :label="$t('Buttons.Close')"
                    @click="$emit('input', '')" />
                <ss-icon v-else :icon="icons.Search" :size="16" class="ssf__icon" />
            </template>
        </ss-text-field>
    </div>
</template>

<script lang="ts">
/**
 * A section heading with a clearable search field (the macros tabs'
 * "Macros" + search row). v-model: the search text.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { Search, X } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsIcon, SsTextField } })
export default class SettingsSearchField extends Vue {
    @Prop({ type: String, default: '' }) declare readonly value: string
    @Prop({ type: String, default: '' }) declare readonly title: string
    @Prop({ type: String, default: '' }) declare readonly placeholder: string

    icons = { Search, X }
}
</script>

<style scoped>
.ssf {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    margin: 14px 0 6px;
}
.ssf__title {
    margin: 0 !important;
}
.ssf__field {
    flex: 0 1 260px;
}
.ssf__icon {
    margin-right: 8px;
    color: var(--ss-icon);
}
</style>
