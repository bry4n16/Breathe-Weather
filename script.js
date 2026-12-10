"use strict";

const CITIES = {
  manila: { name: "Manila", latitude: 14.5995, longitude: 120.9842 },
  cebu: { name: "Cebu", latitude: 10.3157, longitude: 123.8854 },
  davao: { name: "Davao", latitude: 7.1907, longitude: 125.4553 },
};

const TIME_ZONE = "Asia/Manila";
const MANILA_UTC_OFFSET = "+08:00";
const charts = {
  temperature: null,
  weather: null,
  air: null,
};

const elements = {
  locationSelect: document.querySelector("#location-select"),
  refreshButton: document.querySelector("#refresh-button"),
  locationMeta: document.querySelector("#location-meta"),
  updatedAt: document.querySelector("#updated-at"),
  loadingState: document.querySelector("#loading-state"),
  errorMessage: document.querySelector("#error-message"),
  errorText: document.querySelector("#error-text"),
  temperatureValue: document.querySelector("#temperature-value"),
  conditionNote: document.querySelector("#condition-note"),
  rainValue: document.querySelector("#rain-value"),
  windValue: document.querySelector("#wind-value"),
  aqiValue: document.querySelector("#aqi-value"),
  aqiCategory: document.querySelector("#aqi-category"),
  pm25Value: document.querySelector("#pm25-value"),
  temperatureCanvas: document.querySelector("#temperature-chart"),
  weatherCanvas: document.querySelector("#weather-chart"),
  airCanvas: document.querySelector("#air-chart"),
};

function isNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function formatValue(value, digits = 0) {
  return isNumber(value) ? value.toFixed(digits) : "—";
}

function formatHour(timestamp) {
  const date = parseForecastTimestamp(timestamp);
  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(date);
}

function parseForecastTimestamp(timestamp) {
  // Open-Meteo returns local-time timestamps without an offset; interpret them as Manila time.
  return new Date(`${timestamp}${MANILA_UTC_OFFSET}`);
}

function isValidForecastTimestamp(timestamp) {
  return (
    typeof timestamp === "string" &&
    Number.isFinite(parseForecastTimestamp(timestamp).getTime())
  );
}

function getAqiDescription(value) {
  if (!isNumber(value)) return "Air quality forecast unavailable";
  if (value <= 50) return "Good";
  if (value <= 100) return "Moderate";
  if (value <= 150) return "Unhealthy for sensitive groups";
  if (value <= 200) return "Unhealthy";
  if (value <= 300) return "Very unhealthy";
  return "Hazardous";
}

function findCurrentHourIndex(times) {
  const now = Date.now();
  return times.reduce((nearestIndex, time, index) => {
    const nearestDistance = Math.abs(parseForecastTimestamp(times[nearestIndex]).getTime() - now);
    const currentDistance = Math.abs(parseForecastTimestamp(time).getTime() - now);
    return currentDistance < nearestDistance ? index : nearestIndex;
  }, 0);
}

function destroyCharts() {
  Object.keys(charts).forEach((key) => {
    if (charts[key]) {
      charts[key].destroy();
      charts[key] = null;
    }
  });
}

function clearSummary() {
  elements.temperatureValue.textContent = "—";
  elements.conditionNote.textContent = "Temperature forecast";
  elements.rainValue.innerHTML = "—<small>%</small>";
  elements.windValue.innerHTML = "—<small> km/h</small>";
  elements.aqiValue.textContent = "—";
  elements.aqiCategory.textContent = "Air quality forecast";
  elements.pm25Value.textContent = "—";
  elements.updatedAt.textContent = "";
}

function setLoading(isLoading) {
  elements.loadingState.hidden = !isLoading;
  elements.refreshButton.disabled = isLoading;
  elements.locationSelect.disabled = isLoading;
  elements.refreshButton.setAttribute("aria-busy", String(isLoading));
}

function showError(message) {
  elements.errorText.textContent = message;
  elements.errorMessage.hidden = false;
}

function hideError() {
  elements.errorMessage.hidden = true;
  elements.errorText.textContent = "";
}

function makeApiUrls(city) {
  const coordinates = `latitude=${city.latitude}&longitude=${city.longitude}`;
  const timezone = `timezone=${encodeURIComponent(TIME_ZONE)}&forecast_days=1`;
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?${coordinates}` +
    `&hourly=temperature_2m,precipitation_probability,wind_speed_10m&${timezone}`;
  const airUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?${coordinates}` +
    `&hourly=us_aqi,pm2_5&${timezone}`;

  return { weatherUrl, airUrl };
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`The data service returned HTTP ${response.status}.`);
  }
  return response.json();
}

function transformHourlyData(weatherData, airData) {
  const weather = weatherData.hourly;
  const air = airData.hourly;

  if (
    !weather ||
    !air ||
    !Array.isArray(weather.time) ||
    !Array.isArray(air.time) ||
    !Array.isArray(weather.temperature_2m) ||
    !Array.isArray(weather.precipitation_probability) ||
    !Array.isArray(weather.wind_speed_10m) ||
    !Array.isArray(air.us_aqi) ||
    !Array.isArray(air.pm2_5)
  ) {
    throw new Error("The forecast response was missing expected hourly data.");
  }

  const airIndexByTime = new Map(air.time.map((time, index) => [time, index]));
  const rows = weather.time
    .map((time, index) => {
      if (!isValidForecastTimestamp(time)) return null;

      const airIndex = airIndexByTime.get(time);
      if (airIndex === undefined) return null;

      return {
        time,
        label: formatHour(time),
        temperature: weather.temperature_2m[index],
        precipitation: weather.precipitation_probability[index],
        wind: weather.wind_speed_10m[index],
        aqi: air.us_aqi[airIndex],
        pm25: air.pm2_5[airIndex],
      };
    })
    .filter(Boolean);

  if (rows.length === 0) {
    throw new Error("The weather and air quality forecasts had no matching hourly timestamps.");
  }

  return rows;
}

function updateSummary(rows, city) {
  const current = rows[findCurrentHourIndex(rows.map((row) => row.time))];
  elements.temperatureValue.textContent = formatValue(current.temperature);
  elements.conditionNote.textContent =
    isNumber(current.temperature) ? "Forecast temperature" : "Temperature forecast unavailable";
  elements.rainValue.innerHTML = `${formatValue(current.precipitation)}<small>%</small>`;
  elements.windValue.innerHTML = `${formatValue(current.wind)}<small> km/h</small>`;
  elements.aqiValue.textContent = formatValue(current.aqi);
  elements.aqiCategory.textContent = getAqiDescription(current.aqi);
  elements.pm25Value.textContent = formatValue(current.pm25, 1);
  elements.locationMeta.innerHTML = `${city.name}, Philippines <span>•</span> Forecast for today`;
  elements.updatedAt.textContent = `Updated ${new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(new Date())}`;
}

function chartBaseOptions(yTitle, y1Title = null) {
  const scales = {
    x: {
      title: { display: true, text: "Time (hours)", color: "#81929d", font: { size: 10 } },
      grid: { display: false },
      ticks: {
        color: "#8797a2",
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: 12,
        font: { size: 9 },
      },
      border: { display: false },
    },
    y: {
      type: "linear",
      position: "left",
      title: { display: true, text: yTitle, color: "#81929d", font: { size: 10 } },
      beginAtZero: true,
      grid: { color: "rgba(224, 233, 238, 0.7)", drawBorder: false },
      ticks: { color: "#8797a2", font: { size: 9 }, padding: 7 },
      border: { display: false },
    },
  };

  if (y1Title) {
    scales.y1 = {
      type: "linear",
      position: "right",
      title: { display: true, text: y1Title, color: "#81929d", font: { size: 10 } },
      beginAtZero: true,
      grid: { drawOnChartArea: false },
      ticks: { color: "#8797a2", font: { size: 9 }, padding: 7 },
      border: { display: false },
    };
  }

  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#244256",
        padding: 10,
        titleFont: { family: "DM Sans", size: 11 },
        bodyFont: { family: "DM Sans", size: 10 },
        cornerRadius: 7,
      },
    },
    scales,
  };
}

function renderCharts(rows) {
  destroyCharts();
  const labels = rows.map((row) => row.label);

  charts.temperature = new Chart(elements.temperatureCanvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Temperature (°C)",
          data: rows.map((row) => (isNumber(row.temperature) ? row.temperature : null)),
          borderColor: "#37aa9a",
          backgroundColor: "rgba(55, 170, 154, 0.12)",
          fill: true,
          tension: 0.36,
          pointRadius: 2,
          pointHoverRadius: 5,
          pointBackgroundColor: "#ffffff",
          pointBorderColor: "#37aa9a",
          pointBorderWidth: 2,
          borderWidth: 2.5,
          spanGaps: false,
        },
      ],
    },
    options: {
      ...chartBaseOptions("Temperature (°C)"),
      plugins: {
        ...chartBaseOptions("Temperature (°C)").plugins,
        tooltip: {
          ...chartBaseOptions("Temperature (°C)").plugins.tooltip,
          callbacks: {
            label: (context) => ` ${formatValue(context.parsed.y, 1)} °C`,
          },
        },
      },
    },
  });

  charts.weather = new Chart(elements.weatherCanvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Rain probability (%)",
          data: rows.map((row) => (isNumber(row.precipitation) ? row.precipitation : null)),
          yAxisID: "y",
          backgroundColor: "rgba(74, 154, 232, 0.75)",
          borderRadius: 3,
          maxBarThickness: 15,
        },
        {
          label: "Wind speed (km/h)",
          data: rows.map((row) => (isNumber(row.wind) ? row.wind : null)),
          yAxisID: "y1",
          backgroundColor: "rgba(77, 185, 158, 0.75)",
          borderRadius: 3,
          maxBarThickness: 15,
        },
      ],
    },
    options: {
      ...chartBaseOptions("Rain probability (%)", "Wind speed (km/h)"),
      plugins: { ...chartBaseOptions("Rain probability (%)").plugins },
    },
  });

  charts.air = new Chart(elements.airCanvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "US AQI",
          data: rows.map((row) => (isNumber(row.aqi) ? row.aqi : null)),
          yAxisID: "y",
          borderColor: "#35ad9b",
          backgroundColor: "rgba(53, 173, 155, 0.1)",
          tension: 0.34,
          fill: false,
          pointRadius: 2,
          pointHoverRadius: 5,
          borderWidth: 2.2,
          spanGaps: false,
        },
        {
          label: "PM2.5 (µg/m³)",
          data: rows.map((row) => (isNumber(row.pm25) ? row.pm25 : null)),
          yAxisID: "y1",
          borderColor: "#e9a84e",
          backgroundColor: "rgba(233, 168, 78, 0.1)",
          tension: 0.34,
          fill: false,
          pointRadius: 2,
          pointHoverRadius: 5,
          borderWidth: 2.2,
          spanGaps: false,
        },
      ],
    },
    options: {
      ...chartBaseOptions("US AQI", "PM2.5 (µg/m³)"),
      plugins: {
        ...chartBaseOptions("US AQI", "PM2.5 (µg/m³)").plugins,
        tooltip: {
          ...chartBaseOptions("US AQI", "PM2.5 (µg/m³)").plugins.tooltip,
          callbacks: {
            label: (context) => {
              const unit = context.dataset.label === "US AQI" ? " AQI" : " µg/m³";
              return ` ${formatValue(context.parsed.y, 1)}${unit}`;
            },
          },
        },
      },
    },
  });
}

async function loadForecast() {
  const city = CITIES[elements.locationSelect.value];
  if (!city) {
    showError("Please choose one of the available cities and try again.");
    return;
  }

  hideError();
  setLoading(true);
  clearSummary();
  elements.locationMeta.textContent = `${city.name}, Philippines • Forecast for today`;
  destroyCharts();

  if (typeof Chart === "undefined") {
    showError("The chart library could not be loaded. Check your internet connection and reload the page.");
    setLoading(false);
    return;
  }

  try {
    const { weatherUrl, airUrl } = makeApiUrls(city);
    const [weatherData, airData] = await Promise.all([
      fetchJson(weatherUrl),
      fetchJson(airUrl),
    ]);
    const rows = transformHourlyData(weatherData, airData);
    updateSummary(rows, city);
    renderCharts(rows);
  } catch (error) {
    console.error("Could not load the forecast:", error);
    showError(
      "We couldn't load the weather and air quality forecast. Check your internet connection and try refreshing. " +
        (error instanceof Error ? error.message : "Please try again.")
    );
  } finally {
    setLoading(false);
  }
}

elements.locationSelect.addEventListener("change", loadForecast);
elements.refreshButton.addEventListener("click", loadForecast);

loadForecast();
