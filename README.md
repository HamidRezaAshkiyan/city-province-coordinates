# Iran City & Province Coordinates

Boundary geometry and representative coordinates for Iran's 31 provinces and 1,152 cities.

## Files

| File | Contents |
| --- | --- |
| [`city-province-list.json`](city-province-list.json) | Original province and city records with WKT `POLYGON` geometry. |
| [`provinces-with-coordinates.json`](provinces-with-coordinates.json) | Province records with geometry, latitude, and longitude. |
| [`cities-with-coordinates.json`](cities-with-coordinates.json) | City records with geometry, `provinceId`, latitude, and longitude. |
| [`scripts/generate-coordinate-exports.js`](scripts/generate-coordinate-exports.js) | Script used to generate both coordinate exports. |

## Record format

Province records:

```json
{
  "id": 3581,
  "name": "استان یزد",
  "geometry": "POLYGON ((...))",
  "latitude": 31.794687,
  "longitude": 54.611204
}
```

City records add `provinceId`:

```json
{
  "id": 3382,
  "name": "یزد",
  "provinceId": 3581,
  "geometry": "POLYGON ((...))",
  "latitude": 31.856133,
  "longitude": 54.375284
}
```

## Coordinates

Coordinates use WGS 84 decimal degrees. They are derived directly from each record's boundary geometry. The generator uses the polygon centroid when it lies within the boundary; for concave polygons, it selects an interior representative point instead. Values are rounded to six decimal places.

## Regenerate exports

```sh
node scripts/generate-coordinate-exports.js
```

## Notes

- `geometry` is retained in both coordinate export files.
- `latitude` and `longitude` are representative points for mapping and labels, not official administrative headquarters.
