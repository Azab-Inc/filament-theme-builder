<script setup lang="ts">
import { onMounted, onUnmounted, ref, type Ref } from 'vue'
defineProps<{ label: string; ariaLabel: string }>()
const menu: Ref<HTMLDetailsElement | null> = ref<HTMLDetailsElement | null>(null)
function fitPanel(): void {
  const root: HTMLDetailsElement | null = menu.value
  if (!root?.open) return
  const panel: HTMLElement | null = root.querySelector('.toolbar-menu__panel')
  if (!panel) return
  const anchor: DOMRect = root.getBoundingClientRect()
  const zoom: number = anchor.width / root.offsetWidth || 1
  const gap: number = 4 * zoom
  panel.style.setProperty('--menu-width', `${(innerWidth - gap * 2) / zoom}px`)
  panel.style.setProperty('--menu-shift', '0px')
  const bounds: DOMRect = panel.getBoundingClientRect()
  const shift: number = Math.max(gap - bounds.left, Math.min(0, innerWidth - gap - bounds.right))
  panel.style.setProperty('--menu-shift', `${shift / zoom}px`)
  panel.style.setProperty('--menu-height', `${Math.max(0, innerHeight - bounds.top - gap) / zoom}px`)
}
function dismissOutside(event: PointerEvent): void {
  const modals: NodeListOf<HTMLDialogElement> = document.querySelectorAll<HTMLDialogElement>('[data-toolbar-menu-modal]')
  if (Array.from(modals).some((modal: HTMLDialogElement): boolean => modal.open)) return
  const target: Node | null = event.target as Node | null
  if (target && !menu.value?.contains(target)) menu.value?.removeAttribute('open')
  if (target) document.querySelectorAll<HTMLDetailsElement>('[data-toolbar-menu][open]').forEach((item: HTMLDetailsElement): void => {
    if (item !== menu.value && !item.contains(target)) item.removeAttribute('open')
  })
}
function dismissEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !menu.value?.open) return
  event.preventDefault()
  menu.value.removeAttribute('open')
  menu.value.querySelector('summary')?.focus()
}
function closeAfterAction(event: MouseEvent): void {
  const target: Element | null = event.target as Element | null
  if (!target?.closest('button') || target.closest('[data-local-theme-manager], [data-theme-preset-manager], [data-theme-share-manager], [aria-label="Local client pairing"]')) return
  menu.value?.removeAttribute('open')
}
function keepMenusExclusive(): void {
  if (!menu.value?.open) return
  fitPanel()
  document.querySelectorAll<HTMLDetailsElement>('[data-toolbar-menu][open]').forEach((item: HTMLDetailsElement): void => {
    if (item !== menu.value) item.removeAttribute('open')
  })
}
onMounted((): void => {
  window.addEventListener('resize', fitPanel)
  document.addEventListener('pointerdown', dismissOutside, true)
  document.addEventListener('keydown', dismissEscape)
})
onUnmounted((): void => {
  window.removeEventListener('resize', fitPanel)
  document.removeEventListener('pointerdown', dismissOutside, true)
  document.removeEventListener('keydown', dismissEscape)
})
</script>

<template>
  <details ref="menu" class="toolbar-menu" data-toolbar-menu @toggle="keepMenusExclusive">
    <summary :aria-label="ariaLabel" :data-tour="label === 'Tools' ? 'tools' : label === 'Export' ? 'exports' : undefined">{{ label }}</summary>
    <div class="toolbar-menu__panel toolbar-menu__panel--refined" :class="{ 'tools-menu--sections': label === 'Tools' }" @click="closeAfterAction"><slot /></div>
  </details>
</template>
