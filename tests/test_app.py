import unittest
from types import SimpleNamespace
from unittest.mock import patch

import requests
from app import create_app
from app.utilities import (
    get_air_data,
    get_current_uv_index,
    get_location_current_datetime,
    payload_builder,
)


class AppTestCase(unittest.TestCase):
    def setUp(self):
        self.client = create_app().test_client()

    def test_home_page_serves_dashboard(self):
        with self.client.get("/") as response:
            self.assertEqual(response.status_code, 200)
            self.assertIn(b'id="location-search"', response.data)
            self.assertIn(b'name="address"', response.data)
            self.assertIn(b'placeholder="Enter a city, address, or landmark"', response.data)
            self.assertIn(b'id="theme-toggle"', response.data)

    def test_dashboard_stylesheet_is_served(self):
        with self.client.get("/static/dashboard.css") as response:
            self.assertEqual(response.status_code, 200)
            self.assertIn(b":root", response.data)
            self.assertIn(b'html[data-theme="dark"]', response.data)

    def test_dashboard_script_is_served(self):
        with self.client.get("/static/dashboard.js") as response:
            self.assertEqual(response.status_code, 200)
            self.assertIn(b"coordinateDisplay.textContent", response.data)
            self.assertIn(b"weather-dashboard-theme", response.data)

    def test_health_endpoint(self):
        response = self.client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok"})

    @patch("app.routes.get_address_coords")
    def test_geocode_endpoint_returns_coordinates_for_address(self, get_address_coords):
        get_address_coords.return_value = SimpleNamespace(
            latitude=40.7128, longitude=-74.006, address="New York, NY"
        )

        response = self.client.get("/api/geocode?address=New%20York%2C%20NY")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json(),
            {"latitude": 40.7128, "longitude": -74.006, "address": "New York, NY"},
        )
        get_address_coords.assert_called_once_with("New York, NY")

    def test_geocode_endpoint_rejects_empty_address(self):
        response = self.client.get("/api/geocode?address=%20%20")

        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.get_json())

    @patch("app.routes.get_address_coords", return_value=None)
    def test_geocode_endpoint_reports_unknown_address(self, get_address_coords):
        response = self.client.get("/api/geocode?address=Nowhere")

        self.assertEqual(response.status_code, 404)
        self.assertIn("error", response.get_json())
        get_address_coords.assert_called_once_with("Nowhere")

    def test_hourly_forecast_endpoint(self):
        response = self.client.get("/api/hourly")
        payload = response.get_json()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(payload["hours"]), 10)
        self.assertEqual(
            payload["hours"][0],
            {
                "time": "10 AM",
                "temperature_c": 18,
                "rain_probability": 10,
            },
        )
        self.assertTrue(
            all(0 <= hour["rain_probability"] <= 100 for hour in payload["hours"])
        )

    @patch("app.routes.get_weather_data", return_value={"temperature": 18})
    def test_weather_endpoint_forwards_coordinates(self, get_weather_data):
        response = self.client.get("/api/weather?latitude=37.77&longitude=-122.42")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"temperature": 18})
        get_weather_data.assert_called_once_with(
            {
                "latitude": 37.77,
                "longitude": -122.42,
                "hourly": ["temperature_2m"],
            }
        )

    def test_weather_endpoint_rejects_invalid_coordinates(self):
        invalid_queries = (
            "/api/weather",
            "/api/weather?latitude=north&longitude=10",
            "/api/weather?latitude=91&longitude=10",
            "/api/weather?latitude=10&longitude=-181",
        )

        for query in invalid_queries:
            with self.subTest(query=query):
                response = self.client.get(query)
                self.assertEqual(response.status_code, 400)
                self.assertIn("error", response.get_json())

    @patch("app.routes.get_weather_data", side_effect=requests.Timeout)
    def test_weather_endpoint_reports_provider_failure(self, get_weather_data):
        response = self.client.get("/api/weather?latitude=37.77&longitude=-122.42")

        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.get_json(), {"error": "Weather provider is unavailable."})
        get_weather_data.assert_called_once()


class LocationTimezoneTestCase(unittest.TestCase):
    def test_location_datetime_uses_provider_current_time(self):
        weather_data = {
            "timezone": "America/New_York",
            "current": {"time": "2026-12-24T03:15"},
        }

        location_time = get_location_current_datetime(weather_data)

        self.assertEqual(location_time.strftime("%Y-%m-%d %H"), "2026-12-24 03")

    def test_air_data_reads_top_level_timezone_fields(self):
        air_data = {
            "timezone": "America/New_York",
            "timezone_abbreviation": "EST",
            "current": {"pm10": 12, "pm2_5": 8, "us_aqi": 32, "ozone": 40},
        }

        result = get_air_data(air_data)

        self.assertEqual(result["timezone"], "America/New_York")
        self.assertEqual(result["timezone_abbr"], "EST")


class UvIndexTestCase(unittest.TestCase):
    def test_payload_requests_daily_uv_maximum(self):
        payload = payload_builder(37.77, -122.42)

        self.assertIn("uv_index_max", payload["daily"])

    def test_current_uv_index_uses_first_daily_value(self):
        uv_index = get_current_uv_index({"uv_index_max": [5.2, 7.1]})

        self.assertEqual(uv_index, 5.2)


if __name__ == "__main__":
    unittest.main()
