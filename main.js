import Map from 'ol/Map.js';
import View from 'ol/View.js';
import TileLayer from 'ol/layer/Tile.js';
import VectorLayer from 'ol/layer/Vector.js';
import OSM from 'ol/source/OSM.js';
import XYZ from 'ol/source/XYZ.js';
import VectorSource from 'ol/source/Vector.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import { fromLonLat } from 'ol/proj.js';
import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style.js';
import Overlay from 'ol/Overlay.js';
import 'ol/ol.css';

// ─────────────────────────────────────────
// 1. BASE LAYERS
// ─────────────────────────────────────────

// Satellite imagery
const satelliteLayer = new TileLayer({
  source: new XYZ({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/' +
         'services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 19
  }),
  visible: true
});

// Street map
const streetLayer = new TileLayer({
  source: new OSM(),
  visible: false
});

// ─────────────────────────────────────────
// 2. SAMPLE FIRE POINTS
// (We use sample data now — GeoServer later)
// ─────────────────────────────────────────

// Style fire points by confidence
function getFireStyle(feature) {
  const confidence = feature.get('confidence') || 0;

  let color;
  if (confidence >= 0.7) {
    color = '#C0392B';     // red — high confidence
  } else if (confidence >= 0.5) {
    color = '#E67E22';     // orange — medium
  } else {
    color = '#F39C12';     // amber — uncertain
  }

  return new Style({
    image: new CircleStyle({
      radius: 10,
      fill: new Fill({ color: color }),
      stroke: new Stroke({
        color: '#FFFFFF',
        width: 2
      })
    })
  });
}

// Sample fire data for Bhutan
// We will replace this with GeoServer later
const sampleFires = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [91.50, 26.80]
      },
      properties: {
        confidence: 0.85,
        detection_time: '2025-03-15 14:32',
        district: 'Samdrup Jongkhar',
        satellite_source: 'VIIRS',
        area_ha: 12.4
      }
    },
    {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [90.26, 26.87]
      },
      properties: {
        confidence: 0.62,
        detection_time: '2025-03-15 11:15',
        district: 'Sarpang',
        satellite_source: 'Sentinel-2',
        area_ha: 5.1
      }
    },
    {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [89.55, 27.07]
      },
      properties: {
        confidence: 0.43,
        detection_time: '2025-03-15 09:45',
        district: 'Chhukha',
        satellite_source: 'VIIRS',
        area_ha: 3.2
      }
    },
    {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [90.73, 27.55]
      },
      properties: {
        confidence: 0.91,
        detection_time: '2025-03-15 08:20',
        district: 'Trongsa',
        satellite_source: 'Sentinel-2',
        area_ha: 28.7
      }
    },
    {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [91.20, 27.28]
      },
      properties: {
        confidence: 0.55,
        detection_time: '2025-03-15 06:10',
        district: 'Mongar',
        satellite_source: 'VIIRS',
        area_ha: 7.9
      }
    }
  ]
};

// Create fire layer from sample data
const fireSource = new VectorSource({
  features: new GeoJSON().readFeatures(sampleFires, {
    featureProjection: 'EPSG:3857'
  })
});

const fireLayer = new VectorLayer({
  source: fireSource,
  style: getFireStyle
});

// ─────────────────────────────────────────
// 3. CREATE THE MAP
// ─────────────────────────────────────────

const map = new Map({
  target: 'map',
  layers: [
    satelliteLayer,
    streetLayer,
    fireLayer
  ],
  view: new View({
    center: fromLonLat([90.4336, 27.5142]),
    zoom: 8
  })
});

// ─────────────────────────────────────────
// 4. POPUP WHEN CLICKING A FIRE POINT
// ─────────────────────────────────────────

const popupEl = document.getElementById('popup');
const popupContent = document.getElementById('popup-content');
const popupClose = document.getElementById('popup-close');

const overlay = new Overlay({
  element: popupEl,
  positioning: 'bottom-center',
  offset: [0, -15],
  stopEvent: false
});
map.addOverlay(overlay);

// Close popup
popupClose.addEventListener('click', function () {
  popupEl.style.display = 'none';
});

// Click on map to show popup
map.on('click', function (event) {
  const feature = map.forEachFeatureAtPixel(
    event.pixel,
    function (f) { return f; }
  );

  if (feature) {
    const confidence = feature.get('confidence');
    const pct = confidence
      ? (confidence * 100).toFixed(1) + '%'
      : 'N/A';
    const detectedAt = feature.get('detection_time') || 'Unknown';
    const district   = feature.get('district')       || 'Unknown';
    const satellite  = feature.get('satellite_source')|| 'Unknown';
    const area       = feature.get('area_ha');

    let riskLabel, riskColor;
    if (confidence >= 0.7) {
      riskLabel = 'HIGH — Confirmed Fire';
      riskColor = '#C0392B';
    } else if (confidence >= 0.5) {
      riskLabel = 'MEDIUM — Likely Fire';
      riskColor = '#E67E22';
    } else {
      riskLabel = 'LOW — Monitor';
      riskColor = '#F39C12';
    }

    popupContent.innerHTML =
      '<div class="popup-title" style="color:' + riskColor + '">' +
        '🔥 ' + riskLabel +
      '</div>' +
      '<div class="popup-row">District' +
        '<span>' + district + '</span></div>' +
      '<div class="popup-row">Confidence' +
        '<span>' + pct + '</span></div>' +
      '<div class="popup-row">Detected' +
        '<span>' + detectedAt + '</span></div>' +
      '<div class="popup-row">Source' +
        '<span>' + satellite + '</span></div>' +
      '<div class="popup-row">Area' +
        '<span>' + (area ? area + ' ha' : 'N/A') + '</span></div>';

    overlay.setPosition(event.coordinate);
    popupEl.style.display = 'block';

  } else {
    popupEl.style.display = 'none';
  }
});

// Pointer cursor on hover
map.on('pointermove', function (event) {
  const hit = map.hasFeatureAtPixel(event.pixel);
  map.getTargetElement().style.cursor = hit ? 'pointer' : '';
});

// ─────────────────────────────────────────
// 5. LAYER TOGGLE CONTROLS
// ─────────────────────────────────────────

document.getElementById('toggle-satellite')
  .addEventListener('change', function (e) {
    satelliteLayer.setVisible(e.target.checked);
  });

document.getElementById('toggle-street')
  .addEventListener('change', function (e) {
    streetLayer.setVisible(e.target.checked);
  });

document.getElementById('toggle-fires')
  .addEventListener('change', function (e) {
    fireLayer.setVisible(e.target.checked);
  });

// ─────────────────────────────────────────
// 6. UPDATE STATUS BAR
// ─────────────────────────────────────────

const count = fireSource.getFeatures().length;
document.getElementById('fire-count').textContent =
  'Active alerts: ' + count;

document.getElementById('last-updated').textContent =
  'Last updated: ' + new Date().toLocaleTimeString();