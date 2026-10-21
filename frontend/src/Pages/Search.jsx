import React, { useState, useEffect } from "react";
import ParkingBox from "../Components/ParkingBox";
import axios from "axios";
import { backendUrl } from '../assets/scripts/utils';

const Search = ({ lat, lng, cityUser, stateUser }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBy, setFilterBy] = useState("");
  const [parkingdata, setParkingData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const targetLat = lat || 21.1764;
    const targetLng = lng || 79.0607;
    const targetCity = cityUser || 'Nagpur';
    const targetState = stateUser || 'Maharashtra';

    axios
      .get(`${backendUrl()}/getParkings?lat=${targetLat}&long=${targetLng}&city=${targetCity}&state=${targetState}`)
      .then((response) => {
        setParkingData(response.data.parkings || []);
        setLoading(false);
      })
      .catch((error) => {
        console.error("Error fetching parking data:", error);
        setLoading(false);
      });
  }, [lat, lng, cityUser, stateUser]);

  const [filteredParkingData, setFilteredParkingData] = useState(parkingdata);

  useEffect(() => {
    let filteredData = [...parkingdata];
    if (searchTerm) {
      filteredData = filteredData.filter((parking) =>
        parking.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        parking.address.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    filteredData = filteredData.sort((a, b) => {
      if (!filterBy) return 0;
      switch (filterBy) {
        case "distance": return parseFloat(a.distance) - parseFloat(b.distance);
        case "price": return parseFloat(a.four_wheeler_price) - parseFloat(b.four_wheeler_price);
        case "carspots": return parseInt(b.car_spots) - parseInt(a.car_spots);
        case "bikespots": return parseInt(b.bike_spots) - parseInt(a.bike_spots);
        default: return 0;
      }
    });
    setFilteredParkingData(filteredData);
  }, [searchTerm, filterBy, parkingdata]);

  return (
    <div>
      {/* ── Search & Filter Bar ── */}
      <div style={{
        position: "sticky", top: 0, zIndex: 100,
        background: "rgba(248,247,255,0.92)", backdropFilter: "blur(12px)",
        padding: "16px 0 12px",
        borderBottom: "1px solid rgba(97,89,183,0.08)",
      }}>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {/* Search Input */}
          <div style={{
            flex: 1, display: "flex", alignItems: "center", gap: "10px",
            background: "white", borderRadius: "16px", padding: "11px 16px",
            boxShadow: "0 2px 12px rgba(97,89,183,0.10)",
            border: "1.5px solid rgba(203,140,197,0.2)",
          }}>
            <span style={{ fontSize: "16px", opacity: 0.5 }}>🔍</span>
            <input
              type="text"
              placeholder="Search parking name or area..."
              style={{
                border: "none", outline: "none", fontSize: "14px",
                color: "#374151", background: "transparent", width: "100%",
                fontFamily: "'Karla', sans-serif", fontWeight: "500"
              }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", fontSize: "16px" }}
              >✕</button>
            )}
          </div>

          {/* Sort Dropdown */}
          <select
            value={filterBy}
            onChange={(e) => setFilterBy(e.target.value)}
            style={{
              background: "white", border: "1.5px solid rgba(203,140,197,0.2)",
              borderRadius: "16px", padding: "11px 14px",
              fontSize: "13px", color: "#374151", cursor: "pointer",
              fontFamily: "'Karla', sans-serif", fontWeight: "600",
              boxShadow: "0 2px 12px rgba(97,89,183,0.10)",
              outline: "none", flexShrink: 0
            }}
          >
            <option value="">Sort</option>
            <option value="distance">📍 Distance</option>
            <option value="price">💰 Price</option>
            <option value="carspots">🚗 Car Spots</option>
            <option value="bikespots">🛵 Bike Spots</option>
          </select>
        </div>
      </div>

      {/* ── Results Count ── */}
      {!loading && parkingdata.length > 0 && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "14px 0 8px"
        }}>
          <h2 style={{
            margin: 0, fontSize: "17px", fontWeight: "800",
            color: "#1e1b4b", letterSpacing: "-0.3px"
          }}>
            🅿️ Nearby Parkings
          </h2>
          <span style={{
            background: "linear-gradient(135deg, rgba(203,140,197,0.2), rgba(97,89,183,0.2))",
            color: "#6148b0", fontSize: "12px", fontWeight: "700",
            padding: "4px 12px", borderRadius: "20px"
          }}>
            {filteredParkingData.length} found
          </span>
        </div>
      )}

      {/* ── Loading State ── */}
      {loading && (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{
            width: "48px", height: "48px", borderRadius: "50%",
            border: "4px solid rgba(97,89,183,0.15)",
            borderTopColor: "rgba(97,89,183,1)",
            margin: "0 auto 16px",
            animation: "spin 0.9s linear infinite"
          }} />
          <p style={{ color: "#6b7280", fontWeight: "600", fontSize: "14px" }}>Finding parkings near you...</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {/* ── Empty State ── */}
      {!loading && filteredParkingData.length === 0 && (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ fontSize: "64px", marginBottom: "16px" }}>🅿️</div>
          <h3 style={{ color: "#1e1b4b", fontWeight: "800", marginBottom: "8px", fontSize: "18px" }}>
            No Parkings Found
          </h3>
          <p style={{ color: "#9ca3af", fontSize: "14px", lineHeight: "1.5", maxWidth: "260px", margin: "0 auto 24px" }}>
            {searchTerm
              ? `No results for "${searchTerm}". Try a different name.`
              : "No parking spots available near your location right now."}
          </p>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              style={{
                padding: "10px 24px", borderRadius: "12px", border: "none",
                background: "linear-gradient(135deg, rgba(203,140,197,1), rgba(97,89,183,1))",
                color: "white", fontWeight: "700", cursor: "pointer", fontSize: "14px"
              }}
            >
              Clear Search
            </button>
          )}
        </div>
      )}

      {/* ── Parking Cards ── */}
      {!loading && filteredParkingData.length > 0 && (
        <div style={{ paddingTop: "4px" }}>
          {filteredParkingData.map((parking, index) => (
            <ParkingBox
              key={index}
              id={parking.id}
              name={parking.name}
              carprice={parking.four_wheeler_price}
              bikeprice={parking.two_wheeler_price}
              distance={(parseFloat(parking.distance) / 1000).toFixed(1)}
              carspots={parking.car_spots}
              bikespots={parking.bike_spots}
              time={parking.time}
              address={parking.address}
              image={`${backendUrl()}` + parking.image}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Search;
