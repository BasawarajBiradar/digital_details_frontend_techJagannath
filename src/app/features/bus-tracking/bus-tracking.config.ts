export const BUS_MAP_CONFIG = {
  // Replaceable tile URL for production scaling (e.g. MapTiler / self-hosted OSM tiles)
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
  defaultCenter: [18.5204, 73.8567] as [number, number],
  defaultZoom: 13,
  sseFallbackPollMs: 5000,
  gpsMinSendIntervalMs: 5000,
  gpsDistanceFilterMeters: 15,
} as const;
