import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import backarr from "../assets/back-arrow.png";
import P from "../assets/P.png";
import clock from "../assets/clock.png";
import addressicon from "../assets/address.png";
import priceicon from "../assets/price.png";
import Car from "../assets/car.png";
import bike from "../assets/bike.png";
import { backendUrl } from "../assets/scripts/utils";

// Custom component to fit bounds around the shortest route path
const FitRouteBounds = ({ route, userPos, destPos }) => {
  const map = useMap();
  useEffect(() => {
    if (route && route.length > 1) {
      try {
        const bounds = L.latLngBounds(route);
        map.fitBounds(bounds, { padding: [90, 90], maxZoom: 17, animate: true });
      } catch (e) {
        console.warn("Could not fit route bounds:", e);
      }
    } else if (userPos && destPos) {
      try {
        const bounds = L.latLngBounds([userPos, destPos]);
        map.fitBounds(bounds, { padding: [90, 90], maxZoom: 16, animate: true });
      } catch (e) {}
    }
  }, [route, userPos, destPos, map]);
  return null;
};

// Custom component to smoothly fly to a specific coordinate
const FlyToLocation = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) {
      map.flyTo([lat, lng], 15, { animate: true, duration: 0.6 });
    }
  }, [lat, lng, map]);
  return null;
};

// Custom animated user location pin (blue radar pulse)
const customIconUser = new L.DivIcon({
  className: "custom-user-radar",
  html: `
    <div style="position:relative; width:40px; height:40px; display:flex; align-items:center; justify-content:center;">
      <div style="position:absolute; width:40px; height:40px; border-radius:50%; background:rgba(59,130,246,0.3); animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></div>
      <div style="position:absolute; width:22px; height:22px; border-radius:50%; background:#2563eb; border:3px solid white; box-shadow:0 0 12px rgba(37,99,235,0.6);"></div>
      <div style="position:absolute; width:6px; height:6px; border-radius:50%; background:white;"></div>
    </div>
  `,
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

// Custom interactive parking marker with available slot count
const createParkingIcon = (isSelected, count) => new L.DivIcon({
  className: "custom-parking-marker",
  html: `
    <div style="position:relative; display:flex; flex-direction:column; align-items:center;">
      <div style="
        background: ${isSelected ? 'linear-gradient(135deg, #8b5cf6, #3b82f6)' : 'linear-gradient(135deg, #10b981, #059669)'};
        color: white; font-weight: 800; font-size: 11px;
        padding: 5px 9px; border-radius: 12px;
        border: 2px solid white; box-shadow: 0 6px 18px rgba(0,0,0,0.35);
        display: flex; align-items: center; gap: 4px;
        transform: ${isSelected ? 'scale(1.2)' : 'scale(1)'};
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        cursor: pointer;
      ">
        <span>🅿️</span>
        <span>${count}</span>
      </div>
      <div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 7px solid ${isSelected ? '#3b82f6' : '#059669'}; margin-top: -1px;"></div>
    </div>
  `,
  iconSize: [46, 42],
  iconAnchor: [23, 42],
});

const ParkingBox = ({
  name,
  carprice,
  bikeprice,
  distance,
  carspots,
  bikespots,
  address,
  image,
  isSelected,
  durationText,
}) => {
  return (
    <div style={{
      display: "flex", flexDirection: "column", width: "290px",
      borderRadius: "24px", overflow: "hidden",
      background: isSelected ? "rgba(255, 255, 255, 0.98)" : "rgba(255, 255, 255, 0.90)",
      backdropFilter: "blur(12px)",
      border: isSelected ? "2.5px solid #6366f1" : "1px solid rgba(255, 255, 255, 0.3)",
      boxShadow: isSelected ? "0 14px 34px rgba(99, 102, 241, 0.35)" : "0 8px 24px rgba(0, 0, 0, 0.12)",
      transform: isSelected ? "scale(1.03)" : "scale(1)",
      transition: "all 0.25s ease",
      cursor: "pointer",
      color: "#1e293b",
    }}>
      <div style={{ position: "relative", width: "100%", height: "140px", overflow: "hidden" }}>
        <img
          src={image ? image : P}
          alt={name}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          onError={(e) => { e.target.src = P; }}
        />
        <div style={{
          position: "absolute", top: "10px", right: "10px",
          background: parseInt(carspots) <= 5 && parseInt(carspots) > 0
            ? "linear-gradient(135deg, #ef4444, #dc2626)"
            : parseInt(carspots) === 0
            ? "#64748b"
            : isSelected ? "rgba(99, 102, 241, 0.95)" : "rgba(16, 185, 129, 0.95)",
          color: "white", padding: "4px 10px", borderRadius: "12px",
          fontSize: "11px", fontWeight: "800", backdropFilter: "blur(6px)",
          boxShadow: parseInt(carspots) <= 5 ? "0 0 12px rgba(239, 68, 68, 0.7)" : "0 2px 8px rgba(0,0,0,0.25)"
        }}>
          {parseInt(carspots) === 0
            ? "⛔ FULL"
            : parseInt(carspots) <= 5
            ? `🚨 ONLY ${carspots} LEFT!`
            : isSelected
            ? "● ROUTE ACTIVE"
            : `${carspots} CAR SPOTS`}
        </div>

        <div style={{
          position: "absolute", bottom: "10px", left: "10px",
          background: "rgba(15, 23, 42, 0.8)", color: "white",
          padding: "3px 8px", borderRadius: "8px", fontSize: "11px", fontWeight: "700"
        }}>
          📏 {distance} • ⏱️ {durationText || "~1 min"}
        </div>
      </div>

      <div style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "800", margin: 0, color: "#0f172a", lineHeight: "1.3" }}>
              {name}
            </h4>
            <p style={{ fontSize: "11px", color: "#64748b", margin: "4px 0 0", lineClamp: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "200px" }}>
              {address}
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: "14px", fontWeight: "900", color: "#6366f1" }}>₹{carprice}</span>
            <span style={{ fontSize: "10px", color: "#94a3b8", display: "block" }}>/hour</span>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", paddingTop: "8px", borderTop: "1px solid #f1f5f9" }}>
          <div style={{ display: "flex", gap: "10px", fontSize: "11px", color: "#475569", fontWeight: "600" }}>
            <span>🚗 {carspots} Car</span>
            <span>🏍️ {bikespots} Bike</span>
          </div>
          <span style={{
            fontSize: "11px", fontWeight: "800",
            color: isSelected ? "#6366f1" : "#0284c7"
          }}>
            {isSelected ? "Shortest Route ▶" : "View Route →"}
          </span>
        </div>
      </div>
    </div>
  );
};

const ParkingOnmap = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Dynamic starting location (passed from location selector or fallback to RCOEM Nagpur)
  const stateLat = location.state?.lat;
  const stateLng = location.state?.lng;
  const locationName = location.state?.locationName || "Your Starting Location";

  const userLat = (stateLat !== undefined && stateLat !== null && !isNaN(parseFloat(stateLat)))
    ? parseFloat(stateLat)
    : 21.1764;
  const userLng = (stateLng !== undefined && stateLng !== null && !isNaN(parseFloat(stateLng)))
    ? parseFloat(stateLng)
    : 79.0607;

  const [mapCenter, setMapCenter] = useState([userLat, userLng]);

  const [storeList, setStoreList] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [loading, setLoading] = useState(false);

  // Shortest Route states
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [routeInfo, setRouteInfo] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);

  // Calculate shortest road route between user and selected parking
  const calculateShortestRoute = useCallback(async (p) => {
    if (!p || !p.lat || !p.long) return;
    setRouteLoading(true);

    const startLat = userLat;
    const startLng = userLng;
    const destLat = parseFloat(p.lat);
    const destLng = parseFloat(p.long);

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const res = await axios.get(osrmUrl, { timeout: 5000 });

      if (res.data?.routes?.[0]) {
        const route = res.data.routes[0];
        const rawCoords = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
        const distMeters = Math.round(route.distance);
        const durSeconds = Math.round(route.duration);

        const distText = distMeters < 1000 ? `${distMeters} m` : `${(distMeters / 1000).toFixed(1)} km`;
        const durText = durSeconds < 60 ? "< 1 min" : `${Math.ceil(durSeconds / 60)} mins`;

        setRouteCoordinates(rawCoords);
        setRouteInfo({
          distanceText: distText,
          durationText: durText,
          distanceMeters: distMeters,
          durationSeconds: durSeconds,
          isRealRoad: true,
        });
        setRouteLoading(false);
        return;
      }
    } catch (err) {
      console.warn("OSRM routing network issue, falling back to direct route path:", err);
    }

    // Smooth interpolated fallback route
    const fallbackCoords = [
      [startLat, startLng],
      [startLat + (destLat - startLat) * 0.4 + 0.0002, startLng + (destLng - startLng) * 0.3],
      [startLat + (destLat - startLat) * 0.75, startLng + (destLng - startLng) * 0.8 + 0.0002],
      [destLat, destLng],
    ];
    const rawDist = parseFloat(p.distance || 150);
    const distText = rawDist < 1000 ? `${Math.round(rawDist)} m` : `${(rawDist / 1000).toFixed(1)} km`;
    const durText = rawDist < 500 ? "< 1 min" : `${Math.ceil(rawDist / 400)} mins`;

    setRouteCoordinates(fallbackCoords);
    setRouteInfo({
      distanceText: distText,
      durationText: durText,
      distanceMeters: Math.round(rawDist),
      durationSeconds: Math.round(rawDist / 8),
      isRealRoad: false,
    });
    setRouteLoading(false);
  }, [userLat, userLng]);

  // Fetch parking lots near RCOEM
  useEffect(() => {
    setLoading(true);
    axios
      .get(`${backendUrl()}/getParkings?lat=${userLat}&long=${userLng}&city=Nagpur&state=Maharashtra`)
      .then((response) => {
        let parkings = response.data.parkings || [];
        // Ensure strictly sorted by actual distance from current user coordinates
        parkings.sort((a, b) => (parseFloat(a.distance) || 0) - (parseFloat(b.distance) || 0));
        setStoreList(parkings);
        if (parkings.length > 0) {
          // Auto-select nearest parking facility to user coordinates
          const nearest = parkings[0];
          setSelectedStore(nearest);
          calculateShortestRoute(nearest);
        }
      })
      .catch((error) => console.error("Error fetching parking data:", error))
      .finally(() => setLoading(false));
  }, [calculateShortestRoute, userLat, userLng]);

  // Handle clicking a parking card or map marker
  const handleSelectParking = (parking) => {
    setSelectedStore(parking);
    calculateShortestRoute(parking);
    setMapCenter([parking.lat, parking.long]);
  };

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden", background: "#090812", fontFamily: "'Inter', sans-serif" }}>
      {/* ── TOP RIGHT: Back Button ── */}
      <div style={{
        position: "absolute", top: "18px", right: "18px", zIndex: 1200,
        background: "rgba(255, 255, 255, 0.95)", borderRadius: "50%",
        width: "44px", height: "44px", display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 6px 20px rgba(0,0,0,0.3)", cursor: "pointer", border: "1px solid rgba(0,0,0,0.06)"
      }}>
        <button
          onClick={() => navigate("/parkings-cards", { state: { lat: userLat, lng: userLng } })}
          style={{ background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <img src={backarr} alt="Back" style={{ width: "22px", height: "22px" }} />
        </button>
      </div>

      {/* ── TOP FLOATING: Shortest Route Navigation HUD Banner ── */}
      {selectedStore && (
        <div style={{
          position: "absolute", top: "14px", left: "14px", right: "74px",
          background: "rgba(15, 14, 26, 0.88)", backdropFilter: "blur(20px)",
          borderRadius: "22px", border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow: "0 16px 45px rgba(0, 0, 0, 0.5)",
          padding: "14px 18px", zIndex: 1100, color: "white",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span style={{
                  background: "linear-gradient(135deg, #10b981, #059669)",
                  color: "white", fontSize: "10px", fontWeight: "800",
                  padding: "3px 9px", borderRadius: "10px", textTransform: "uppercase", letterSpacing: "0.6px",
                  display: "inline-flex", alignItems: "center", gap: "4px"
                }}>
                  <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#4ade80", display: "inline-block" }}></span>
                  Shortest Route Active
                </span>

                {/* Proactive Remaining Slot Alert Tag */}
                {parseInt(selectedStore.car_spots) <= 5 && parseInt(selectedStore.car_spots) > 0 && (
                  <span style={{
                    background: "linear-gradient(135deg, #ef4444, #dc2626)",
                    color: "white", fontSize: "10px", fontWeight: "800",
                    padding: "3px 9px", borderRadius: "10px", textTransform: "uppercase", letterSpacing: "0.6px",
                    boxShadow: "0 0 10px rgba(239,68,68,0.7)"
                  }}>
                    🚨 ONLY {selectedStore.car_spots} SPOTS REMAINING!
                  </span>
                )}

                {parseInt(selectedStore.car_spots) === 0 && (
                  <span style={{
                    background: "#475569",
                    color: "white", fontSize: "10px", fontWeight: "800",
                    padding: "3px 9px", borderRadius: "10px", textTransform: "uppercase", letterSpacing: "0.6px"
                  }}>
                    ⛔ FACILITY FULL • WAITLIST ACTIVE
                  </span>
                )}

                {routeLoading && <span style={{ fontSize: "11px", color: "#a5b4fc" }}>Calculating road path...</span>}
              </div>
              <h3 style={{ fontSize: "15px", fontWeight: "800", margin: 0, color: "#f8fafc", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {selectedStore.name}
              </h3>
              <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.6)", margin: "3px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                📍 From: {locationName} → To: {selectedStore.address}
              </p>
            </div>

            {/* Shortest Distance & Drive Time */}
            <div style={{ textAlign: "right", flexShrink: 0, paddingLeft: "12px", borderLeft: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ fontSize: "20px", fontWeight: "900", color: "#38bdf8", letterSpacing: "-0.5px" }}>
                {routeInfo?.distanceText || (parseFloat(selectedStore.distance) < 1000 ? `${Math.round(selectedStore.distance)} m` : `${(parseFloat(selectedStore.distance) / 1000).toFixed(1)} km`)}
              </div>
              <div style={{ fontSize: "11px", color: "#4ade80", fontWeight: "700", marginTop: "1px" }}>
                ⏱️ {routeInfo?.durationText || (selectedStore.time && !selectedStore.time.startsWith("0.00") && !selectedStore.time.startsWith("0 min") ? selectedStore.time : "< 1 min")}
              </div>
            </div>
          </div>

          {/* Quick Action Footer */}
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            marginTop: "12px", paddingTop: "10px", borderTop: "1px solid rgba(255,255,255,0.08)", flexWrap: "wrap", gap: "8px"
          }}>
            <div style={{ display: "flex", gap: "12px", fontSize: "12px", color: "rgba(255,255,255,0.8)" }}>
              <span>🚗 <strong style={{ color: "#4ade80" }}>{selectedStore.car_spots}</strong> spots</span>
              <span>💰 <strong>₹{selectedStore.four_wheeler_price}/hr</strong></span>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${selectedStore.lat},${selectedStore.long}`, "_blank")}
                style={{
                  background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)",
                  color: "white", padding: "6px 12px", borderRadius: "10px",
                  fontSize: "12px", fontWeight: "700", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px"
                }}
              >
                <span>🧭 Turn-by-Turn GPS</span>
              </button>

              <button
                onClick={() => navigate("/book", {
                  state: {
                    id: selectedStore.id,
                    carPrice: selectedStore.four_wheeler_price,
                    bikePrice: selectedStore.two_wheeler_price,
                    parkingName: selectedStore.name,
                  }
                })}
                style={{
                  background: "linear-gradient(135deg, #6366f1, #8b5cf6)", border: "none",
                  color: "white", padding: "6px 16px", borderRadius: "10px",
                  fontSize: "12px", fontWeight: "800", cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(99,102,241,0.4)"
                }}
              >
                Book This Slot ▶
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MAP CONTAINER (Takes Top 62% of Screen) ── */}
      <div style={{ height: "62%", width: "100%", position: "relative" }}>
        <MapContainer
          center={[userLat, userLng]}
          zoom={15}
          style={{ height: "100%", width: "100%" }}
        >
          {/* High reliability, crisp OpenStreetMap tiles */}
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />

          {/* User Location Marker */}
          <Marker position={[userLat, userLng]} icon={customIconUser}>
            <Popup>
              <div style={{ fontWeight: "700", color: "#1e293b" }}>
                📍 {locationName}<br />
                <span style={{ fontSize: "11px", color: "#64748b" }}>
                  Coordinates: {userLat.toFixed(4)}, {userLng.toFixed(4)}
                </span>
              </div>
            </Popup>
          </Marker>

          {/* Parking Spots Markers */}
          {storeList.map((shop, index) => {
            const isSelected = selectedStore?.id === shop.id;
            return (
              <Marker
                key={index}
                position={[shop.lat, shop.long]}
                icon={createParkingIcon(isSelected, shop.car_spots)}
                eventHandlers={{
                  click: () => handleSelectParking(shop),
                }}
              >
                <Popup>
                  <div style={{ padding: "4px", minWidth: "160px" }}>
                    <div style={{ fontWeight: "800", fontSize: "13px", color: "#0f172a" }}>{shop.name}</div>
                    <div style={{ fontSize: "11px", color: "#64748b", margin: "2px 0 6px" }}>{shop.address}</div>
                    <div style={{ fontSize: "11px", color: "#0284c7", fontWeight: "700" }}>
                      📏 Shortest Route: {((parseFloat(shop.distance))/1000).toFixed(1)} km ({shop.time})
                    </div>
                    <div style={{ fontSize: "11px", color: "#10b981", fontWeight: "700", marginTop: "2px" }}>
                      🚗 {shop.car_spots} slots available
                    </div>
                    <button
                      onClick={() => handleSelectParking(shop)}
                      style={{
                        marginTop: "8px", width: "100%", background: "#6366f1", color: "white",
                        border: "none", borderRadius: "8px", padding: "6px", fontSize: "11px", fontWeight: "800", cursor: "pointer"
                      }}
                    >
                      Show Shortest Route 🗺️
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* ── DRAW SHORTEST ROUTE PATH (Double-Layer Polyline) ── */}
          {routeCoordinates && routeCoordinates.length > 1 && (
            <>
              {/* Outer soft aura/glow */}
              <Polyline
                positions={routeCoordinates}
                pathOptions={{ color: "#8b5cf6", weight: 9, opacity: 0.45, lineCap: "round" }}
              />
              {/* Inner crisp neon road path */}
              <Polyline
                positions={routeCoordinates}
                pathOptions={{ color: "#38bdf8", weight: 4.5, opacity: 0.98, lineCap: "round", lineJoin: "round" }}
              />
            </>
          )}

          {/* Smooth Map Fitting around the Route */}
          <FitRouteBounds
            route={routeCoordinates}
            userPos={[userLat, userLng]}
            destPos={selectedStore ? [selectedStore.lat, selectedStore.long] : null}
          />
        </MapContainer>
      </div>

      {/* ── BOTTOM PARKING CARD SLIDER (Takes Bottom 38% of Screen) ── */}
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0, height: "38%",
        background: "linear-gradient(180deg, rgba(15,14,26,0.92) 0%, rgba(9,8,18,0.98) 100%)",
        borderTop: "1px solid rgba(255,255,255,0.1)",
        backdropFilter: "blur(20px)", zIndex: 1000,
        display: "flex", flexDirection: "column",
      }}>
        {/* Slider Header */}
        <div style={{
          padding: "10px 20px 6px", display: "flex", justifyContent: "space-between", alignItems: "center",
          borderBottom: "1px solid rgba(255,255,255,0.06)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "13px", fontWeight: "800", color: "#f8fafc" }}>
              Nearby Smart Facilities ({storeList.length})
            </span>
            <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)" }}>
              • Click any card to show shortest road path
            </span>
          </div>

          <button
            onClick={() => navigate("/parkings-cards")}
            style={{
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)",
              color: "#cbd5e1", padding: "4px 10px", borderRadius: "8px", fontSize: "11px", fontWeight: "700", cursor: "pointer"
            }}
          >
            List View 📋
          </button>
        </div>

        {/* Horizontal Scrollable Slider */}
        <div style={{
          flex: 1, display: "flex", alignItems: "center", gap: "16px",
          overflowX: "auto", padding: "10px 20px 16px", scrollBehavior: "smooth"
        }}>
          {storeList.map((store, index) => {
            const isSelected = selectedStore?.id === store.id;
            const distNum = parseFloat(store.distance || 0);
            const distStr = distNum < 1000 ? `${Math.round(distNum)} m` : `${(distNum / 1000).toFixed(1)} km`;
            const durationDisplay = store.time && !store.time.startsWith("0.00") && !store.time.startsWith("0 min")
              ? store.time
              : (distNum < 500 ? "< 1 min" : `${Math.ceil(distNum / 400)} mins`);

            return (
              <div
                key={index}
                onClick={() => handleSelectParking(store)}
                style={{ flexShrink: 0 }}
              >
                <ParkingBox
                  name={store.name}
                  carprice={store.four_wheeler_price}
                  bikeprice={store.two_wheeler_price}
                  distance={distStr}
                  durationText={durationDisplay}
                  carspots={store.car_spots}
                  bikespots={store.bike_spots}
                  address={store.address}
                  image={store.image ? `${backendUrl()}${store.image}` : null}
                  isSelected={isSelected}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ParkingOnmap;
