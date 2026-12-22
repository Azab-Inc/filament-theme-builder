export default function createPreviewOwnership(document, CSS) {
    const marker = 'data-ftb-unique-id'
    const bridgeAssignedTargets = new Map()
    let assignments = []

    function hasApplicationOwnedIdCollision(id, target) {
        return [...document.querySelectorAll(`[id="${CSS.escape(id)}"]`)]
            .some(node => node !== target && node.getAttribute(marker) !== 'true')
    }

    function clear() {
        // A morph can leave the original detached and a marked clone in the DOM.
        const ids = new Set(bridgeAssignedTargets.values())
        const live = [...document.querySelectorAll(`[${marker}="true"]`)].filter(node => ids.has(node.id))
        for (const node of new Set([...bridgeAssignedTargets.keys(), ...live])) {
            if (node.getAttribute(marker) !== 'true') continue
            if (ids.has(node.id)) node.removeAttribute('id')
            node.removeAttribute(marker)
        }
        bridgeAssignedTargets.clear()
    }

    function applyUniqueElementIds(next) {
        assignments = next
        clear()
        for (const assignment of assignments) {
            const target = document.querySelectorAll(assignment.sourceSelector)[assignment.matchIndex]
            if (!target || target.id || hasApplicationOwnedIdCollision(assignment.id, target)) continue
            target.id = assignment.id
            target.setAttribute(marker, 'true')
            bridgeAssignedTargets.set(target, assignment.id)
        }
    }

    function reconcile() {
        let missing = false
        for (const assignment of assignments) {
            const target = document.querySelectorAll(assignment.sourceSelector)[assignment.matchIndex]
            if (target && hasApplicationOwnedIdCollision(assignment.id, target)) {
                clear()
                return
            }
            if (!target || target.id !== assignment.id || target.getAttribute(marker) !== 'true') missing = true
        }
        if (missing) applyUniqueElementIds(assignments)
    }

    return {
        apply: applyUniqueElementIds, reconcile, hasApplicationOwnedIdCollision,
        desired: () => assignments,
        ids: () => new Set(bridgeAssignedTargets.values()),
        selector: selector => selector.replace(/^(#[A-Za-z][A-Za-z0-9_-]{0,63})/, '$1:where([data-ftb-unique-id="true"])'),
    }
}
