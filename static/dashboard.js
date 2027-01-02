const locationForm = document.querySelector("#location-search");
const locationAddressInput = locationForm.querySelector('input[name="address"]');
const coordinateDisplay = document.querySelector("#location-coordinates");
const locationTimeDisplay = document.querySelector("#location-time");
const locationAddressDisplay = document.querySelector("#location-address");
const weatherLoadStatus = document.querySelector("#weather-load-status");
const searchStatus = document.querySelector("#location-search-status");
const unitButtons = document.querySelectorAll(".unit-option");
const temperatureUnitStatus = document.querySelector("#temperature-unit-status");
const temperatureUnitLabels = document.querySelectorAll("[data-temperature-unit]");
const themeToggle = document.querySelector("#theme-toggle");
const themeToggleLabel = document.querySelector("#theme-toggle-label");
const hourlyChart = document.querySelector(".hourly-chart");
const hourlyTemperatureAxis = document.querySelector("#hourly-temperature-axis");
const hourlyRainAxis = document.querySelector("#hourly-rain-axis");
const hourlyTimes = document.querySelector("#hourly-times");
const hourlyTemperatures = document.querySelector("#hourly-temperatures");
const hourlyRainChances = document.querySelector("#hourly-rain-chances");
const hourlySummary = document.querySelector("#hourly-summary");
const hourlyChartStatus = document.querySelector("#hourly-chart-status");
const mainTemperature = document.querySelector(".temperature-row strong [data-celsius]");
const humidityValue = document.querySelector("#current-humidity");
const dewPointValue = document.querySelector("#current-dew-point");
const visibilityValue = document.querySelector("#current-visibility");
const uvIndexValue = document.querySelector("#current-uv-index");
const pressureValue = document.querySelector("#current-pressure");
const humidityComment = document.querySelector("#humidity_comment");
const visibilityComment = document.querySelector("#visibility_comment");
const uvIndexComment = document.querySelector("#uv_index_comment");
const pressureComment = document.querySelector("#pressure_comment");
const skyCondition = document.querySelector("#sky_condition");
const forecastList = document.querySelector(".forecast-list");
const forecastHeadingMuted = document.querySelector(".forecast-panel .panel-heading .muted");
const windSpeedValue = document.querySelector("#wind-speed-value");
const windDirectionValue = document.querySelector("#wind-direction-value");
const windGustValue = document.querySelector("#wind-gust-value");
const windCompass = document.querySelector("#wind-compass");
const windNeedle = document.querySelector("#wind-needle");
const daylightDurationValue = document.querySelector(".daylight-panel .panel-heading .muted");
const sunriseArcTime = document.querySelector(".sunrise-time");
const sunsetArcTime = document.querySelector(".sunset-time");
const sunriseValue = document.querySelector(".daylight-times > div:first-child b");
const sunsetValue = document.querySelector(".daylight-times > div:last-child b");
const sunDot = document.querySelector(".sun-dot");
const daylightNote = document.querySelector(".daylight-panel .panel-note");
const airAqiValue = document.querySelector("#air-aqi-value");
const airAqiCategory = document.querySelector("#air-aqi-category");
const airAqiScale = document.querySelector("#air-aqi-scale");
const airQualityNote = document.querySelector("#air-quality-note");
const airPm25Value = document.querySelector("#air-pm25-value");
const airPm10Value = document.querySelector("#air-pm10-value");
const airOzoneValue = document.querySelector("#air-ozone-value");


const svgNamespace = "http://www.w3.org/2000/svg";
let hourlyForecast = [];
let weeklyForecast = null;
let currentDaylightInfo = null;
let temperatureUnit = "C";

function setTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeToggleLabel.textContent = `${isDark ? "Light" : "Dark"} theme`;
  localStorage.setItem("weather-dashboard-theme", isDark ? "dark" : "light");
}

const savedTheme = localStorage.getItem("weather-dashboard-theme");
setTheme(savedTheme === "dark" ? "dark" : "light");
themeToggle.addEventListener("click", () => {
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

setInterval(() => {
  if (currentDaylightInfo) {
    updateSunPosition(currentDaylightInfo);
  }
}, 60000);

locationForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(locationForm);
  const address = String(formData.get("address") || "").trim();
  const submitButton = locationForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  searchStatus.textContent = `Finding ${address}…`;
  weatherLoadStatus.textContent = `Searching for ${address}…`;

  let latitude;
  let longitude;
  let coordinates;
  let query;

  try {
    if (locationForm.dataset.latitude && locationForm.dataset.longitude) {
      latitude = Number(locationForm.dataset.latitude);
      longitude = Number(locationForm.dataset.longitude);
      delete locationForm.dataset.latitude;
      delete locationForm.dataset.longitude;
    } else {
      const geocodeQuery = new URLSearchParams({ address });
      const geocodeResponse = await fetch(`/api/geocode?${geocodeQuery}`);
      const location = await geocodeResponse.json();

      if (!geocodeResponse.ok) {
        throw new Error(location.error || "Unable to find that location.");
      }

      latitude = Number(location.latitude);
      longitude = Number(location.longitude);
    }

    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new Error("The location search returned invalid coordinates.");
    }

    coordinates = formatCoordinates(latitude, longitude);
    query = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
    });

    const response = await fetch(`/api/weather?${query}`);
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Unable to retrieve weather for this location.");
    }

    coordinateDisplay.textContent = coordinates;
    weatherLoadStatus.textContent = `Loading weather for ${coordinates}…`;
    locationTimeDisplay.textContent = "Loading…";
    locationAddressDisplay.textContent = "Resolving address…";
    searchStatus.textContent = `Weather request started for ${address}.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to search for this location.";
    searchStatus.textContent = message;
    weatherLoadStatus.textContent = message;
    return;
  } finally {
    submitButton.disabled = false;
  }

  // Fetch the Hourly data

  fetch(`/api/hourly?${query}`)
  .then((response) => {
    if (!response.ok) {
      throw new Error(`Hourly forecast request failed (${response.status}).`);
    }
    return response.json();
  })
  .then((payload) => {
    if (
      !Array.isArray(payload.hours) ||
      payload.hours.length === 0 ||
      payload.lat === null ||
      payload.lat === undefined ||
      !Number.isFinite(Number(payload.lat)) ||
      Number(payload.lat) < -90 ||
      Number(payload.lat) > 90 ||
      payload.lon === null ||
      payload.lon === undefined ||
      !Number.isFinite(Number(payload.lon)) ||
      Number(payload.lon) < -180 ||
      Number(payload.lon) > 180 ||
      !/^(?:[01]?\d|2[0-3])(?::[0-5]\d)?$/.test(String(payload.time)) ||
      typeof payload.location_address !== "string" ||
      payload.current_hour_temp === null ||
      payload.current_hour_temp === undefined ||
      String(payload.current_hour_temp).trim() === "" ||
      !Number.isFinite(Number(payload.current_hour_temp)) ||
      payload.current_humidity === null ||
      payload.current_humidity === undefined ||
      String(payload.current_humidity).trim() === "" ||
      !Number.isFinite(Number(payload.current_humidity)) ||
      Number(payload.current_humidity) < 0 ||
      Number(payload.current_humidity) > 100 ||
      payload.current_dew_point === null ||
      payload.current_dew_point === undefined ||
      String(payload.current_dew_point).trim() === "" ||
      !Number.isFinite(Number(payload.current_dew_point)) ||
      payload.current_visibility === null ||
      payload.current_visibility === undefined ||
      String(payload.current_visibility).trim() === "" ||
      !Number.isFinite(Number(payload.current_visibility)) ||
      Number(payload.current_visibility) < 0 ||
      payload.uv_index === null ||
      payload.uv_index === undefined ||
      String(payload.uv_index).trim() === "" ||
      !Number.isFinite(Number(payload.uv_index)) ||
      Number(payload.uv_index) < 0 ||
      payload.surface_pressure === null ||
      payload.surface_pressure === undefined ||
      String(payload.surface_pressure).trim() === "" ||
      !Number.isFinite(Number(payload.surface_pressure)) ||
      Number(payload.surface_pressure) < 0 ||
      !payload.week_forecast ||
      !Array.isArray(payload.week_forecast.dates) ||
      !Array.isArray(payload.week_forecast.days) ||
      !Array.isArray(payload.week_forecast.temps_max) ||
      !Array.isArray(payload.week_forecast.temps_min) ||
      !Array.isArray(payload.week_forecast.rain_prob) ||
      !Array.isArray(payload.week_forecast.cloud_cover) ||
      payload.week_forecast.dates.length !== payload.week_forecast.days.length ||
      payload.week_forecast.dates.length !== payload.week_forecast.temps_max.length ||
      payload.week_forecast.dates.length !== payload.week_forecast.temps_min.length ||
      payload.week_forecast.dates.length !== payload.week_forecast.rain_prob.length ||
      payload.week_forecast.dates.length !== payload.week_forecast.cloud_cover.length ||
      payload.week_forecast.temps_max.some((temperature) => !Number.isFinite(Number(temperature))) ||
      payload.week_forecast.temps_min.some((temperature) => !Number.isFinite(Number(temperature))) ||
      payload.week_forecast.rain_prob.some(
        (probability) =>
          !Number.isFinite(Number(probability)) ||
          Number(probability) < 0 ||
          Number(probability) > 100
      ) ||
      payload.week_forecast.cloud_cover.some(
        (cloudCover) =>
          !Number.isFinite(Number(cloudCover)) ||
          Number(cloudCover) < 0 ||
          Number(cloudCover) > 100
      ) ||
      !payload.currentWind ||
      typeof payload.currentWind !== "object" ||
      payload.currentWind.wind_speed_10m === null ||
      payload.currentWind.wind_speed_10m === undefined ||
      String(payload.currentWind.wind_speed_10m).trim() === "" ||
      !Number.isFinite(Number(payload.currentWind.wind_speed_10m)) ||
      Number(payload.currentWind.wind_speed_10m) < 0 ||
      payload.currentWind.wind_direction_10m === null ||
      payload.currentWind.wind_direction_10m === undefined ||
      String(payload.currentWind.wind_direction_10m).trim() === "" ||
      !Number.isFinite(Number(payload.currentWind.wind_direction_10m)) ||
      Number(payload.currentWind.wind_direction_10m) < 0 ||
      Number(payload.currentWind.wind_direction_10m) > 360 ||
      payload.currentWind.wind_gusts_10m === null ||
      payload.currentWind.wind_gusts_10m === undefined ||
      String(payload.currentWind.wind_gusts_10m).trim() === "" ||
      !Number.isFinite(Number(payload.currentWind.wind_gusts_10m)) ||
      Number(payload.currentWind.wind_gusts_10m) < 0 ||
      !payload.daylightInfo ||
      typeof payload.daylightInfo.sunrise !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(payload.daylightInfo.sunrise) ||
      typeof payload.daylightInfo.sunset !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(payload.daylightInfo.sunset) ||
      payload.daylightInfo.daylight_duration === null ||
      payload.daylightInfo.daylight_duration === undefined ||
      !Number.isFinite(Number(payload.daylightInfo.daylight_duration)) ||
      Number(payload.daylightInfo.daylight_duration) < 0 ||
      payload.daylightInfo.sunshine_duration === null ||
      payload.daylightInfo.sunshine_duration === undefined ||
      !Number.isFinite(Number(payload.daylightInfo.sunshine_duration)) ||
      Number(payload.daylightInfo.sunshine_duration) < 0 ||
      payload.daylightInfo.utc_offset_seconds === null ||
      payload.daylightInfo.utc_offset_seconds === undefined ||
      !Number.isFinite(Number(payload.daylightInfo.utc_offset_seconds)) ||
      !payload.air_info ||
      typeof payload.air_info !== "object" ||
      ["pm2_5", "pm10", "us_aqi", "ozone"].some(
        (key) =>
          payload.air_info[key] === null ||
          payload.air_info[key] === undefined ||
          String(payload.air_info[key]).trim() === "" ||
          !Number.isFinite(Number(payload.air_info[key])) ||
          Number(payload.air_info[key]) < 0
      ) ||

      payload.hours.some(
        (hour) =>
          typeof hour.time !== "string" ||
          !Number.isFinite(hour.temperature_c) ||
          !Number.isFinite(hour.rain_probability) ||
          hour.rain_probability < 0 ||
          hour.rain_probability > 100
      )
    ) {
      throw new Error("Hourly forecast response has an invalid data format.");
    }

    // Render the Hourly Data to the frontend
    hourlyForecast = payload.hours;
    const lat = Number(payload.lat);
    const lon = Number(payload.lon);
    const time = String(payload.time);
    coordinateDisplay.textContent = formatCoordinates(lat, lon);
    locationTimeDisplay.textContent = formatLocalTime(time);
    const locationAddress = payload.location_address.trim();
    locationAddressDisplay.textContent = locationAddress || "Address unavailable";
    weatherLoadStatus.textContent = `Weather loaded for ${coordinates}.`;
    searchStatus.textContent = `Weather request completed for ${coordinates}.`;
    const currentTemperature = Number(payload.current_hour_temp);
    const currentCloudCover = Number(payload.cloud_cover);
    const currentHumidity = Number(payload.current_humidity);
    const currentDewPoint = Number(payload.current_dew_point);
    const currentVisibility = Number(payload.current_visibility);
    const currentUvIndex = Number(payload.uv_index);
    const surfacePressure = Number(payload.surface_pressure);
    const currentVisibilityKilometers = Number((currentVisibility / 1000).toFixed(1));
    const currentAirQuality = payload.air_info;
    weeklyForecast = payload.week_forecast;
  

  
    humidityValue.textContent = currentHumidity;
    humidityComment.textContent =
        currentHumidity >= 30 && currentHumidity <= 50
            ? "Comfortable"
            : (currentHumidity >= 25 && currentHumidity < 30) || (currentHumidity > 50 && currentHumidity <= 60)
                ? "UnComfortable"
                : "Harsh";
    
    visibilityValue.textContent = String(currentVisibilityKilometers);
    // visibility Comment
    visibilityComment.textContent =
        currentVisibilityKilometers >= 10
            ? "Clear horizon"
            : (currentVisibilityKilometers >= 5 && currentVisibilityKilometers < 10)
                ? "Moderate visibility"
                : "Poor visibility";

    uvIndexValue.textContent = String(currentUvIndex);

    // UV index comment
    uvIndexComment.textContent =
        currentUvIndex >= 11
            ? "Extreme"
            : currentUvIndex >= 8
                ? "Very high"
                : currentUvIndex >= 6
                    ? "High"
                    : currentUvIndex >= 3
                        ? "Moderate"
                        : "Low";

    pressureValue.textContent = Number(surfacePressure.toFixed(1)).toLocaleString("en-US");

    pressureComment.textContent =
        surfacePressure < 1000
            ? "Low"
            : surfacePressure > 1020
                ? "High"
                : "Steady";


    dewPointValue.dataset.celsius = String(currentDewPoint);
    dewPointValue.textContent = `${Math.round(toDisplayedTemperature(currentDewPoint))}°`;
    mainTemperature.dataset.celsius = String(currentTemperature);
    mainTemperature.textContent = `${Math.round(toDisplayedTemperature(currentTemperature))}°`;

    // set the sky Condition Comment

    skyCondition.textContent = currentCloudCover <= 20 ? "Clear" : currentCloudCover <= 50 ? "Partly Cloudy" : currentCloudCover <= 80 ? "Mostly Cloudy" : "Overcast";

    
    

    renderHourlyForecast();
    renderWeeklyForecast();
    renderAirQualityForecast(currentAirQuality);


    // Get and Render the Wind Info
    const currentWind = payload.currentWind;
    renderWind(currentWind);

    // Get and Render the Daylight Info
    const daylightInfo = payload.daylightInfo;
    renderDaylightInfo(daylightInfo);
    
  })
  .catch((error) => {
    hourlySummary.replaceChildren(document.createTextNode(error.message));
    hourlyChartStatus.textContent = `Unable to load hourly forecast: ${error.message}`;
    weatherLoadStatus.textContent = `Unable to load weather: ${error.message}`;
  });




}

);

function toDisplayedTemperature(celsius) {
  return temperatureUnit === "F" ? (celsius * 9) / 5 + 32 : celsius;
}

function formatCoordinates(latitude, longitude) {
  const latitudeDirection = latitude < 0 ? "S" : "N";
  const longitudeDirection = longitude < 0 ? "W" : "E";
  return `${Math.abs(latitude).toFixed(2)}° ${latitudeDirection}, ${Math.abs(longitude).toFixed(2)}° ${longitudeDirection}`;
}

function formatLocalTime(time) {
  const [hourValue, minuteValue = "00"] = time.split(":");
  const hour = Number(hourValue);
  return `${hour % 12 || 12}:${minuteValue} ${hour < 12 ? "AM" : "PM"}`;
}

function niceStep(value) {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return factor * magnitude;
}

function appendSvgElement(parent, tagName, attributes) {
  const element = document.createElementNS(svgNamespace, tagName);
  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, String(value));
  });
  parent.append(element);
  return element;
}

function makeTemperatureTicks(values) {
  const displayedValues = values.map(({ temperature_c }) =>
    toDisplayedTemperature(temperature_c)
  );
  const minimum = Math.min(...displayedValues);
  const maximum = Math.max(...displayedValues);
  const step = niceStep(Math.max((maximum - minimum) / 4, 1));
  const lower = Math.floor((minimum - step * 0.2) / step) * step;
  const upper = Math.ceil((maximum + step * 0.2) / step) * step;
  const ticks = [];

  for (let tick = lower; tick <= upper + step * 0.01; tick += step) {
    ticks.push(Math.round(tick * 10) / 10);
  }

  return ticks;
}

function renderWeeklyForecast() {
  if (!weeklyForecast) {
    return;
  }

  const count = weeklyForecast.dates.length;
  const minimumTemperature = Math.min(...weeklyForecast.temps_min.map(Number));
  const maximumTemperature = Math.max(...weeklyForecast.temps_max.map(Number));
  const temperatureRange = maximumTemperature - minimumTemperature;

  forecastList.replaceChildren();

  for (let index = 0; index < count; index += 1) {
    const date = weeklyForecast.dates[index];
    const dayName = weeklyForecast.days[index];
    const minimumTemperatureC = Number(weeklyForecast.temps_min[index]);
    const maximumTemperatureC = Number(weeklyForecast.temps_max[index]);
    const rainProbability = Number(weeklyForecast.rain_prob[index]);
    const cloudCover = Number(weeklyForecast.cloud_cover[index]);

    const row = document.createElement("div");
    row.className = "forecast-row";
    row.innerHTML = `
      <div class="day"><b>${index === 0 ? "Today" : dayName}</b><small>${formatForecastDate(date)}</small></div>
      <span class="weather-symbol"></span>
      <span class="rain">${rainProbability}%</span>
      <span class="low" data-celsius="${minimumTemperatureC}">${Math.round(toDisplayedTemperature(minimumTemperatureC))}°</span>
      <span class="range"><i></i></span>
      <b class="high" data-celsius="${maximumTemperatureC}">${Math.round(toDisplayedTemperature(maximumTemperatureC))}°</b>
    `;
    const weatherSymbol = row.querySelector(".weather-symbol");
    const sky = cloudCover <= 20
      ? { className: "sunny", icon: "☀", description: "Sunny" }
      : cloudCover <= 50
        ? { className: "partly", icon: "⛅", description: "Partly cloudy" }
        : { className: "cloudy", icon: "☁", description: "Cloudy" };
    weatherSymbol.classList.add(sky.className);
    weatherSymbol.textContent = sky.icon;
    weatherSymbol.setAttribute("aria-label", sky.description);
    weatherSymbol.title = sky.description;

    const rangeIndicator = row.querySelector(".range i");
    const position = temperatureRange === 0
      ? 0
      : ((minimumTemperatureC - minimumTemperature) / temperatureRange) * 100;
    const length = temperatureRange === 0
      ? 100
      : ((maximumTemperatureC - minimumTemperatureC) / temperatureRange) * 100;
    rangeIndicator.style.setProperty("--start", `${position}%`);
    rangeIndicator.style.setProperty("--length", `${length}%`);
    forecastList.append(row);
  }

  if (count > 0) {
    forecastHeadingMuted.textContent =
      `${formatForecastDate(weeklyForecast.dates[0])}–${formatForecastDate(weeklyForecast.dates[count - 1])}`;
  }
}

function formatForecastDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? dateString
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function renderWind(wind) {
  const compassPoints = [
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
  ];
  const direction = ((Number(wind.wind_direction_10m) % 360) + 360) % 360;
  const directionLabel = compassPoints[Math.round(direction / 22.5) % compassPoints.length];

  windSpeedValue.textContent = String(Math.round(Number(wind.wind_speed_10m)));
  windDirectionValue.textContent = `From ${directionLabel} · ${Math.round(direction)}°`;
  windGustValue.textContent = String(Math.round(Number(wind.wind_gusts_10m)));
  windCompass.setAttribute("aria-label", `Wind direction ${directionLabel}, ${Math.round(direction)} degrees`);
  windNeedle.style.transform = `rotate(${direction - 270}deg)`;
}

function renderAirQualityForecast(airQuality) {
  const aqi = Number(airQuality.us_aqi);
  const level = aqi <= 50
    ? { name: "Good", key: "good", note: "Air quality is satisfactory. Enjoy time outdoors." }
    : aqi <= 100
      ? { name: "Moderate", key: "moderate", note: "Air quality is acceptable; unusually sensitive people may notice effects." }
      : aqi <= 150
        ? { name: "Unhealthy for sensitive groups", key: "sensitive", note: "Sensitive groups may experience health effects. Limit prolonged outdoor exertion." }
        : aqi <= 200
          ? { name: "Unhealthy", key: "unhealthy", note: "Some people may experience health effects. Consider limiting outdoor exertion." }
          : aqi <= 300
            ? { name: "Very unhealthy", key: "very-unhealthy", note: "Health alert: reduce outdoor activity and prolonged exertion." }
            : { name: "Hazardous", key: "hazardous", note: "Health warning: avoid prolonged outdoor activity." };
  const formatConcentration = (value) =>
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(Number(value));

  airAqiValue.textContent = formatConcentration(aqi);
  airAqiCategory.textContent = level.name;
  airAqiCategory.dataset.level = level.key;
  airQualityNote.textContent = level.note;
  airAqiScale.style.setProperty("--aqi-position", `${Math.min(aqi, 300) / 3}%`);
  airAqiScale.setAttribute("aria-valuenow", String(Math.round(aqi)));
  airAqiScale.setAttribute(
    "aria-valuetext",
    `${Math.round(aqi)} ${level.name}`
  );
  airPm25Value.textContent = formatConcentration(airQuality.pm2_5);
  airPm10Value.textContent = formatConcentration(airQuality.pm10);
  airOzoneValue.textContent = formatConcentration(airQuality.ozone);
}

function renderDaylightInfo(daylight) {
  const sunriseTime = formatDaylightTime(daylight.sunrise);
  const sunsetTime = formatDaylightTime(daylight.sunset);
  currentDaylightInfo = daylight;

  sunriseArcTime.textContent = sunriseTime;
  sunsetArcTime.textContent = sunsetTime;
  sunriseValue.textContent = sunriseTime;
  sunsetValue.textContent = sunsetTime;
  daylightDurationValue.textContent = `${formatDuration(Number(daylight.daylight_duration))} of daylight`;

  updateSunPosition(daylight);
}

function updateSunPosition(daylight) {
  const sunriseTime = formatDaylightTime(daylight.sunrise);
  const sunsetTime = formatDaylightTime(daylight.sunset);
  const sunriseMatch = daylight.sunrise.match(/T(\d{2}):(\d{2})/);
  const sunsetMatch = daylight.sunset.match(/T(\d{2}):(\d{2})/);
  const sunriseMinutes = Number(sunriseMatch[1]) * 60 + Number(sunriseMatch[2]);
  const sunsetMinutes = Number(sunsetMatch[1]) * 60 + Number(sunsetMatch[2]);
  const sunshineDuration = Number(daylight.sunshine_duration);
  const nowAtLocation = new Date(
    Date.now() + Number(daylight.utc_offset_seconds) * 1000
  );
  const currentMinutes = nowAtLocation.getUTCHours() * 60 + nowAtLocation.getUTCMinutes();
  const daylightProgress = sunsetMinutes > sunriseMinutes
    ? Math.max(0, Math.min(1, (currentMinutes - sunriseMinutes) / (sunsetMinutes - sunriseMinutes)))
    : 0;

  const sunX = 4 + daylightProgress * 92;
  const sunY = 44 - 108 * daylightProgress * (1 - daylightProgress);
  sunDot.style.left = `${sunX}%`;
  sunDot.style.top = `${(sunY / 48) * 100}%`;

  let daylightStatus;
  if (currentMinutes < sunriseMinutes) {
    daylightStatus = `Daylight starts at ${sunriseTime}`;
  } else if (currentMinutes >= sunsetMinutes) {
    daylightStatus = `Daylight ended at ${sunsetTime}`;
  } else {
    daylightStatus = `${formatDuration((sunsetMinutes - currentMinutes) * 60)} of daylight remaining`;
  }
  daylightNote.textContent = `${formatDuration(sunshineDuration)} of sunshine · ${daylightStatus}`;
}

function formatDaylightTime(timestamp) {
  const match = timestamp.match(/T(\d{2}):(\d{2})/);
  const hour = Number(match[1]);
  const minute = match[2];
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

function formatDuration(seconds) {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours} h ${minutes} m`;
}

function renderHourlyForecast() {
  const plot = { left: 0, right: 700, top: 12, bottom: 145 };
  const ticks = makeTemperatureTicks(hourlyForecast);
  const temperatureMinimum = ticks[0];
  const temperatureMaximum = ticks[ticks.length - 1];
  const temperatureRange = temperatureMaximum - temperatureMinimum;
  const xForIndex = (index) =>
    hourlyForecast.length === 1
      ? (plot.left + plot.right) / 2
      : plot.left + (index * (plot.right - plot.left)) / (hourlyForecast.length - 1);
  const yForTemperature = (temperature) =>
    plot.bottom -
    ((temperature - temperatureMinimum) / temperatureRange) * (plot.bottom - plot.top);
  const yForRain = (probability) =>
    plot.bottom - (probability / 100) * (plot.bottom - plot.top);
  const points = hourlyForecast.map((hour, index) => ({
    x: xForIndex(index),
    y: yForTemperature(toDisplayedTemperature(hour.temperature_c)),
  }));

  hourlyChart.replaceChildren();
  hourlyTemperatureAxis.replaceChildren();
  hourlyRainAxis.replaceChildren();
  hourlyTimes.replaceChildren();
  hourlyTemperatures.replaceChildren();
  hourlyRainChances.replaceChildren();
  hourlyChart.style.setProperty("--hour-count", hourlyForecast.length);
  hourlyTimes.style.setProperty("--hour-count", hourlyForecast.length);
  hourlyTemperatures.style.setProperty("--hour-count", hourlyForecast.length);
  hourlyRainChances.style.setProperty("--hour-count", hourlyForecast.length);

  const definitions = appendSvgElement(hourlyChart, "defs", {});
  const gradient = appendSvgElement(definitions, "linearGradient", {
    id: "hourly-chart-fill",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1",
  });
  appendSvgElement(gradient, "stop", {
    offset: "0",
    "stop-color": "#188ee6",
    "stop-opacity": ".14",
  });
  appendSvgElement(gradient, "stop", {
    offset: "1",
    "stop-color": "#188ee6",
    "stop-opacity": "0",
  });

ticks.forEach((tick) => {
const y = yForTemperature(tick);
appendSvgElement(hourlyChart, "path", {
  class: "gridline",
  d: `M${plot.left} ${y}H${plot.right}`,
  });
});

[...ticks].reverse().forEach((tick) => {
  const label = document.createElement("span");
  label.textContent = String(Math.round(tick));
  hourlyTemperatureAxis.append(label);
});

  [100, 75, 50, 25, 0].forEach((probability) => {
    const label = document.createElement("span");
    label.textContent = `${probability}%`;
    hourlyRainAxis.append(label);
  });

  hourlyForecast.forEach((hour, index) => {
    const x = xForIndex(index);
    const barWidth = Math.min(24, (plot.right - plot.left) / hourlyForecast.length / 2);
    appendSvgElement(hourlyChart, "rect", {
      class: "rain-bar",
      x: x - barWidth / 2,
      y: yForRain(hour.rain_probability),
      width: barWidth,
      height: plot.bottom - yForRain(hour.rain_probability),
      rx: 2,
    });
  });

  const linePath = points
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x} ${y}`)
    .join(" ");
  const fillPath = `${linePath} L${points[points.length - 1].x} ${plot.bottom} L${points[0].x} ${plot.bottom} Z`;
  appendSvgElement(hourlyChart, "path", {
    class: "temperature-area",
    d: fillPath,
    fill: "url(#hourly-chart-fill)",
  });
  appendSvgElement(hourlyChart, "path", {
    class: "temperature-line",
    d: linePath,
  });

  points.forEach(({ x, y }, index) => {
    const point = appendSvgElement(hourlyChart, "circle", {
      class: "plot-point",
      cx: x,
      cy: y,
      r: 3,
    });
    const title = appendSvgElement(point, "title", {});
    title.textContent = `${hourlyForecast[index].time}: ${Math.round(toDisplayedTemperature(hourlyForecast[index].temperature_c))}°${temperatureUnit}`;

    const timeLabel = document.createElement("span");
    timeLabel.textContent = hourlyForecast[index].time;
    hourlyTimes.append(timeLabel);

    const temperatureLabel = document.createElement("span");
    temperatureLabel.dataset.celsius = hourlyForecast[index].temperature_c;
    temperatureLabel.textContent = `${Math.round(toDisplayedTemperature(hourlyForecast[index].temperature_c))}°`;
    hourlyTemperatures.append(temperatureLabel);

    const rainLabel = document.createElement("span");
    rainLabel.textContent = `${hourlyForecast[index].rain_probability}%`;
    hourlyRainChances.append(rainLabel);
  });

  const warmestHour = hourlyForecast.reduce((warmest, hour) =>
    hour.temperature_c > warmest.temperature_c ? hour : warmest
  );
  const averageRain = Math.round(
    hourlyForecast.reduce((total, hour) => total + hour.rain_probability, 0) /
      hourlyForecast.length
  );
  hourlySummary.replaceChildren();
  const summaryIcon = document.createElement("span");
  summaryIcon.textContent = "✳";
  hourlySummary.append(summaryIcon);
  hourlySummary.append(
    ` Warmest at ${warmestHour.time} · Average rain chance ${averageRain}%`
  );
  hourlyChart.setAttribute(
    "aria-label",
    `Hourly temperature and rain probability chart in degrees ${temperatureUnit === "F" ? "Fahrenheit" : "Celsius"}`
  );
}

function selectTemperatureUnit(unit) {
  temperatureUnit = unit;
  const isFahrenheit = unit === "F";

  unitButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.unit === unit));
  });

  document.querySelectorAll("[data-celsius]").forEach((element) => {
    const celsius = Number(element.dataset.celsius);
    const value = Math.round(toDisplayedTemperature(celsius));
    element.textContent = `${value}${element.hasAttribute("data-no-degree") ? "" : "°"}`;
  });

  temperatureUnitLabels.forEach((element) => {
    element.textContent = unit;
  });

  temperatureUnitStatus.textContent = `Temperatures displayed in degrees ${isFahrenheit ? "Fahrenheit" : "Celsius"}.`;
  if (hourlyForecast.length) {
    renderHourlyForecast();
  }
  if (weeklyForecast) {
    renderWeeklyForecast();
  }
}

unitButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectTemperatureUnit(button.dataset.unit);
  });
});

function initializeDashboardLocation() {
  const params = new URLSearchParams(window.location.search);
  const addressParam = params.get("address");
  const latitudeParam = params.has("latitude") ? params.get("latitude") : params.get("lat");
  const longitudeParam = params.has("longitude") ? params.get("longitude") : params.get("lon");
  if (addressParam !== null) {
    locationAddressInput.value = addressParam;
  }

  if (latitudeParam !== null || longitudeParam !== null) {
    if (
      latitudeParam === null ||
      longitudeParam === null ||
      latitudeParam.trim() === "" ||
      longitudeParam.trim() === ""
    ) {
      weatherLoadStatus.textContent = "The URL must include both latitude and longitude.";
      return;
    }

    const latitude = Number(latitudeParam);
    const longitude = Number(longitudeParam);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      weatherLoadStatus.textContent = "The URL contains invalid coordinates.";
      return;
    }

    locationForm.dataset.latitude = String(latitude);
    locationForm.dataset.longitude = String(longitude);
  }

  locationForm.requestSubmit();
}

locationAddressInput.addEventListener("input", () => {
  delete locationForm.dataset.latitude;
  delete locationForm.dataset.longitude;
});

initializeDashboardLocation();

