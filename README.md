# BigQuery Release Pulse

A web application that fetches Google Cloud BigQuery release notes and parses them into a modern, granular timeline. Features search and filtering capabilities, a dual-theme dark/light UI, and a custom composer to edit and share specific updates directly to X (formerly Twitter).

## Features

- **Granular Feed Parsing**: Splits standard grouped daily feeds into individual, taggable release cards (Features, Announcements, Changes, Breaking, Issues).
- **Interactive Search & Filtering**: Client-side filtering by category and quick text search, with chronological sorting.
- **X/Twitter Web Intent**: Composer modal that automatically budgets character limits (calculating URLs as 23 characters) and lets you customize the text draft before tweeting.
- **Server Caching**: 10-minute in-memory cache to prevent feed throttling, with support for forced refresh using the UI refresh spinner.
- **Modern Responsive Design**: Ambient glows, glassmorphism cards, and a chronological timeline layout that looks great on mobile, tablet, and desktop viewports.

## File Structure

```
├── app.py                  # Flask application & XML parser
├── templates/
│   └── index.html          # HTML view template
├── static/
│   ├── style.css           # Custom styles (Dark & Light themes)
│   └── script.js           # Client-side search, filtering, and theme controller
├── .gitignore              # Ignored files (virtual envs, local configurations)
└── README.md               # This README file
```

## Setup & Run Instructions

### Prerequisites
- Python 3.10 or higher
- Git (optional)

### 1. Initialize and Activate Virtual Environment

```bash
# Clone or navigate to the project directory
cd Yasutake-event-talk-app

# Create virtual environment
python -m venv venv

# Activate it (Windows Powershell)
.\venv\Scripts\Activate.ps1

# Activate it (macOS/Linux)
source venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install Flask requests beautifulsoup4
```

### 3. Start the Server

```bash
python app.py
```

By default, the server runs in debug mode on:
[http://127.0.0.1:5000](http://127.0.0.1:5000)

## API Reference

### `GET /api/releases`
Fetches the release notes feed, parses the contents, and returns a JSON payload.

- **Query Parameters**:
  - `refresh=true` *(optional)*: Forces a reload from the Google Cloud RSS feed, bypassing the 10-minute local memory cache.
- **Response Format**:
  ```json
  {
    "cached_at": 1782049100.23,
    "source": "network", // or "cache", "cache_fallback"
    "data": [
      {
        "id": "tag:google.com,2016:bigquery-release-notes#June_17_2026_0",
        "date": "June 17, 2026",
        "updated_timestamp": "2026-06-17T00:00:00-07:00",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_17_2026",
        "type": "Feature",
        "content_html": "<p>You can enable autonomous embedding generation...</p>",
        "text_content": "You can enable autonomous embedding generation..."
      }
    ]
  }
  ```

## License

This project is open-source and available under the [MIT License](LICENSE).
