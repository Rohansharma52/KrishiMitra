/** The question put to Open-Meteo, shared by the browser and the server. */
export const forecastQuery = (lat: number, lon: number, pastDays: number) =>
  new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone: "Asia/Kolkata",
    past_days: String(pastDays),
    forecast_days: "7",
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,precipitation",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration",
    hourly: "precipitation_probability,wind_speed_10m,temperature_2m",
  });
