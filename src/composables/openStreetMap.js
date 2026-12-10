// Map and geocoding without API keys or billing: Leaflet draws OpenStreetMap
// tiles and Nominatim turns coordinates into addresses (and back).
// Nominatim usage policy: at most 1 request per second and visible OSM attribution.
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';

export const OSM_TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

let leafletPromise = null;

// Loads Leaflet and its CSS the first time a component needs the map, so the
// other pages don't pay for it
export function loadLeaflet() {
  if (!leafletPromise) {
    leafletPromise = Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([module]) => {
        const L = module.default || module;
        // With a bundler Leaflet can't find its marker images by itself
        delete L.Icon.Default.prototype._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconUrl: markerIcon,
          iconRetinaUrl: markerIcon2x,
          shadowUrl: markerShadow,
        });
        return L;
      })
      .catch((error) => {
        // Allow a new attempt next time instead of caching the failure
        leafletPromise = null;
        throw error;
      });
  }
  return leafletPromise;
}

// "Rua X, 123 - Bairro, Cidade - UF" from a Nominatim result; falls back to
// display_name when the structured fields are missing
export function formatAddress(result) {
  if (!result) return '';
  const address = result.address || {};

  const street = [address.road, address.house_number].filter(Boolean).join(', ');
  const district =
    address.suburb || address.neighbourhood || address.city_district || address.quarter;
  const city = address.city || address.town || address.village || address.municipality;
  const isoState = address['ISO3166-2-lvl4'];
  const state = isoState ? isoState.replace(/^BR-/, '') : address.state;

  const firstPart = [street, district].filter(Boolean).join(' - ');
  const secondPart = [city, state].filter(Boolean).join(' - ');
  const formatted = [firstPart, secondPart].filter(Boolean).join(', ');

  return formatted || result.display_name || '';
}

const nominatim = async (path, params) => {
  const query = new URLSearchParams({ format: 'jsonv2', 'accept-language': 'pt-BR', ...params });
  const response = await fetch(`${NOMINATIM_URL}/${path}?${query}`);
  if (!response.ok) throw new Error(`Nominatim respondeu ${response.status}`);
  return response.json();
};

// Coordinates -> formatted address ('' when nothing is found)
export async function reverseGeocode(lat, lng) {
  const result = await nominatim('reverse', { lat, lon: lng });
  return result && !result.error ? formatAddress(result) : '';
}

// Address -> { lat, lng }, searching only in Brazil (null when nothing is found)
export async function geocode(address) {
  const results = await nominatim('search', { q: address, countrycodes: 'br', limit: 1 });
  if (!results.length) return null;
  return { lat: Number(results[0].lat), lng: Number(results[0].lon) };
}
