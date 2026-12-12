# ISPRA — Semantic Maps (`dati-semantic-maps`)

Containerized web interface for browsing and exploring Linked Open Data (RDF/SPARQL) geographic datasets via **YASGUI** (`@triply/yasgui` with Geo WKT rendering) and **Bootstrap**.

## Architecture

The application decouples the web UI codebase (this repository) from individual map configurations and SPARQL queries (mounted dynamically at runtime):

* **Base image:** `nginxinc/nginx-unprivileged:alpine` (unprivileged `nginx` user, `UID 101`, internal port `8080`).
* **Read-only filesystem:** runs with `--read-only` and `--tmpfs` mounts on `/var/cache/nginx`, `/var/run`, and `/tmp`.
* **Configuration mounts:** by mounting the local maps directory to `/usr/share/nginx/configs` (read-only), Nginx (`nginx/default.conf`) automatically maps browser requests to local files:
  * The home page (`/maps/`) reads `/maps/catalog.json`, served from `/usr/share/nginx/configs/catalog.json`.
  * Each map page (`/maps/<slug>/`) fetches `/maps/<slug>/config/config.json` and `/maps/<slug>/config/query.txt`, served from the corresponding files in `/usr/share/nginx/configs/<slug>/`.

## Configuration Structure and Examples

The directory mounted at `/usr/share/nginx/configs` must contain `catalog.json` and one subdirectory per map `<slug>`:

    configs/
    ├── catalog.json
    └── <slug>/
        ├── config.json
        └── query.txt

### 1. Catalog Index (`configs/catalog.json`)

Each entry in the `maps` array automatically generates a clickable card on the home page:

    {
      "title": "ISPRA - SEMANTIC MAPS",
      "maps": [
        { "slug": "example-map", "title": "EXAMPLE MAP" }
      ]
    }

### 2. Map Configuration (`configs/<slug>/config.json`)

Defines the map title, SPARQL endpoint, and exact string-replacement rules for year and territory filters:

    {
      "title": "EXAMPLE MAP",
      "endpoint": "/sparql",
      "defaultYearToken": "?time ispra-top:year \"2021\"^^xsd:gYear .",
      "yearTemplate": "?time ispra-top:year \"{{YEAR}}\"^^xsd:gYear .",
      "defaultRegionToken": "##FILTER(str(?codereg) = \"11\")",
      "regionTemplate": "FILTER(str(?codereg) = \"{{REGION}}\")",
      "regionValueMode": "code",
      "includeAutonomousProvinces": true,
      "years": ["2020", "2021"]
    }

* **`regionValueMode`:** determines the value injected into `{{REGION}}` — `"code"` uses ISTAT regional codes (e.g., `"01"`, `"11"`) or autonomous province codes (`"21"`, `"22"`), while `"name"` uses the territory label.
* **`includeAutonomousProvinces`:** when `true`, adds the separate Autonomous Provinces of Trento and Bolzano right after Trentino-Alto Adige in the territory dropdown (useful for environmental datasets reported at provincial level).

### 3. SPARQL Query (`configs/<slug>/query.txt`)

The query must return at least the WKT geometry (`?wkt`), the HTML popup (`?wktLabel`), and the marker/polygon color (`?wktColor`):

    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
    PREFIX ispra-top: <https://w3id.org/italia/env/onto/top/>

    SELECT DISTINCT
      (str(?geoyear) AS ?anno)
      ((STRDT(?wktLabel, rdf:HTML)) AS ?wktLabel)
      ?wktColor
      (CONCAT("POINT(", xsd:string(?long), " ", xsd:string(?lat), ")") AS ?wkt)
    WHERE {
      ##FILTER(str(?codereg) = "11")
      ?time ispra-top:year "2021"^^xsd:gYear .
      # ... RDF graph patterns ...
    }

#### Parameter Binding Logic (`src/core.js`)

`query.txt` does not contain raw `{{YEAR}}` or `{{REGION}}` placeholders so that it remains a **syntactically valid SPARQL query** that can be executed directly in any external SPARQL client. Filter binding happens client-side via exact string replacement:

* **Year filter (`defaultYearToken` -> `yearTemplate`):** `core.js` locates the exact string defined in `defaultYearToken` inside `query.txt` and replaces it with `yearTemplate`, substituting `{{YEAR}}` with the user-selected year.
* **Territory filter (`defaultRegionToken` -> `regionTemplate`):** in the base query, the regional filter is written as a SPARQL comment (e.g., `##FILTER(...)`) so that all national data is loaded by default. When a region or autonomous province is selected, `core.js` replaces the entire `defaultRegionToken` comment with `regionTemplate` (populating `{{REGION}}` with the ISTAT code or name according to `regionValueMode`), uncommenting and activating the `FILTER` clause.

## SPARQL Endpoint Resolution

The `"endpoint"` key is configured inside `configs/<slug>/config.json`:

* **Relative endpoint (`"endpoint": "/sparql"`):** recommended when the application is served under the same domain as the SPARQL endpoint (directly or via reverse proxy), avoiding any CORS issues.
* **Absolute endpoint (`"endpoint": "https://.../sparql"`):** required in every `configs/<slug>/config.json` when deploying on a separate domain without a local `/sparql` path; requires CORS headers (`Access-Control-Allow-Origin`) enabled on the target SPARQL endpoint.

## CI/CD and Container Registry (`ghcr.io`)

The GitHub Actions workflow (`.github/workflows/`) automatically builds and publishes the container image to GitHub Container Registry (`ghcr.io/eliogiu/dati-semantic-maps:latest`):

* **On every `push` to `main`:** immediate rebuild and `:latest` tag update.
* **Every Monday at `02:00 UTC`:** scheduled rebuild to pull upstream Alpine and Nginx security patches.
* **Dependabot:** automated PRs and auto-merge for minor/patch updates of frontend dependencies (`bootstrap`, `@triply/yasgui`) and GitHub Actions.

## Running the Container

Ensure the host directory mounted at `/usr/share/nginx/configs` is readable by the container's internal `nginx` user (`UID 101`):

    chmod -R a+rX /path/to/configs

    docker run -d \
      --name maps \
      --restart unless-stopped \
      --read-only \
      --tmpfs /var/cache/nginx \
      --tmpfs /var/run \
      --tmpfs /tmp \
      -p 8084:8080 \
      -v /path/to/configs:/usr/share/nginx/configs:ro \
      ghcr.io/eliogiu/dati-semantic-maps:latest
