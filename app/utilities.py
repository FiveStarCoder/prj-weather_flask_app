# custom imports/modules
import math
import re

from flask import jsonify

from datetime import datetime, timedelta, timezone as datetime_timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from geopy.geocoders import Nominatim


# Custom Modules
from .external_api_interaction import WeatherExternalAPI

def get_coords_loc_address(lat, lon):
    """Returns the Coordinates full address name"""
    
    # Initialize the geocoder with a custom user_agent name
    geolocator = Nominatim(user_agent="my_reverse_geocoder_app")

    # Get the location
    location = geolocator.reverse((lat, lon), language="en")

    if location:
        return location.address

    return ""

def get_address_coords(address:str):
    """Return a geocoded location for an address, or None when it is not found."""
    geolocator = Nominatim(user_agent="weather_intelligence_app")
    return geolocator.geocode(address, language="en", exactly_one=True, timeout=8)

    
def get_weather_data(payload, weather_type):
    """This functions call the external module to interact with the external api and return the results"""

    weather_api = WeatherExternalAPI()
    print(payload)

    data = weather_api.get_weather_data(payload) if weather_type == 'weather' else weather_api.get_air_info(payload)
    return data



def payload_builder(latitude, longitude, weather_type="weather"):
    """This function builds the payload for the external api call"""
    
    if weather_type.lower() == 'weather':
        payload = {
            "latitude": latitude,
            "longitude": longitude,
            "timezone":"auto",
            "hourly": ["temperature_2m", "precipitation_probability","relative_humidity_2m",'dew_point_2m', 'visibility'],
            "daily": ["uv_index_max","temperature_2m_max","temperature_2m_min","precipitation_probability_max","cloud_cover_mean","sunrise","sunset",
                    "daylight_duration","sunshine_duration"],
            "current": ['temperature_2m', 'relative_humidity_2m','surface_pressure','cloud_cover',
                        "wind_direction_10m",
                        "wind_speed_10m",
                        "wind_gusts_10m",
                        ]}

    else:
        payload = {
            "latitude": latitude,
            "longitude": longitude,
            "timezone":"auto",
            "current": ["pm10","pm2_5","us_aqi","ozone"]  
        }
        

        
    
    
    return payload


def validate_location(latitude_value, longitude_value):

    if latitude_value is None or longitude_value is None:
        return jsonify(error="Both latitude and longitude are required."), 400 # show alerts instead

    try:
        latitude = float(latitude_value)
        longitude = float(longitude_value)
    except ValueError:
        return jsonify(error="Latitude and longitude must be numbers."), 400 # show alerts instead

    if (
        not math.isfinite(latitude)
        or not math.isfinite(longitude)
        or not -90 <= latitude <= 90
        or not -180 <= longitude <= 180
    ):
        return (
            jsonify(error="Coordinates are outside the valid latitude/longitude range."),
            400,
        ) # show alerts instead


def get_current_hour_temp(hourly_data):
    """"Get the temperature for the current hour -- WHOLE"""
    
    current_hour_temp = hourly_data.get("current", []).get("temperature_2m", None)

    

    return current_hour_temp


def get_current_humidity(weather_data):
    """Gets the Current Humidity Level"""

    current_humidity = weather_data.get("current", {}).get("relative_humidity_2m", None)
    print(weather_data)

    print("Current Humiti", current_humidity)
    return current_humidity
    


def get_current_dew_point(dew_point_2m,hourly_time, today_time):
    # Format the today time
    today_time = today_time + ":00"
    current_time_idx = next((idx for idx, t in enumerate(hourly_time) if t.endswith(today_time)), None)
    if current_time_idx is not None:
        return dew_point_2m[current_time_idx]
    return 0

def get_current_visibility(visibilities,hourly_time, today_time):
    # Format the today time
    today_time = today_time + ":00"
    current_time_idx = next((idx for idx, t in enumerate(hourly_time) if t.endswith(today_time)), None)
    if current_time_idx is not None:
        return visibilities[current_time_idx]
    return 0

def get_current_uv_index(daily_data):
    uv_indices = daily_data.get("uv_index_max", [])
    return uv_indices[0] if uv_indices else None


def get_surface_pressure(weather_data):
    curr_surface_pressure = weather_data.get("current", {}).get("surface_pressure", None)

    return curr_surface_pressure

def get_cloud_cover(weather_data):

    curr_cloud_cover = weather_data.get("current", {}).get("cloud_cover", None)

    return curr_cloud_cover

def get_weekly_forecast(daily_data):

    # weekly forecast
    WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

    dates = daily_data.get("time", [])[:5]
    
    weekly_forecast = {
        "days": [WEEKDAYS[datetime.strptime(date, "%Y-%m-%d").weekday()] for date in dates],
        "dates":dates,
        "temps_max": daily_data.get("temperature_2m_max", [])[:5],
        "temps_min": daily_data.get("temperature_2m_min", [])[:5],
        "rain_prob": daily_data.get("precipitation_probability_max", [])[:5],
        "cloud_cover": daily_data.get("cloud_cover_mean", [])[:5],
    }


    return weekly_forecast

def get_current_wind_info(weather_data):
    windInfo = {}

    current = weather_data.get("current",{})
    windInfo["wind_direction_10m"] = current.get("wind_direction_10m")
    windInfo["wind_speed_10m"] = current.get("wind_speed_10m")
    windInfo["wind_gusts_10m"] = current.get("wind_gusts_10m")


    return windInfo


def get_current_daylight_info(weather_data):
    daylightInfo = {}

    daily = weather_data.get("daily",{})
    daylightInfo["sunrise"] = daily.get("sunrise", [None])[0]
    daylightInfo["sunset"] = daily.get("sunset", [None])[0]
    daylightInfo["daylight_duration"] = daily.get("daylight_duration", [None])[0]
    daylightInfo["sunshine_duration"] = daily.get("sunshine_duration", [None])[0]
    daylightInfo["utc_offset_seconds"] = weather_data.get("utc_offset_seconds")

    return daylightInfo

def get_location_current_datetime(weather_data):
    """Return the current local datetime reported by the weather provider."""
    current_time = weather_data.get("current", {}).get("time")
    if isinstance(current_time, str):
        try:
            return datetime.fromisoformat(current_time)
        except ValueError:
            pass

    timezone_name = weather_data.get("timezone")
    if timezone_name:
        try:
            return datetime.now(ZoneInfo(timezone_name))
        except (ZoneInfoNotFoundError, ValueError):
            pass

    utc_offset_seconds = weather_data.get("utc_offset_seconds")
    if utc_offset_seconds is not None:
        try:
            location_timezone = datetime_timezone(timedelta(seconds=int(utc_offset_seconds)))
            return datetime.now(location_timezone)
        except (TypeError, ValueError, OverflowError):
            pass

    return datetime.now()


def get_hourly_data(weather_data):
    """This function extracts the hourly data from the weather data"""

    hourly_data = weather_data.get("hourly", {})
    

    # get the today data only
    today_times = get_location_current_datetime(weather_data).strftime("%Y-%m-%d %H")
    today_date, today_time = today_times.split(" ")
    hourly_time = [time for time in hourly_data.get("time", []) if time.startswith(today_date)]
    temperature_2m = hourly_data.get("temperature_2m", [])[:len(hourly_time)]
    precipitation_probability = hourly_data.get("precipitation_probability", [])[:len(hourly_time)]
    relative_humidity = hourly_data.get("relative_humidity_2m", [])[:len(hourly_time)]
    dew_point_2m = hourly_data.get("dew_point_2m", [])[:len(hourly_time)]
    visibilities = hourly_data.get("visibility", [])[:len(hourly_time)]
    daily_data = weather_data.get("daily", {})
    
    #frame the data into the structure
    hours_data = []

    for time, temperature, rain_prob in zip(hourly_time, temperature_2m, precipitation_probability):
        time = time.split("T")[1]  # Extract the time part from the ISO 8601 format
        time = time.replace(":00", "")  # Remove the ":00" part from the time
        time = re.sub(r"^0", "", time)  # Remove leading zero from the hour
        
        
        data = {
            "time":time,
            "temperature_c":temperature,
            "rain_probability":rain_prob,
                    }
        
        hours_data.append(data)

    # Get temp for the current hour
    current_hour_temp = get_current_hour_temp(weather_data)
    # get the current Humidity Level
    current_hum = get_current_humidity(weather_data)

    # get the current dew point
    current_dew_point = get_current_dew_point(dew_point_2m,hourly_time, today_time)

    # get the current visibility
    curr_visibility = get_current_visibility(visibilities,hourly_time, today_time)

    # get the current daily uv index value
    uv_index = get_current_uv_index(daily_data)

    # get current surface pressure
    surface_pressure = get_surface_pressure(weather_data)
    
    # get the cloud cover current
    cloud_cover = get_cloud_cover(weather_data)

    # get the 5 day forcast
    week_forecast = get_weekly_forecast(daily_data)

    # get the current wind info
    currentWind = get_current_wind_info(weather_data)

    # get the current daylight info
    daylightInfo = get_current_daylight_info(weather_data)

    return hours_data, current_hour_temp, current_hum, current_dew_point,curr_visibility, uv_index, surface_pressure, cloud_cover, week_forecast,currentWind, daylightInfo, today_time


def get_air_data(air_data):
    """This function extracts the air data from the air data"""

    current_air_data = air_data.get("current", {})

    pm10 = current_air_data.get("pm10", None)
    pm2_5 = current_air_data.get("pm2_5", None)
    us_aqi = current_air_data.get("us_aqi", None)
    ozone = current_air_data.get("ozone", None)
    timezone = air_data.get("timezone") or current_air_data.get("timezone")
    timezone_abbr = (
        air_data.get("timezone_abbreviation")
        or air_data.get("timezone_abbr")
        or current_air_data.get("timezone_abbreviation")
        or current_air_data.get("timezone_abbr")
    )


    return {
        "timezone":timezone,
        "timezone_abbr":timezone_abbr,
        "pm10": pm10,
        "pm2_5": pm2_5,
        "us_aqi": us_aqi,
        "ozone": ozone,
    }