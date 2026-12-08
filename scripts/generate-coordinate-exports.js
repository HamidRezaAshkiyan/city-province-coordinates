const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = JSON.parse(fs.readFileSync(path.join(root, 'city-province-list.json'), 'utf8'));

function ringsFromPolygon(wkt) {
  const start = wkt.indexOf('((');
  if (start === -1 || !wkt.endsWith('))')) {
    throw new Error(`Unsupported geometry: ${wkt.slice(0, 32)}`);
  }

  const rings = [];
  let depth = 0;
  let ringStart = -1;

  for (let i = start; i < wkt.length; i += 1) {
    if (wkt[i] === '(') {
      depth += 1;
      if (depth === 2) ringStart = i + 1;
    } else if (wkt[i] === ')') {
      if (depth === 2) {
        const ring = wkt.slice(ringStart, i).split(',').map((pair) => {
          const [longitude, latitude] = pair.trim().split(/\s+/).map(Number);
          return { longitude, latitude };
        });
        rings.push(ring);
      }
      depth -= 1;
    }
  }

  return rings;
}

function centroid(wkt) {
  let twiceArea = 0;
  let longitudeSum = 0;
  let latitudeSum = 0;
  const points = [];

  for (const ring of ringsFromPolygon(wkt)) {
    points.push(...ring);
    for (let i = 0; i < ring.length - 1; i += 1) {
      const current = ring[i];
      const next = ring[i + 1];
      const cross = current.longitude * next.latitude - next.longitude * current.latitude;
      twiceArea += cross;
      longitudeSum += (current.longitude + next.longitude) * cross;
      latitudeSum += (current.latitude + next.latitude) * cross;
    }
  }

  if (Math.abs(twiceArea) < Number.EPSILON) {
    return points.reduce((sum, point) => ({
      latitude: sum.latitude + point.latitude / points.length,
      longitude: sum.longitude + point.longitude / points.length,
    }), { latitude: 0, longitude: 0 });
  }

  return {
    latitude: latitudeSum / (3 * twiceArea),
    longitude: longitudeSum / (3 * twiceArea),
  };
}

function contains(point, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const current = ring[i];
      const previous = ring[j];
      const crossesLatitude = (current.latitude > point.latitude) !== (previous.latitude > point.latitude);
      const intersectionLongitude = ((previous.longitude - current.longitude)
        * (point.latitude - current.latitude))
        / (previous.latitude - current.latitude) + current.longitude;
      if (crossesLatitude && point.longitude < intersectionLongitude) inside = !inside;
    }
  }
  return inside;
}

function interiorPoint(wkt, center) {
  const rings = ringsFromPolygon(wkt);
  if (contains(center, rings)) return center;

  const points = rings.flat();
  const latitudes = points.map((point) => point.latitude);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  let best;

  // Find the midpoint of the widest interior horizontal span. This keeps the
  // representative point inside concave polygons whose area centroid is outside.
  for (let row = 1; row < 100; row += 1) {
    const latitude = minLatitude + ((maxLatitude - minLatitude) * row) / 100;
    const intersections = [];
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const current = ring[i];
        const previous = ring[j];
        if ((current.latitude > latitude) !== (previous.latitude > latitude)) {
          intersections.push(((previous.longitude - current.longitude)
            * (latitude - current.latitude))
            / (previous.latitude - current.latitude) + current.longitude);
        }
      }
    }
    intersections.sort((left, right) => left - right);
    for (let i = 0; i < intersections.length - 1; i += 1) {
      const longitude = (intersections[i] + intersections[i + 1]) / 2;
      const candidate = { latitude, longitude };
      const width = intersections[i + 1] - intersections[i];
      if (contains(candidate, rings) && (!best || width > best.width)) {
        best = { ...candidate, width };
      }
    }
  }

  if (!best) throw new Error('Could not find a point inside polygon');
  return best;
}

function round(value) {
  return Number(value.toFixed(6));
}

function toCoordinateRecord(record, includeProvinceId) {
  const { latitude, longitude } = interiorPoint(record.geometry, centroid(record.geometry));
  return {
    id: record.id,
    name: record.name,
    ...(includeProvinceId ? { provinceId: record.provinceId } : {}),
    geometry: record.geometry,
    latitude: round(latitude),
    longitude: round(longitude),
  };
}

const provinces = source.provinces.map((province) => toCoordinateRecord(province, false));
const cities = source.cities.map((city) => toCoordinateRecord(city, true));

fs.writeFileSync(
  path.join(root, 'provinces-with-coordinates.json'),
  `${JSON.stringify({ provinces }, null, 2)}\n`,
);
fs.writeFileSync(
  path.join(root, 'cities-with-coordinates.json'),
  `${JSON.stringify({ cities }, null, 2)}\n`,
);
