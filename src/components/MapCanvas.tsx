import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { MAP_HEIGHT, MAP_WIDTH, NORTH_KOREA_PATH, REGIONS, SIDO_OUTLINES, regionLabel, type Region } from '../data/regions'
import { objectUrl } from '../objectUrl'
import type { PhotoRecord } from '../storage/db'

const MIN_ZOOM = 1
const MAX_ZOOM = 20
const DRAG_THRESHOLD_PX = 4

interface View {
  x: number
  y: number
  k: number
}

const HOME: View = { x: 0, y: 0, k: 1 }

export interface FilledRegion {
  region: Region
  photo: PhotoRecord
}

interface Props {
  filled: FilledRegion[]
  /** A region that already has photos was clicked. */
  onFilledRegionClick: (code: string) => void
  /** An empty region was clicked. */
  onEmptyRegionClick: (code: string) => void
}

/**
 * White background with the 시·군·구 grid of South Korea and a gray outline of North Korea. Regions that have a photo
 * are filled with their cover photo, cut to the region's shape.
 */
export function MapCanvas({ filled, onFilledRegionClick, onEmptyRegionClick }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [view, setView] = useState<View>(HOME)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ startX: number; startY: number; lastX: number; lastY: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = toCanvas(svg, e.clientX, e.clientY)
      setView((v) => zoomAt(v, p.x, p.y, Math.exp(-e.deltaY * 0.0015)))
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return
    drag.current = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false }
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    const svg = svgRef.current
    if (!d || !svg) return
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return
      d.moved = true
      setDragging(true)
      svg.setPointerCapture(e.pointerId)
    }
    const perPixel = 1 / (svg.getScreenCTM()?.a ?? 1)
    const dx = (e.clientX - d.lastX) * perPixel
    const dy = (e.clientY - d.lastY) * perPixel
    d.lastX = e.clientX
    d.lastY = e.clientY
    setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
  }

  function onPointerUp() {
    if (drag.current?.moved) suppressClick.current = true
    drag.current = null
    setDragging(false)
  }

  function zoomButton(factor: number) {
    setView((v) => zoomAt(v, MAP_WIDTH / 2, MAP_HEIGHT / 2, factor))
  }

  return (
    <>
      <svg
        ref={svgRef}
        className={dragging ? 'map dragging' : 'map'}
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          // A drag that ends on a region must not also open it.
          if (suppressClick.current) {
            suppressClick.current = false
            e.stopPropagation()
          }
        }}
      >
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="transparent" />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {/* 0. North Korea: a gray outline only. */}
          <path className="north-korea" d={NORTH_KOREA_PATH} aria-hidden="true" />

          {/* 1. Every 시·군·구 as an empty cell. */}
          {REGIONS.map((region) => (
            <path key={region.code} className="cell" d={region.path} onClick={() => onEmptyRegionClick(region.code)}>
              <title>{regionLabel(region)}</title>
            </path>
          ))}

          {/* 2. Cells with photos, on top of the empty ones. */}
          {filled.map(({ region, photo }) => (
            <RegionFill key={region.code} region={region} photo={photo} onClick={() => onFilledRegionClick(region.code)} />
          ))}

          {/* 3. Borders over everything, so they stay visible on photos. */}
          <g className="borders" aria-hidden="true">
            {REGIONS.map((region) => (
              <path key={region.code} className="border-sigungu" d={region.path} />
            ))}
            {SIDO_OUTLINES.map((sido) => (
              <path key={sido.code} className="border-sido" d={sido.path} />
            ))}
          </g>
        </g>
      </svg>
      <div className="zoom-controls">
        <button type="button" onClick={() => zoomButton(1.6)} aria-label="확대">+</button>
        <button type="button" onClick={() => zoomButton(1 / 1.6)} aria-label="축소">−</button>
        <button type="button" onClick={() => setView(HOME)} aria-label="전체 보기" className="zoom-home">전체</button>
      </div>
    </>
  )
}

function RegionFill({ region, photo, onClick }: { region: Region; photo: PhotoRecord; onClick: () => void }) {
  const clipId = `clip-${region.code}`
  const [x, y, width, height] = region.bbox
  return (
    <g className="filled" onClick={onClick}>
      <title>{regionLabel(region)}</title>
      <clipPath id={clipId}>
        <path d={region.path} />
      </clipPath>
      <image
        href={objectUrl(photo.display)}
        x={x}
        y={y}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${clipId})`}
      />
      <path className="filled-hover" d={region.path} />
    </g>
  )
}

function toCanvas(svg: SVGSVGElement, clientX: number, clientY: number): DOMPoint {
  const ctm = svg.getScreenCTM()
  const point = new DOMPoint(clientX, clientY)
  return ctm ? point.matrixTransform(ctm.inverse()) : point
}

function zoomAt(v: View, px: number, py: number, factor: number): View {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k * factor))
  if (k === MIN_ZOOM) return HOME
  const ratio = k / v.k
  return { k, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio }
}
