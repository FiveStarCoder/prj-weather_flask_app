from flask import Flask

# Custom Modules
from .extentions import cache



def create_app() -> Flask:
    app = Flask(__name__, static_folder="../static", static_url_path="/static")

    # Register the Cache
    # Use "SimpleCache" for local dev, "RedisCache" for multi-worker production

    app.config.update(CACHE_TYPE="SimpleCache", CACHE_DEFAULT_TIMEOUT=600)

    # app.config.update(CACHE_TYPE="RedisCache", CACHE_REDIS_URL = "redis://localhost:6379/0", CACHE_DEFAULT_TIMEOUT=600)
    cache.init_app(app)

    from app.routes import main

    app.register_blueprint(main)
    return app
