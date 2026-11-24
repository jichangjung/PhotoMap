import data from './regions.json'

/** A 시·군·구 with its outline, already projected onto the map canvas. */
export interface Region {
  code: string
  name: string
  sidoCode: string
  sidoName: string
  /** SVG path in map canvas coordinates. */
  path: string
  /** [x, y, width, height] in map canvas coordinates. */
  bbox: [number, number, number, number]
  center: [number, number]
}

/** A 시·도 outline, used only for drawing its border. */
export interface SidoOutline {
  code: string
  name: string
  path: string
}

export interface Sido {
  code: string
  name: string
  regions: Region[]
}

export const MAP_WIDTH: number = data.width
export const MAP_HEIGHT: number = data.height
export const REGIONS = data.regions as unknown as Region[]
export const SIDO_OUTLINES = data.sidos as SidoOutline[]
/** North Korea as one SVG path. Drawn in gray only; photos cannot be added there. */
export const NORTH_KOREA_PATH: string = data.northKorea
/** Old 시·군·구 code → current region code, for photos saved before regions were merged. */
export const REGION_ALIASES = data.aliases as Record<string, string>
export const REGION_BY_CODE = new Map(REGIONS.map((r) => [r.code, r]))

export const SIDOS: Sido[] = (() => {
  const byCode = new Map<string, Sido>()
  for (const region of REGIONS) {
    let sido = byCode.get(region.sidoCode)
    if (!sido) {
      sido = { code: region.sidoCode, name: region.sidoName, regions: [] }
      byCode.set(region.sidoCode, sido)
    }
    sido.regions.push(region)
  }
  return [...byCode.values()]
})()

/** "전북특별자치도 군산시", or just "서울특별시" when the region is the whole 시·도. */
export function regionLabel(region: Region): string {
  return region.name === region.sidoName ? region.name : `${region.sidoName} ${region.name}`
}

/**
 * Regions matching the query, e.g. "군산" → 군산시. Regions whose own name
 * matches come before regions that only match by 시·도 name, so "광주" lists
 * 경기도 광주시 ahead of the districts of 전남광주통합특별시.
 */
export function searchRegions(query: string, limit = 8): Region[] {
  const q = query.replace(/\s+/g, '')
  if (!q) return []
  const rank = (r: Region) => {
    if (r.name.startsWith(q)) return 0
    if (r.name.includes(q)) return 1
    if ((r.sidoName + r.name).includes(q)) return 2
    return -1
  }
  return REGIONS.map((r) => ({ r, score: rank(r) }))
    .filter((m) => m.score >= 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((m) => m.r)
}
