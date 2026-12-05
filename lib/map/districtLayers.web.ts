import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { allAreaPoints } from '@/lib/cities/areas';
import type { MapCoverage } from '@/lib/constants';
import { CITY_BOUNDARY_STYLE, REGION_BOUNDARY_STYLE } from '@/lib/map/boundaryConstants';
import {
  getCityDistrictCollection,
  getCountryOutlineCollection,
  getCoveredCityOutlineCollection,
  getRegionDistrictCollection,
} from '@/lib/map/districtBoundaries';

const CITY_SOURCE_ID = 'tashkent-city-districts';
const REGION_SOURCE_ID = 'tashkent-region-districts';
const CITY_FILL_LAYER_ID = 'tashkent-city-fill';
const CITY_LINE_LAYER_ID = 'tashkent-city-line';
const REGION_FILL_LAYER_ID = 'tashkent-region-fill';
const REGION_LINE_LAYER_ID = 'tashkent-region-line';
const COUNTRY_SOURCE_ID = 'uzbekistan-country';
const COUNTRY_FILL_LAYER_ID = 'uzbekistan-country-fill';
const COUNTRY_LINE_LAYER_ID = 'uzbekistan-country-line';
const COVERED_CITY_SOURCE_ID = 'covered-city-outlines';
const COVERED_CITY_LINE_LAYER_ID = 'covered-city-line';
const AREA_SOURCE_ID = 'city-areas';
const AREA_LABEL_LAYER_ID = 'city-area-labels';
const AREA_DOT_LAYER_ID = 'city-area-dots';

const ALL_LAYER_IDS = [
  AREA_LABEL_LAYER_ID,
  AREA_DOT_LAYER_ID,
  COVERED_CITY_LINE_LAYER_ID,
  COUNTRY_LINE_LAYER_ID,
  COUNTRY_FILL_LAYER_ID,
  CITY_LINE_LAYER_ID,
  REGION_LINE_LAYER_ID,
  CITY_FILL_LAYER_ID,
  REGION_FILL_LAYER_ID,
];
const ALL_SOURCE_IDS = [AREA_SOURCE_ID, CITY_SOURCE_ID, REGION_SOURCE_ID, COUNTRY_SOURCE_ID, COVERED_CITY_SOURCE_ID];

function addBoundaryLayers(map: MapLibreMap, coverage: MapCoverage) {
  const cityData = getCityDistrictCollection();
  const regionData =
    coverage === 'region' ? getRegionDistrictCollection() : { type: 'FeatureCollection' as const, features: [] };

  map.addSource(CITY_SOURCE_ID, { type: 'geojson', data: cityData });
  map.addSource(REGION_SOURCE_ID, { type: 'geojson', data: regionData });
  map.addSource(COUNTRY_SOURCE_ID, { type: 'geojson', data: getCountryOutlineCollection() });
  map.addSource(COVERED_CITY_SOURCE_ID, { type: 'geojson', data: getCoveredCityOutlineCollection() });

  map.addLayer({
    id: COUNTRY_FILL_LAYER_ID,
    type: 'fill',
    source: COUNTRY_SOURCE_ID,
    paint: {
      'fill-color': '#2563eb',
      'fill-opacity': 0.025,
    },
  });

  map.addLayer({
    id: COUNTRY_LINE_LAYER_ID,
    type: 'line',
    source: COUNTRY_SOURCE_ID,
    paint: {
      'line-color': '#475569',
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.2, 9, 1.8],
      'line-opacity': 0.7,
    },
  });

  map.addLayer({
    id: REGION_FILL_LAYER_ID,
    type: 'fill',
    source: REGION_SOURCE_ID,
    paint: {
      'fill-color': '#d97706',
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.03, 10, 0.06, 14, 0.08],
    },
  });

  map.addLayer({
    id: CITY_FILL_LAYER_ID,
    type: 'fill',
    source: CITY_SOURCE_ID,
    paint: {
      'fill-color': '#2563eb',
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0, 11, 0.04, 14, 0.1],
    },
  });

  map.addLayer({
    id: REGION_LINE_LAYER_ID,
    type: 'line',
    source: REGION_SOURCE_ID,
    paint: {
      'line-color': REGION_BOUNDARY_STYLE.stroke,
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 12, 1.6, 16, 2],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 12, 0.7, 15, 0.85],
      'line-dasharray': [2, 1.5],
    },
  });

  map.addLayer({
    id: COVERED_CITY_LINE_LAYER_ID,
    type: 'line',
    source: COVERED_CITY_SOURCE_ID,
    paint: {
      'line-color': '#1e3a8a',
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.6, 9, 2.4, 13, 3],
      'line-opacity': 0.9,
    },
  });

  map.addLayer({
    id: CITY_LINE_LAYER_ID,
    type: 'line',
    source: CITY_SOURCE_ID,
    paint: {
      'line-color': CITY_BOUNDARY_STYLE.stroke,
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 12, 1.8, 16, 2.4],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.45, 12, 0.65, 15, 0.8],
    },
  });

  addAreaLabels(map);
}

/** Mahalla / neighbourhood names of the regional cities, shown from street level. */
function addAreaLabels(map: MapLibreMap) {
  try {
    // Reuse a font the basemap already ships, so the labels never ask for a missing glyph file.
    const withFont = map.getStyle().layers.find((l) => l.type === 'symbol' && (l.layout as Record<string, unknown> | undefined)?.['text-font']);
    const font = (withFont?.layout as Record<string, unknown> | undefined)?.['text-font'] as string[] | undefined;
    if (!font) return;
    map.addSource(AREA_SOURCE_ID, { type: 'geojson', data: allAreaPoints() });
    // A small dot marks where each mahalla / kvartal / massiv is; the name sits just above it.
    map.addLayer({
      id: AREA_DOT_LAYER_ID,
      type: 'circle',
      source: AREA_SOURCE_ID,
      minzoom: 12.5,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12.5, 2, 16, 4],
        'circle-color': '#1d4ed8',
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1,
        'circle-opacity': 0.85,
      },
    });
    map.addLayer({
      id: AREA_LABEL_LAYER_ID,
      type: 'symbol',
      source: AREA_SOURCE_ID,
      minzoom: 12.5,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': font,
        'text-size': ['interpolate', ['linear'], ['zoom'], 12.5, 10, 16, 13],
        'text-max-width': 8,
        'text-anchor': 'bottom',
        'text-offset': [0, -0.4],
        'text-allow-overlap': false,
        'text-optional': true,
      },
      paint: {
        'text-color': '#1e3a8a',
        'text-halo-color': 'rgba(255,255,255,0.95)',
        'text-halo-width': 1.6,
      },
    });
  } catch {
    // Labels are a nicety: the map works without them.
  }
}

export function syncDistrictLayers(map: MapLibreMap, coverage: MapCoverage) {
  const cityData = getCityDistrictCollection();
  const regionData =
    coverage === 'region' ? getRegionDistrictCollection() : { type: 'FeatureCollection' as const, features: [] };

  if (map.getSource(CITY_SOURCE_ID)) {
    (map.getSource(CITY_SOURCE_ID) as GeoJSONSource).setData(cityData);
    (map.getSource(REGION_SOURCE_ID) as GeoJSONSource).setData(regionData);
    (map.getSource(COVERED_CITY_SOURCE_ID) as GeoJSONSource | undefined)?.setData(getCoveredCityOutlineCollection());
    return;
  }

  addBoundaryLayers(map, coverage);
}

export function removeDistrictLayers(map: MapLibreMap) {
  for (const id of ALL_LAYER_IDS) {
    if (map.getLayer(id)) map.removeLayer(id);
  }
  for (const id of ALL_SOURCE_IDS) {
    if (map.getSource(id)) map.removeSource(id);
  }
}
