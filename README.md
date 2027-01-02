# Weather dashboard

This project serves the existing weather dashboard through Flask.

## Run locally

From the project directory in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python run.py
```

Open <http://127.0.0.1:5000/> to view the dashboard. The `/api/health`
endpoint returns a small JSON health check.

The hourly chart loads its data from `GET /api/hourly`. The response contains
an `hours` array with a display time, temperature in Celsius, and rain
probability (0–100) for each point. The route currently returns illustrative
sample data; replace this response with the desired weather data source to
populate the chart dynamically.

Search for weather by entering a city, street address, or landmark. The
`GET /api/geocode` endpoint resolves the address to coordinates, which are
then sent to `GET /api/weather` and `GET /api/hourly`.

## Project layout

```text
app/
  __init__.py       Flask application factory
  routes.py         Page and API routes
static/
  index.html        Weather dashboard
  dashboard.css     Dashboard styles
tests/
  test_app.py       Flask smoke tests
requirements.txt
run.py              Local development entry point
```

Run the smoke tests with:

```powershell
python -m unittest discover -s tests
```
