from datetime import datetime
import math

import requests


from flask import Blueprint, current_app, jsonify, request, send_from_directory
from geopy.exc import GeocoderServiceError

# custom modules
from .utilities import get_address_coords, get_coords_loc_address, get_weather_data, payload_builder, validate_location, get_hourly_data, get_air_data
from app.extentions import cache # Used to cache the api response



main = Blueprint("main", __name__)


@main.get("/")
def index():
    return send_from_directory(current_app.static_folder, "index.html")


def get_full_weather(latitude_value, longitude_value, payload, weather_type):
    """Implements Flask Caching"""
    today_times = datetime.now().strftime("%Y-%m-%d %H")
    today_date, today_time = today_times.split(" ")
    key = f"weather:{latitude_value}:{longitude_value}:{today_date}:{today_time}"  # unique key for caching based on latitude, longitude, and current date and hour
    
    weather_data = cache.get(key) # ignore this as this was implemented for cache
    weather_data = get_weather_data(payload, weather_type)

    # if weather_data is None:   
    #     print("DATA IS NOT IN CACHE...")                   # only hit the API on a cache miss
    #     weather_data = get_weather_data(payload)
    #     print("WEATHER DATA\n", weather_data)
    #     print("*"*20)

    #     cache.set(key, weather_data)

    return weather_data

def get_latlong_validated():
    # get the address string first

    lat = request.args.get("latitude")
    lon = request.args.get("longitude")
    validate_location(lat, lon)
    print("Input Validated..")
    
    return lat, lon

def load_weather(lat, lon, weather_type : str = "weather"):
    
    payload = payload_builder(lat, lon, weather_type)
    print("Payload was built.")

    return get_full_weather(lat, lon, payload, weather_type)   # plain dict, cached inside

    

@main.get("/api/weather")
def get_weather():
    """Fetch weather data for the requested latitude and longitude."""
    try:
        print("Getting Weather Data...")
        latitude = request.args.get("latitude")
        longitude = request.args.get("longitude")
        validation_error = validate_location(latitude, longitude)
        if validation_error is not None:
            return validation_error
        return jsonify(load_weather(latitude, longitude))
    except requests.RequestException:
        current_app.logger.exception("Weather provider request failed")
        return jsonify(error="Weather provider is unavailable."), 502


@main.get("/api/geocode")
def geocode_address():
    address = request.args.get("address", "").strip()
    if not address:
        return jsonify(error="A location address is required."), 400

    try:
        location = get_address_coords(address)
    except GeocoderServiceError:
        current_app.logger.exception("Address geocoding request failed")
        return jsonify(error="The location search service is unavailable."), 502

    if location is None:
        return jsonify(error="No matching location was found. Try a nearby city or a more specific address."), 404

    return jsonify(latitude=location.latitude, longitude=location.longitude, address=location.address)




@main.get("/api/health")
@cache.cached(timeout=60)  # Cache the health check response for 60 seconds
def health():
    return jsonify(status="ok")


@main.get("/api/hourly")
def hourly_forecast():
    print("Getting Hourly Data")
    lat, lon = get_latlong_validated()
    weather_data = load_weather(lat, lon ,weather_type='weather')            # cache hit, no second API call, Loads all the data with predefined parameters

    air_data = load_weather(lat, lon, weather_type='air') # get the air data                        

    print("Full Version Got for both WEATHER & AIR...")


    try:
        # get the hourly data for today
        print("PRocessnig hourdl data")
        weather_data_hourly_today, current_hour_temp, curr_hum, current_dew_point, curr_visibility, uv_index, surface_pressure, cloud_cover, week_forecast, current_wind, daylight_info,today_time = get_hourly_data(weather_data)
        print("\n\n\n**************\nWeather data parsed..", weather_data_hourly_today)

        print('Processing AIR Data')
        air_data_current = get_air_data(air_data)
        print("AIR INFO RES:\n", air_data_current)


        # get coords location address
        location_address = get_coords_loc_address(lat, lon)

    except Exception as e:
        current_app.logger.exception("Failed to parse hourly data")
        return jsonify(error="Failed to parse hourly data."), 500
    

    return jsonify(
        hours=weather_data_hourly_today,
        current_hour_temp=current_hour_temp,
        current_humidity=curr_hum,
        current_dew_point=current_dew_point,
        current_visibility=curr_visibility,
        uv_index=uv_index,
        surface_pressure=surface_pressure,
        cloud_cover=cloud_cover,
        week_forecast=week_forecast,
        currentWind=current_wind,
        daylightInfo=daylight_info,
        air_info = air_data_current,
        timezone = air_data_current.get("timezone"),
        timezone_abbr = air_data_current.get("timezone_abbr"),
        lat = lat,
        lon = lon,
        time  = today_time,
        location_address = location_address,
    )


    
    # return jsonify(
    #     hours=[
    #         {"time": "10 AM", "temperature_c": 18, "rain_probability": 10},
    #         {"time": "11 AM", "temperature_c": 19, "rain_probability": 12},
    #         {"time": "12 PM", "temperature_c": 20, "rain_probability": 5},
    #         {"time": "1 PM", "temperature_c": 21, "rain_probability": 4},
    #         {"time": "2 PM", "temperature_c": 20, "rain_probability": 6},
    #         {"time": "4 PM", "temperature_c": 18, "rain_probability": 8},
    #         {"time": "6 PM", "temperature_c": 16, "rain_probability": 15},
    #         {"time": "8 PM", "temperature_c": 15, "rain_probability": 10},
    #         {"time": "10 PM", "temperature_c": 14, "rain_probability": 8},
    #         {"time": "12 AM", "temperature_c": 14, "rain_probability": 5},
    #     ]
    # )
