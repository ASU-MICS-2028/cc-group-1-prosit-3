# Map data for the 3D city

`accra-city.json` here is built by `scripts/geo/build_city_geo.py` from OSRM routes and
OpenStreetMap buildings, streets and coast (map data (c) OpenStreetMap contributors, ODbL;
routes by OSRM). The 3D view loads it on its own chunk. Without it, the view still works with
straight links between the real places and stand-in buildings, and says so on screen.
