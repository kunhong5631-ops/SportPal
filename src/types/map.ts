export type LngLat = [number, number]; // [longitude, latitude]

export interface MapBounds {
  ne: LngLat;
  sw: LngLat;
}

export interface SpotLocation {
  name: string;
  latitude: number;
  longitude: number;
}
