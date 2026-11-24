// Builds src/data/regions.json: the 시·군·구 cells, 시·도 borders and the
// North Korea outline, already projected onto the map canvas.
//
// Sources:
// - South Korea: Statistics Korea SGIS boundaries (KOGL Type 1), processed by
//   vuski/admdongkor (https://github.com/vuski/admdongkor), CC BY 4.0.
// - North Korea outline: Natural Earth 1:10m countries (public domain).
//
// Usage: npm run build:regions
// Raw files are downloaded into data-src/, which is not committed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { geoMercator, geoPath } from 'd3-geo'
import mapshaper from 'mapshaper'

const VERSION = 'ver20261001'
const SOUTH_URL = `https://raw.githubusercontent.com/vuski/admdongkor/HEAD/${VERSION}/HangJeongDong_${VERSION}.geojson`
const SOUTH_PATH = `data-src/HangJeongDong_${VERSION}.geojson`
const WORLD_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson'
const WORLD_PATH = 'data-src/ne_10m_admin_0_countries.geojson'
const OUT_PATH = 'src/data/regions.json'

// Canvas width of the generated paths. The height follows from the shape of
// the peninsula. The app scales the SVG to fit the screen.
const WIDTH = 1000
const PADDING = 20

// 특별시·광역시 are one region each, including their 군 (e.g. 대구 = 구 + 달성군 + 군위군).
const WHOLE_CITY_SIDOS = ['11', '26', '27', '28', '30', '31']

// The former 광주광역시 is part of 전남광주통합특별시 in this data. Its 구 become one region.
const GWANGJU = { code: '12200', name: '광주', districts: ['12210', '12240', '12270', '12300', '12330'] }

// Other cities with general districts (e.g. 수원시장안구) become the city (수원시).
const DISTRICT_OF_CITY = /^(.+?시).+구$/

// Gaps between the North Korea outline and South Korea narrower than this are filled.
const DMZ_GAP_KM = 5

function regionOf(p) {
  if (WHOLE_CITY_SIDOS.includes(p.sido)) return { code: `${p.sido}000`, name: p.sidonm }
  if (GWANGJU.districts.includes(p.sgg)) return { code: GWANGJU.code, name: GWANGJU.name }
  const district = DISTRICT_OF_CITY.exec(p.sggnm)
  if (district) return { code: `${p.sgg.slice(0, 4)}0`, name: district[1] }
  return { code: p.sgg, name: p.sggnm }
}

async function load(url, path) {
  if (!existsSync(path)) {
    console.log(`Downloading ${url}`)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Download failed: ${res.status} ${url}`)
    mkdirSync('data-src', { recursive: true })
    writeFileSync(path, Buffer.from(await res.arrayBuffer()))
  }
  return readFileSync(path, 'utf8')
}

// d3-geo treats a polygon as spherical: the outer ring must run clockwise and
// holes counter-clockwise. mapshaper emits the opposite order, which d3 reads
// as "the whole globe except this region".
function signedArea(ring) {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[i][0] - ring[j][0]) * (ring[i][1] + ring[j][1])
  }
  return sum // > 0 means clockwise (x = longitude, y = latitude)
}

function rewindPolygon(rings) {
  return rings.map((ring, i) => {
    const clockwise = signedArea(ring) > 0
    const wantClockwise = i === 0
    return clockwise === wantClockwise ? ring : [...ring].reverse()
  })
}

function rewind(geometry) {
  if (geometry.type === 'Polygon') return { ...geometry, coordinates: rewindPolygon(geometry.coordinates) }
  if (geometry.type === 'MultiPolygon') return { ...geometry, coordinates: geometry.coordinates.map(rewindPolygon) }
  return geometry
}

async function run(commands, files) {
  const output = await mapshaper.applyCommands(commands, files)
  const json = JSON.parse(output['out.geojson'])
  // Layers without attributes come back as a GeometryCollection.
  if (json.type === 'GeometryCollection') {
    return { type: 'FeatureCollection', features: json.geometries.map((geometry) => ({ type: 'Feature', properties: {}, geometry })) }
  }
  return json
}

async function main() {
  // 1. 시·군·구 cells from the 행정동 boundaries.
  const south = JSON.parse(await load(SOUTH_URL, SOUTH_PATH))
  const aliases = {} // old 시·군·구 code → merged region code
  for (const f of south.features) {
    const p = f.properties
    const region = regionOf(p)
    if (p.sgg !== region.code) aliases[p.sgg] = region.code
    f.properties = { code: region.code, name: region.name, sido: p.sido, sidonm: p.sidonm }
  }
  const regions = await run(
    '-i in.geojson -dissolve code copy-fields=name,sido,sidonm -simplify 4% keep-shapes -o out.geojson format=geojson',
    { 'in.geojson': JSON.stringify(south) },
  )
  const regionsText = JSON.stringify(regions)

  // 2. 시·도 borders, from the simplified cells so the lines match exactly.
  const sidos = await run('-i in.geojson -dissolve sido copy-fields=sidonm -o out.geojson format=geojson', {
    'in.geojson': regionsText,
  })

  // 3. North Korea. Natural Earth's border and the SGIS boundary do not line up
  //    along the DMZ, which leaves white slivers between the two. Land (per
  //    Natural Earth) within DMZ_GAP_KM of both countries is given to North
  //    Korea; sea is left alone so the coasts do not bulge. Then
  //    South Korea is cut out, so North Korea's southern edge uses exactly the
  //    same points as South Korea's northern edge. Nothing is simplified after
  //    the cut, or the edges would drift apart again.
  const world = await load(WORLD_URL, WORLD_PATH)
  const prk = await run(
    `-i world.geojson -filter "ADM0_A3 == 'PRK'" -simplify 15% keep-shapes -o out.geojson format=geojson`,
    { 'world.geojson': world },
  )
  if (prk.features.length === 0) throw new Error('North Korea not found in Natural Earth data')
  const southLand = await run('-i in.geojson -dissolve -o out.geojson format=geojson', { 'in.geojson': regionsText })
  const peninsulaLand = await run(
    `-i world.geojson -filter "ADM0_A3 == 'PRK' || ADM0_A3 == 'KOR'" -dissolve -o out.geojson format=geojson`,
    { 'world.geojson': world },
  )
  const prkText = JSON.stringify(prk)
  const southText = JSON.stringify(southLand)
  const gap = await run(
    [
      '-i prk.geojson south.geojson land.geojson combine-files',
      `-buffer radius=${DMZ_GAP_KM}km target=prk`,
      `-buffer radius=${DMZ_GAP_KM}km target=south`,
      '-clip south target=prk',
      '-clip land target=prk',
      '-o out.geojson format=geojson target=prk',
    ].join(' '),
    { 'prk.geojson': prkText, 'south.geojson': southText, 'land.geojson': JSON.stringify(peninsulaLand) },
  )
  const north = await run(
    [
      '-i prk.geojson gap.geojson south.geojson combine-files',
      '-merge-layers target=prk,gap name=north force',
      '-dissolve target=north',
      '-erase south target=north',
      '-o out.geojson format=geojson target=north',
    ].join(' '),
    { 'prk.geojson': prkText, 'gap.geojson': JSON.stringify(gap), 'south.geojson': southText },
  )

  for (const f of [...regions.features, ...sidos.features, ...north.features]) f.geometry = rewind(f.geometry)

  // 4. Project the whole peninsula onto a canvas WIDTH wide.
  const peninsula = { type: 'FeatureCollection', features: [...regions.features, ...north.features] }
  const projection = geoMercator().fitWidth(WIDTH - 2 * PADDING, peninsula)
  const [[x0, y0], [, y1]] = geoPath(projection).bounds(peninsula)
  const [tx, ty] = projection.translate()
  projection.translate([tx + PADDING - x0, ty + PADDING - y0])
  const height = Math.ceil(y1 - y0 + 2 * PADDING)
  const path = geoPath(projection).digits(1)
  const round = (v) => Math.round(v * 10) / 10

  const regionResult = regions.features
    .map((f) => {
      const [[bx0, by0], [bx1, by1]] = path.bounds(f)
      return {
        code: f.properties.code,
        name: f.properties.name,
        sidoCode: f.properties.sido,
        sidoName: f.properties.sidonm,
        path: path(f),
        bbox: [bx0, by0, bx1 - bx0, by1 - by0].map(round),
        center: path.centroid(f).map(round),
      }
    })
    .sort((a, b) => a.code.localeCompare(b.code))

  const sidoResult = sidos.features
    .map((f) => ({ code: f.properties.sido, name: f.properties.sidonm, path: path(f) }))
    .sort((a, b) => a.code.localeCompare(b.code))

  const northKorea = north.features.map((f) => path(f)).join('')

  mkdirSync('src/data', { recursive: true })
  writeFileSync(
    OUT_PATH,
    JSON.stringify({
      version: VERSION,
      width: WIDTH,
      height,
      regions: regionResult,
      sidos: sidoResult,
      northKorea,
      aliases,
    }),
  )
  console.log(
    `Wrote ${regionResult.length} regions, ${sidoResult.length} 시·도 borders, North Korea outline and ` +
      `${Object.keys(aliases).length} code aliases to ${OUT_PATH} (canvas ${WIDTH}x${height})`,
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
