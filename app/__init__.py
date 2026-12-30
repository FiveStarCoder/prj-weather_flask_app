from flask import Flask

# Custom Modules
from .extentions import cache
from dotenv import load_dotenv
import os




def create_app() -> Flask:
    app = Flask(__name__, static_folder="../static", static_url_path="/static")

    # Register the Cache
    # Use "SimpleCache" for local dev, "RedisCache" for multi-worker production

    # 1. Environment-driven Debug Mode (defaults to False for safety)
    is_debug = os.environ.get("DEBUG_TYPE", "False").lower() == "true"

    # 2. Environment-driven Cache (defaults to SimpleCache locally, uses Redis if REDIS_URL is set)
    redis_url = os.environ.get("REDIS_URL")
    if redis_url:
        cache_config = {
            "CACHE_TYPE": "RedisCache",
            "CACHE_REDIS_URL": redis_url,
            "CACHE_DEFAULT_TIMEOUT": 600,
        }
    else:
        cache_config = {"CACHE_TYPE": "SimpleCache", "CACHE_DEFAULT_TIMEOUT": 600}

    # app.config.update(CACHE_TYPE="SimpleCache", CACHE_DEFAULT_TIMEOUT=600)
    app.config.update(DEBUG=is_debug, **cache_config)
    
    # app.config.update(CACHE_TYPE="RedisCache", CACHE_REDIS_URL = "redis://localhost:6379/0", CACHE_DEFAULT_TIMEOUT=600)
    cache.init_app(app)

    from app.routes import main

    app.register_blueprint(main)
    return app
