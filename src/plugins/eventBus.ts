import Vue from 'vue'
export const EventBus = new Vue()

export const CLOSE_CONTEXT_MENU = 'close-context-menu'

/** Open the settings dialog, optionally on a tab (payload: tab name such as 'control'). */
export const OPEN_SETTINGS = 'open-settings'
