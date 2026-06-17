"""Flask application that fetches and serves BigQuery release notes."""

import xml.etree.ElementTree as ET
from datetime import datetime

import requests
from flask import Flask, jsonify, render_template

app = Flask(__name__)

BQ_FEED_URL = "https://cloud.google.com/feeds/bigquery-release-notes.xml"

# Namespace map for the Atom feed
NS = {"atom": "http://www.w3.org/2005/Atom"}


import time

# Simple in‑memory cache structure
_cache = {
    "data": None,      # Cached release entries
    "timestamp": 0,    # Unix time when cache was populated
    "ttl": 300         # Time‑to‑live in seconds (5 minutes)
}

def fetch_release_notes():
    """Fetch release notes with caching.
    The function checks an in‑memory cache first; if the data is older than
    ``_cache['ttl']`` seconds it refetches the XML feed, parses it and updates
    the cache. This dramatically reduces latency on repeated refreshes.
    """
    now = time.time()
    # Return cached data if still fresh
    if _cache["data"] is not None and (now - _cache["timestamp"] < _cache["ttl"]):
        return _cache["data"]

    # Cache miss – fetch from remote feed
    response = requests.get(BQ_FEED_URL, timeout=30)
    response.raise_for_status()

    root = ET.fromstring(response.content)
    entries = []

    for entry in root.findall("atom:entry", NS):
        title = entry.findtext("atom:title", default="", namespaces=NS).strip()
        link_el = entry.find("atom:link", NS)
        link = link_el.get("href", "") if link_el is not None else ""
        updated = entry.findtext("atom:updated", default="", namespaces=NS).strip()
        content_el = entry.find("atom:content", NS)
        content = (content_el.text or "").strip() if content_el is not None else ""
        # Format the date for display
        display_date = updated
        try:
            dt = datetime.fromisoformat(updated.replace("Z", "+00:00"))
            display_date = dt.strftime("%B %d, %Y")
        except (ValueError, AttributeError):
            pass
        entries.append({
            "title": title,
            "link": link,
            "updated": updated,
            "display_date": display_date,
            "content": content,
        })

    # Update cache
    _cache["data"] = entries
    _cache["timestamp"] = now
    return entries


@app.route("/")
def index():
    """Serve the main page."""
    return render_template("index.html")


@app.route("/api/releases")
def api_releases():
    """API endpoint that returns release notes as JSON."""
    try:
        entries = fetch_release_notes()
        return jsonify({"status": "ok", "entries": entries})
    except requests.RequestException as exc:
        return jsonify({"status": "error", "message": str(exc)}), 502
    except ET.ParseError as exc:
        return jsonify({"status": "error", "message": f"XML parse error: {exc}"}), 502


if __name__ == "__main__":
    app.run(debug=True, port=5000)
