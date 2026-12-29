import {test} from '@playwright/test'

export function observeCoverage(id: string, projection: string, mode: 'Light' | 'Dark' | 'both', kind: 'paint' | 'alias' | 'export'): void {
  test.info().annotations.push({type:'coverage-target',description:JSON.stringify({id,projection,mode,kind})})
}
