<template>
    <span>
        <ss-button
            v-if="!hideActivator"
            icon-only
            variant="ghost"
            :icon="icons.CircleHelp"
            :label="$t('Console.CommandList')"
            @click="isOpen = true" />
        <ss-dialog
            v-model="isOpen"
            :title="$t('Console.CommandList')"
            :width="600"
            flush
            card-class="command-help-dialog">
            <template #icon><ss-icon :icon="icons.CircleHelp" :size="18" class="mch__icon" /></template>
            <div class="mch">
                <div class="mch__search">
                    <ss-text-field ref="search" v-model="cmdListSearch" :placeholder="$t('Console.Search')">
                        <template v-if="cmdListSearch" #append>
                            <ss-button
                                variant="ghost"
                                size="sm"
                                icon-only
                                :icon="icons.X"
                                :label="$t('Ss.Console.ClearSearch')"
                                @click="cmdListSearch = ''" />
                        </template>
                    </ss-text-field>
                </div>
                <ul class="mch__list">
                    <li v-for="command of helplistFiltered" :key="command">
                        <button type="button" class="mch__cmd" @click="onCommand(command)">
                            <span class="mch__name">{{ command }}</span>
                            <span v-if="commands[command] && commands[command].help" class="mch__help">
                                {{ commands[command].help }}
                            </span>
                        </button>
                    </li>
                </ul>
            </div>
        </ss-dialog>
    </span>
</template>

<script lang="ts">
/**
 * The mini console's command list (Mainsail CommandHelpModal in toolbar
 * mode): every G-code command Klipper knows with its help text, filtered by
 * a search; choosing one puts it in the input (`onCommand`). The Console page
 * keeps the original CommandHelpModal.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { CircleHelp, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class MiniconsoleCommandHelp extends Mixins(BaseMixin) {
    icons = { CircleHelp, X }

    cmdListSearch = ''
    @Prop({ type: Boolean, default: false }) declare readonly hideActivator: boolean

    isOpen = false

    get commands(): { [key: string]: { help?: string } } {
        return this.$store.state.printer.gcode?.commands ?? {}
    }

    get helplistFiltered(): string[] {
        return Object.keys(this.commands)
            .filter((cmd) => cmd.includes(this.cmdListSearch.toUpperCase()))
            .sort((a, b) => a.localeCompare(b))
    }

    /** Opens the list (for a menu item when the activator is hidden). */
    open(): void {
        this.isOpen = true
    }

    @Watch('isOpen')
    onIsOpen(val: boolean): void {
        if (val) {
            window.setTimeout(() => (this.$refs.search as SsTextField | undefined)?.focus(), 60)
            return
        }
        this.cmdListSearch = ''
    }

    onCommand(gcode: string): void {
        this.$emit('onCommand', gcode)
        this.isOpen = false
    }
}
</script>

<style scoped>
.mch {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    max-height: min(70vh, 560px);
    font-family: var(--ss-font);
}
.mch__icon {
    color: var(--ss-icon);
}
.mch__search {
    padding: 4px 20px 12px;
    border-bottom: 1px solid var(--ss-line-faint);
}
.mch__list {
    margin: 0;
    padding: 6px 8px 10px;
    overflow-y: auto;
    list-style: none;
}
.mch__cmd {
    display: grid;
    gap: 2px;
    width: 100%;
    padding: 8px 12px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.12s ease;
}
.mch__cmd:hover {
    background: var(--ss-ink-2);
}
.mch__cmd:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.mch__name {
    color: var(--ss-accent-text);
    font: 600 12.5px var(--ss-mono);
}
.mch__help {
    color: var(--ss-text-faint);
    font-size: 12px;
    line-height: 1.45;
}
</style>
