import React, { useEffect, useMemo, useState } from "react";
import { DirectionsRenderer, GoogleMap, InfoWindow, Marker, useJsApiLoader } from "@react-google-maps/api";
import "../styles/MapView.css";

const containerStyle = {
  width: "100%",
  height: "100%",
};

const fallbackCenter = {
  lat: 20.5937,
  lng: 78.9629,
};

function hasCoordinates(shop) {
  return Number.isFinite(Number(shop.latitude)) && Number.isFinite(Number(shop.longitude));
}

const travelModes = [
  { label: "Drive", value: "DRIVING" },
  { label: "Walk", value: "WALKING" },
  { label: "Transit", value: "TRANSIT" },
];

function MapView({ shops, userLocation, selectedShop, onSelectShop }) {
  const apiKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: apiKey || "",
  });
  const [travelMode, setTravelMode] = useState("DRIVING");
  const [directions, setDirections] = useState(null);
  const [routeSummary, setRouteSummary] = useState("");
  const [routeStatus, setRouteStatus] = useState("");
  const [routeStatusCode, setRouteStatusCode] = useState("");
  const [isRouting, setIsRouting] = useState(false);

  const destination = useMemo(() => {
    if (!selectedShop || !hasCoordinates(selectedShop)) {
      return null;
    }

    return {
      lat: Number(selectedShop.latitude),
      lng: Number(selectedShop.longitude),
    };
  }, [selectedShop]);

  const routeHint = useMemo(() => {
    if (!selectedShop || !hasCoordinates(selectedShop)) {
      return "Pick a shop to preview route";
    }

    if (!userLocation) {
      return "Enable location to get a suggested route";
    }

    return routeSummary || routeStatus || "Route ready";
  }, [routeStatus, routeSummary, selectedShop, userLocation]);

  const mapsNavigationUrl = useMemo(() => {
    if (!userLocation || !destination) {
      return "";
    }

    const mode = travelMode.toLowerCase();
    return `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${destination.lat},${destination.lng}&travelmode=${mode}`;
  }, [destination, travelMode, userLocation]);

  const center = useMemo(() => {
    if (destination) {
      return destination;
    }

    if (userLocation) {
      return userLocation;
    }

    const firstShop = shops.find(hasCoordinates);
    if (firstShop) {
      return {
        lat: Number(firstShop.latitude),
        lng: Number(firstShop.longitude),
      };
    }

    return fallbackCenter;
  }, [destination, shops, userLocation]);

  useEffect(() => {
    if (!isLoaded) {
      return undefined;
    }

    if (!userLocation || !destination) {
      setDirections(null);
      setRouteSummary("");
      setRouteStatus("");
      setRouteStatusCode("");
      setIsRouting(false);
      return undefined;
    }

    const directionsService = new window.google.maps.DirectionsService();
    let isCancelled = false;

    setIsRouting(true);
    setRouteStatus("");
    setRouteStatusCode("");
    directionsService.route(
      {
        origin: userLocation,
        destination,
        travelMode: window.google.maps.TravelMode[travelMode],
      },
      (result, status) => {
        if (isCancelled) {
          return;
        }

        setIsRouting(false);
        if (status !== "OK" || !result) {
          setDirections(null);
          setRouteSummary("");
          setRouteStatusCode(status || "UNKNOWN_ERROR");
          setRouteStatus(
            status === "REQUEST_DENIED"
              ? "Route API denied. Enable Google Directions API for this key."
              : "Route not available in-app. Use Open in Google Maps."
          );
          return;
        }

        const firstLeg = result.routes?.[0]?.legs?.[0];
        const distanceLabel = firstLeg?.distance?.text;
        const durationLabel = firstLeg?.duration?.text;
        setDirections(result);
        setRouteSummary(
          distanceLabel && durationLabel
            ? `${distanceLabel} • ${durationLabel}`
            : "Suggested route loaded"
        );
        setRouteStatusCode("");
      }
    );

    return () => {
      isCancelled = true;
    };
  }, [destination, isLoaded, travelMode, userLocation]);

  if (!apiKey) {
    return (
      <div className="map-placeholder">
        <h3>Google Maps key needed</h3>
        <p>Set `REACT_APP_GOOGLE_MAPS_API_KEY` in your frontend environment to enable the live map.</p>
      </div>
    );
  }

  if (!isLoaded) {
    return <div className="map-placeholder">Loading map...</div>;
  }

  return (
    <div className="map-shell">
      {selectedShop && hasCoordinates(selectedShop) ? (
        <div className="map-route-toolbar">
          <div className="map-route-toolbar__modes">
            {travelModes.map((mode) => (
              <button
                key={mode.value}
                type="button"
                className={travelMode === mode.value ? "map-route-chip map-route-chip--active" : "map-route-chip"}
                onClick={() => setTravelMode(mode.value)}
              >
                {mode.label}
              </button>
            ))}
          </div>
          <div className="map-route-toolbar__status-row">
            <div className="map-route-toolbar__status">
              {isRouting ? "Calculating route..." : routeHint}
              {routeStatusCode ? ` (${routeStatusCode})` : ""}
            </div>
            {mapsNavigationUrl ? (
              <a
                className="map-route-link"
                href={mapsNavigationUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open in Google Maps
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
      <GoogleMap mapContainerStyle={containerStyle} center={center} zoom={12} options={{ streetViewControl: false, mapTypeControl: false }}>
        {userLocation ? (
          <Marker
            position={userLocation}
            title="Your location"
            icon="http://maps.google.com/mapfiles/ms/icons/blue-dot.png"
          />
        ) : null}

        {shops.filter(hasCoordinates).map((shop) => (
          <Marker
            key={shop.id}
            position={{
              lat: Number(shop.latitude),
              lng: Number(shop.longitude),
            }}
            title={shop.name}
            icon="http://maps.google.com/mapfiles/ms/icons/red-dot.png"
            onClick={() => onSelectShop(shop)}
          />
        ))}

        {selectedShop && hasCoordinates(selectedShop) ? (
          <InfoWindow
            position={{
              lat: Number(selectedShop.latitude),
              lng: Number(selectedShop.longitude),
            }}
            onCloseClick={() => onSelectShop(null)}
          >
            <div className="map-info">
              <strong>{selectedShop.name}</strong>
              <span>{selectedShop.category}</span>
              <span>{selectedShop.address}</span>
            </div>
          </InfoWindow>
        ) : null}

        {directions ? (
          <DirectionsRenderer
            directions={directions}
            options={{
              suppressMarkers: true,
              preserveViewport: true,
              polylineOptions: {
                strokeColor: "#d66b2d",
                strokeOpacity: 0.82,
                strokeWeight: 5,
              },
            }}
          />
        ) : null}
      </GoogleMap>
    </div>
  );
}

export default MapView;
