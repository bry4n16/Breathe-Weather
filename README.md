# Breathe & Weather

A beginner-friendly weather and air quality dashboard for **Manila, Cebu, and Davao, Philippines**. It brings hourly weather and air quality forecasts together to help people make more informed decisions about spending time outdoors.

> **Main research question:** “Is it a good and safe day to go outside based on the weather and air quality?”

## Who this is for

Residents, students, commuters, and outdoor enthusiasts who want a quick view of local weather and air quality before planning outdoor activities.

## APIs used

This project uses the public, keyless [Open-Meteo Weather Forecast API](https://open-meteo.com/en/docs) and [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality). No API keys, paid API subscriptions, server, or build tools are needed.

Example requests for Manila:

- Weather: [https://api.open-meteo.com/v1/forecast?latitude=14.5995&longitude=120.9842&hourly=temperature_2m,precipitation_probability,wind_speed_10m&timezone=Asia%2FManila&forecast_days=1](https://api.open-meteo.com/v1/forecast?latitude=14.5995&longitude=120.9842&hourly=temperature_2m,precipitation_probability,wind_speed_10m&timezone=Asia%2FManila&forecast_days=1)
- Air quality: [https://air-quality-api.open-meteo.com/v1/air-quality?latitude=14.5995&longitude=120.9842&hourly=us_aqi,pm2_5&timezone=Asia%2FManila&forecast_days=1](https://air-quality-api.open-meteo.com/v1/air-quality?latitude=14.5995&longitude=120.9842&hourly=us_aqi,pm2_5&timezone=Asia%2FManila&forecast_days=1)

The weather response contains `hourly.time`, `hourly.temperature_2m`, `hourly.precipitation_probability`, and `hourly.wind_speed_10m`. The air quality response contains `hourly.time`, `hourly.us_aqi`, and `hourly.pm2_5`.

## Charts

1. **Hourly Temperature Forecast** — a line chart of hourly temperature in °C.
2. **Rain Probability and Wind Speed** — a bar chart showing rain probability (%) and wind speed (km/h) with separate, labeled vertical axes.
3. **Hourly Air Quality Trends** — a two-line chart of US AQI and PM2.5 (µg/m³), with separate, labeled axes and a legend.

Each chart has readable local-time labels, units, responsive sizing, and tooltips. Chart.js is loaded from its public CDN.

## Data transformation

`script.js` requests both APIs concurrently with `Promise.all()` and `async`/`await`. It matches their hourly arrays by the exact timestamp so values from different hours are not accidentally combined. Timestamps are displayed as readable Manila-time hour labels; rows with missing or invalid timestamps are skipped. Missing numeric values are represented as chart gaps or `—` in the summary instead of being replaced with made-up readings. The summary uses the forecast hour nearest the current time; it is a forecast, not a live sensor observation.

## Interactivity and error handling

- Choose Manila, Cebu, or Davao to request data for that city's coordinates and redraw all three charts.
- Select **Refresh** to fetch updated forecast data.
- A loading indicator appears while both API requests are in progress.
- If an API request, data transformation, or chart-library load fails, the dashboard shows one clear error message. Details are also written to the browser Console for debugging.
- Existing Chart.js objects are destroyed before new charts are created.

## Run locally

1. Download or clone this project and open the `breathe-weather` folder.
2. Start a local static web server in that folder. For example, if Python is already installed, open a terminal there and run:

   ```text
   python -m http.server 8000
   ```

   Python is only a way to serve the static files locally; the application itself does not use Python or Node.js.
3. Open [http://localhost:8000](http://localhost:8000) in a browser.
4. Allow the page to load. It needs an internet connection to access Open-Meteo, Google Fonts, and Chart.js.

Opening `index.html` directly may work in some browsers, but a local server is recommended for consistent testing.

## Test and troubleshoot

1. Open browser Developer Tools (usually **F12**) and select the **Network** tab.
2. Reload the page and look for requests to `api.open-meteo.com` and `air-quality-api.open-meteo.com`. Select each request and check that its status is **200**. Check the **Response** tab to see the `hourly` object and its arrays.
3. Select Cebu or Davao and confirm that the API requests and all three charts update. Press **Refresh** to reload the data.
4. Select the **Console** tab in Developer Tools. A healthy run should have no red JavaScript errors. If loading fails, read the dashboard error and the associated Console message.
5. To test a phone-sized layout, use the browser's responsive/device toolbar (often **Ctrl+Shift+M** in Chrome/Edge), choose a phone size, and confirm the selector, summary cards, and charts fit the screen. You can also open the deployed URL on a phone.

## GitHub

Create a GitHub repository, then from the project folder run:

```text
git init
git add index.html style.css script.js README.md
git commit -m "Build Breathe & Weather dashboard"
git branch -M main
git remote add origin https://github.com/bry4n16/Breathe-Weather.git
git push -u origin main
```

Replace the example remote with your own repository URL.

**GitHub repository:** `https://github.com/bry4n16/Breathe-Weather.git`

## Deploy to Vercel

1. Push the project to GitHub using the steps above.
2. Sign in to [Vercel](https://vercel.com/) and choose **Add New → Project**.
3. Import your GitHub repository. If the `breathe-weather` folder is inside a larger repository, set **Root Directory** to `breathe-weather`.
4. Use the **Other** framework preset (static site). There is no build command and no output directory to configure for this plain HTML/CSS/JavaScript project.
5. Choose **Deploy**. When deployment finishes, open the Vercel URL and repeat the desktop, mobile, and Network-tab checks.
6. Every push to the connected branch can trigger a new deployment.

**Vercel live application:** `https://breatheweather.vercel.app`

There are no secrets or API keys to configure or expose. Keep the GitHub and Vercel placeholders above updated with your own links after you create and deploy those resources; this project has not been deployed automatically.
