import requests_cache
from retry_requests import retry


class WeatherExternalAPI:
    def __init__(self, api_key=""):
        # Setup the Open-Meteo API client with cache and retry on error
        self.cache_session = requests_cache.CachedSession('.cache', expire_after = 3600)
        self.retry_session = retry(self.cache_session, retries = 5, backoff_factor = 0.2)
        
        self.url = "https://weather-api-application.fastapicloud.dev/weather"
        self.AIRAPIURL = "https://weather-api-application.fastapicloud.dev/air"
        self.HEADERS = {
             "MyWeatherAPI": "CREATIVE_WEATHER110"
        }

    def get_weather_data(self, payload):
        response = self.retry_session.get(self.url, json=payload, headers=self.HEADERS)
        response.raise_for_status()
        return response.json()

    def get_air_info(self, payload):
        response = self.retry_session.get(self.AIRAPIURL, json=payload, headers=self.HEADERS)
        response.raise_for_status()
        return response.json()
