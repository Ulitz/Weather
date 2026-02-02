const state = {
  unit: "c",
  location: null,
  timezone: "auto",
  controller: null,
};

const elements = {
  form: document.getElementById("searchForm"),
  input: document.getElementById("searchInput"),
  status: document.getElementById("status"),
  place: document.getElementById("place"),
  time: document.getElementById("time"),
  temp: document.getElementById("temp"),
  tempUnit: document.getElementById("tempUnit"),
  summary: document.getElementById("summary"),
  highLow: document.getElementById("highLow"),
  heroIcon: document.getElementById("heroIcon"),
  feelsLike: document.getElementById("feelsLike"),
  humidity: document.getElementById("humidity"),
  wind: document.getElementById("wind"),
  uv: document.getElementById("uv"),
  visibility: document.getElementById("visibility"),
  precip: document.getElementById("precip"),
  hourly: document.getElementById("hourly"),
  daily: document.getElementById("daily"),
  unitToggle: document.getElementById("unitToggle"),
  locateBtn: document.getElementById("locateBtn"),
};

const HOUR_COUNT = 12;

const WEATHER_CODES = {
  0: { label: "Clear", day: "☀️", night: "🌙" },
  1: { label: "Mainly clear", day: "🌤️", night: "☁️" },
  2: { label: "Partly cloudy", day: "⛅", night: "☁️" },
  3: { label: "Overcast", day: "☁️", night: "☁️" },
  45: { label: "Fog", day: "🌫️", night: "🌫️" },
  48: { label: "Depositing rime fog", day: "🌫️", night: "🌫️" },
  51: { label: "Light drizzle", day: "🌦️", night: "🌧️" },
  53: { label: "Moderate drizzle", day: "🌦️", night: "🌧️" },
  55: { label: "Dense drizzle", day: "🌧️", night: "🌧️" },
  61: { label: "Slight rain", day: "🌧️", night: "🌧️" },
  63: { label: "Rain", day: "🌧️", night: "🌧️" },
  65: { label: "Heavy rain", day: "🌧️", night: "🌧️" },
  66: { label: "Freezing rain", day: "🌧️", night: "🌧️" },
  67: { label: "Freezing rain", day: "🌧️", night: "🌧️" },
  71: { label: "Snow fall", day: "❄️", night: "❄️" },
  73: { label: "Snow fall", day: "❄️", night: "❄️" },
  75: { label: "Heavy snow", day: "❄️", night: "❄️" },
  77: { label: "Snow grains", day: "❄️", night: "❄️" },
  80: { label: "Rain showers", day: "🌦️", night: "🌧️" },
  81: { label: "Rain showers", day: "🌦️", night: "🌧️" },
  82: { label: "Violent showers", day: "🌧️", night: "🌧️" },
  85: { label: "Snow showers", day: "❄️", night: "❄️" },
  86: { label: "Snow showers", day: "❄️", night: "❄️" },
  95: { label: "Thunderstorm", day: "⛈️", night: "⛈️" },
  96: { label: "Thunderstorm with hail", day: "⛈️", night: "⛈️" },
  99: { label: "Thunderstorm with hail", day: "⛈️", night: "⛈️" },
};

function formatTemp(value) {
  if (value === null || value === undefined) return "—";
  return Math.round(value);
}

function formatTime(date, timezone, options = {}) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    weekday: options.weekday,
    month: options.month,
    day: options.day,
    timeZone: timezone,
  }).format(date);
}

function formatDate(date, timezone) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: timezone,
  }).format(date);
}

function setStatus(message) {
  elements.status.textContent = message;
}

function setUnit(unit) {
  state.unit = unit;
  elements.unitToggle.textContent = unit === "c" ? "°C" : "°F";
  elements.tempUnit.textContent = unit === "c" ? "°C" : "°F";
  elements.unitToggle.setAttribute("aria-pressed", unit === "f");
  localStorage.setItem("weather_unit", unit);
}

function weatherInfo(code, isDay) {
  const fallback = { label: "Unknown", day: "🌡️", night: "🌡️" };
  const info = WEATHER_CODES[code] || fallback;
  return {
    label: info.label,
    icon: isDay ? info.day : info.night,
  };
}

function pickDailyRange(daily) {
  if (!daily || !daily.temperature_2m_max?.length) return "—";
  const max = daily.temperature_2m_max[0];
  const min = daily.temperature_2m_min[0];
  return `H ${formatTemp(max)}° / L ${formatTemp(min)}°`;
}

function formatWind(speed, direction) {
  if (speed == null) return "—";
  const unit = state.unit === "f" ? "mph" : "km/h";
  const dir = direction == null ? "" : ` • ${Math.round(direction)}°`;
  return `${Math.round(speed)} ${unit}${dir}`;
}

function formatVisibility(value) {
  if (value == null) return "—";
  const km = value / 1000;
  if (state.unit === "f") {
    const miles = km * 0.621371;
    return `${miles.toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
}

function formatPrecip(value) {
  if (value == null) return "—";
  return `${value.toFixed(1)} mm`;
}

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

async function geocodePlace(query) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "5");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const data = await fetchJson(url.toString(), state.controller.signal);
  if (!data.results?.length) {
    throw new Error("No locations found. Try a nearby city.");
  }
  return data.results[0];
}

async function fetchWeather(latitude, longitude) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", latitude);
  url.searchParams.set("longitude", longitude);
  url.searchParams.set(
    "current",
    [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
      "uv_index",
      "visibility",
      "precipitation",
      "is_day",
    ].join(",")
  );
  url.searchParams.set(
    "hourly",
    ["temperature_2m", "weather_code", "precipitation_probability"].join(",")
  );
  url.searchParams.set(
    "daily",
    [
      "temperature_2m_max",
      "temperature_2m_min",
      "weather_code",
      "uv_index_max",
      "sunrise",
      "sunset",
    ].join(",")
  );
  url.searchParams.set("timezone", "auto");
  if (state.unit === "f") {
    url.searchParams.set("temperature_unit", "fahrenheit");
    url.searchParams.set("wind_speed_unit", "mph");
  }
  const data = await fetchJson(url.toString(), state.controller.signal);
  return data;
}

function renderHourly(hourly, timezone, currentTime) {
  elements.hourly.innerHTML = "";
  if (!hourly?.time?.length) {
    elements.hourly.textContent = "No hourly data.";
    return;
  }
  const now = currentTime ? new Date(currentTime).getTime() : Date.now();
  let nowIndex = hourly.time.findIndex((t) => new Date(t).getTime() >= now);
  if (nowIndex === -1) nowIndex = 0;
  const slice = hourly.time.slice(nowIndex, nowIndex + HOUR_COUNT);
  slice.forEach((time, index) => {
    const date = new Date(time);
    const code = hourly.weather_code[nowIndex + index];
    const info = weatherInfo(code, true);
    const temp = hourly.temperature_2m[nowIndex + index];
    const chance = hourly.precipitation_probability?.[nowIndex + index];
    const card = document.createElement("div");
    card.className = "hourly-item";
    card.innerHTML = `
      <p>${formatTime(date, timezone, { weekday: undefined })}</p>
      <div style="font-size: 22px">${info.icon}</div>
      <strong>${formatTemp(temp)}°</strong>
      <p>${chance != null ? `${Math.round(chance)}%` : "—"}</p>
    `;
    elements.hourly.appendChild(card);
  });
}

function renderDaily(daily, timezone) {
  elements.daily.innerHTML = "";
  if (!daily?.time?.length) {
    elements.daily.textContent = "No daily data.";
    return;
  }
  daily.time.forEach((time, index) => {
    const date = new Date(time);
    const code = daily.weather_code[index];
    const info = weatherInfo(code, true);
    const row = document.createElement("div");
    row.className = "daily-row";
    row.innerHTML = `
      <div>
        <strong>${formatDate(date, timezone)}</strong>
        <div style="color: var(--muted); font-size: 13px;">${info.label}</div>
      </div>
      <div style="font-size: 22px;">${info.icon}</div>
      <div><strong>${formatTemp(daily.temperature_2m_max[index])}°</strong>
      <span>${formatTemp(daily.temperature_2m_min[index])}°</span></div>
    `;
    elements.daily.appendChild(row);
  });
}

function renderWeather(place, data) {
  const current = data.current;
  const daily = data.daily;
  const timezone = data.timezone || "auto";
  const info = weatherInfo(current.weather_code, current.is_day === 1);

  elements.place.textContent = place;
  elements.time.textContent = `Updated ${formatTime(new Date(current.time), timezone, {
    weekday: "long",
    month: "short",
    day: "numeric",
  })}`;
  elements.temp.textContent = formatTemp(current.temperature_2m);
  elements.summary.textContent = info.label;
  elements.highLow.textContent = pickDailyRange(daily);
  elements.heroIcon.textContent = info.icon;

  elements.feelsLike.textContent = `${formatTemp(current.apparent_temperature)}°`;
  elements.humidity.textContent = `${Math.round(current.relative_humidity_2m)}%`;
  elements.wind.textContent = formatWind(
    current.wind_speed_10m,
    current.wind_direction_10m
  );
  elements.uv.textContent =
    current.uv_index != null ? current.uv_index.toFixed(1) : "—";
  elements.visibility.textContent = formatVisibility(current.visibility);
  elements.precip.textContent = formatPrecip(current.precipitation);

  renderHourly(data.hourly, timezone, current.time);
  renderDaily(daily, timezone);
}

async function loadWeatherByCoords(latitude, longitude, placeLabel) {
  try {
    setStatus("Fetching weather…");
    state.controller?.abort();
    state.controller = new AbortController();
    const data = await fetchWeather(latitude, longitude);
    const label =
      placeLabel ||
      `${data.latitude.toFixed(2)}, ${data.longitude.toFixed(2)}`;
    renderWeather(label, data);
    setStatus(`Last refreshed: ${new Date().toLocaleTimeString()}`);
    localStorage.setItem(
      "weather_location",
      JSON.stringify({ latitude, longitude, place: label })
    );
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(error.message || "Unable to load weather.");
  }
}

async function handleSearch(event) {
  event.preventDefault();
  const query = elements.input.value.trim();
  if (!query) return;
  try {
    setStatus("Searching…");
    state.controller?.abort();
    state.controller = new AbortController();
    const place = await geocodePlace(query);
    const label = `${place.name}, ${place.country_code}`;
    await loadWeatherByCoords(place.latitude, place.longitude, label);
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(error.message || "Search failed.");
  }
}

function handleLocate() {
  if (!navigator.geolocation) {
    setStatus("Geolocation not supported in this browser.");
    return;
  }
  setStatus("Locating…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      loadWeatherByCoords(latitude, longitude, "Your location");
    },
    () => setStatus("Location access denied.")
  );
}

function init() {
  const savedUnit = localStorage.getItem("weather_unit");
  if (savedUnit === "f") {
    setUnit("f");
  } else {
    setUnit("c");
  }

  const saved = localStorage.getItem("weather_location");
  if (saved) {
    try {
      const { latitude, longitude, place } = JSON.parse(saved);
      loadWeatherByCoords(latitude, longitude, place);
      return;
    } catch {
      localStorage.removeItem("weather_location");
    }
  }

  loadWeatherByCoords(40.7128, -74.006, "New York, US");
}

elements.form.addEventListener("submit", handleSearch);
elements.locateBtn.addEventListener("click", handleLocate);
elements.unitToggle.addEventListener("click", () => {
  const nextUnit = state.unit === "c" ? "f" : "c";
  setUnit(nextUnit);
  const saved = localStorage.getItem("weather_location");
  if (saved) {
    const { latitude, longitude, place } = JSON.parse(saved);
    loadWeatherByCoords(latitude, longitude, place);
  }
});

init();
