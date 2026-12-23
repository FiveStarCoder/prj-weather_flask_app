from flask import Flask

# Custom Modules
from .extentions import cache



def create_app() -> Flask:
    app = Flask(__name__, static_folder="../static", static_url_path="/static")

    # Register the Cache
    app.config.update(CACHE_TYPE="SimpleCache", CACHE_DEFAULT_TIMEOUT=600)
    cache.init_app(app)

    from app.routes import main

    app.register_blueprint(main)
    return app
