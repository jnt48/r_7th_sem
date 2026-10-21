import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from "../assets/logo.png";

const CARD_STYLES = {
  base: {
    borderRadius: "24px",
    padding: "32px 24px",
    cursor: "pointer",
    border: "1px solid rgba(255,255,255,0.1)",
    backdropFilter: "blur(16px)",
    transition: "transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
    display: "flex", flexDirection: "column", alignItems: "center",
    gap: "12px", textAlign: "center", width: "100%", maxWidth: "280px",
  }
};

const ModeCard = ({ emoji, title, subtitle, onClick, accent }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...CARD_STYLES.base,
        background: hovered
          ? `linear-gradient(135deg, ${accent}22, ${accent}44)`
          : "rgba(255,255,255,0.04)",
        boxShadow: hovered
          ? `0 20px 60px ${accent}33, 0 0 0 1px ${accent}55`
          : "0 4px 24px rgba(0,0,0,0.2)",
        borderColor: hovered ? `${accent}88` : "rgba(255,255,255,0.08)",
        transform: hovered ? "translateY(-8px) scale(1.02)" : "translateY(0) scale(1)",
        outline: "none",
      }}
    >
      <div style={{
        width: "80px", height: "80px", borderRadius: "20px",
        background: `linear-gradient(135deg, ${accent}33, ${accent}11)`,
        border: `1px solid ${accent}44`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "38px",
        boxShadow: hovered ? `0 8px 24px ${accent}44` : "none",
        transition: "box-shadow 0.25s ease"
      }}>
        {emoji}
      </div>
      <h3 style={{
        margin: 0, fontSize: "20px", fontWeight: "800",
        color: "white", letterSpacing: "-0.5px"
      }}>{title}</h3>
      <p style={{
        margin: 0, fontSize: "13px", color: "rgba(255,255,255,0.5)",
        lineHeight: "1.5", fontWeight: "500"
      }}>{subtitle}</p>
      <div style={{
        marginTop: "8px", padding: "8px 20px", borderRadius: "20px",
        background: `linear-gradient(135deg, ${accent}, ${accent}aa)`,
        color: "white", fontSize: "13px", fontWeight: "700",
        boxShadow: `0 4px 16px ${accent}55`,
        opacity: hovered ? 1 : 0.7, transition: "opacity 0.25s"
      }}>
        Select →
      </div>
    </button>
  );
};

// Comprehensive landmark database for instant autocomplete matching
const ALL_LOCATION_SUGGESTIONS = [
  {
    title: "Nagpur Railway Station (West Gate)",
    subtitle: "Station Road, Opposite Platform 1, Nagpur Junction",
    city: "Nagpur, Maharashtra",
    lat: 21.1524,
    lng: 79.0888,
    icon: "🚉",
    keywords: ["railway", "railw", "station", "junction", "nagpur railway", "train", "platform", "west gate"]
  },
  {
    title: "Nagpur Junction East Gate Multi-Level Parking",
    subtitle: "Santra Market Gate, Railway Station East",
    city: "Nagpur, Maharashtra",
    lat: 21.1518,
    lng: 79.0912,
    icon: "🚉",
    keywords: ["railway", "railw", "junction", "santra market", "east gate", "station"]
  },
  {
    title: "Shri Ramdeobaba College (RCOEM)",
    subtitle: "Katol Road, Gittikhadan, Opposite Main Gate",
    city: "Nagpur, Maharashtra",
    lat: 21.1764,
    lng: 79.0607,
    icon: "🏫",
    keywords: ["rcoem", "ramdeobaba", "ramdeo", "rknec", "katol road", "college", "campus"]
  },
  {
    title: "Gittikhadan Square / Katol Road",
    subtitle: "Gittikhadan Chowk, Near Police Station",
    city: "Nagpur, Maharashtra",
    lat: 21.1735,
    lng: 79.0578,
    icon: "🚦",
    keywords: ["gittikhadan", "katol", "chowk", "square", "gitti"]
  },
  {
    title: "Friends Colony & KT Nagar",
    subtitle: "Friends Colony Main Road, Katol Road",
    city: "Nagpur, Maharashtra",
    lat: 21.1795,
    lng: 79.0650,
    icon: "🏘️",
    keywords: ["friends colony", "kt nagar", "friends"]
  },
  {
    title: "Sitabuldi Interchange & Metro Station",
    subtitle: "Munje Square, Main Market, Sitabuldi",
    city: "Nagpur, Maharashtra",
    lat: 21.1440,
    lng: 79.0840,
    icon: "🛍️",
    keywords: ["sitabuldi", "buldi", "munje square", "metro station", "market"]
  },
  {
    title: "Dharampeth / Traffic Park",
    subtitle: "West High Court Road, Dharampeth",
    city: "Nagpur, Maharashtra",
    lat: 21.1448,
    lng: 79.0625,
    icon: "🌳",
    keywords: ["dharampeth", "traffic park", "whc road", "coffee house"]
  },
  {
    title: "Sadar Bazar Central Market",
    subtitle: "Residency Road, Sadar Market",
    city: "Nagpur, Maharashtra",
    lat: 21.1605,
    lng: 79.0805,
    icon: "🏬",
    keywords: ["sadar", "sadar bazar", "residency road", "mount road"]
  },
  {
    title: "Civil Lines & High Court",
    subtitle: "Civil Lines, Near High Court & VCA Stadium",
    city: "Nagpur, Maharashtra",
    lat: 21.1590,
    lng: 79.0715,
    icon: "🏛️",
    keywords: ["civil lines", "high court", "vca", "ladies club"]
  },
  {
    title: "Medical College (GMC Nagpur)",
    subtitle: "Hanuman Nagar, Medical Square",
    city: "Nagpur, Maharashtra",
    lat: 21.1378,
    lng: 79.0988,
    icon: "🏥",
    keywords: ["medical", "gmc", "hanuman nagar", "hospital"]
  },
  {
    title: "Dr. Babasaheb Ambedkar International Airport",
    subtitle: "Sonegaon, Wardha Road, Nagpur",
    city: "Nagpur, Maharashtra",
    lat: 21.0922,
    lng: 79.0472,
    icon: "✈️",
    keywords: ["airport", "sonegaon", "flight", "wardha road"]
  },
  {
    title: "IT Park & Gayatri Nagar",
    subtitle: "Parsodi, South Ambazari Road, Nagpur",
    city: "Nagpur, Maharashtra",
    lat: 21.1255,
    lng: 79.0494,
    icon: "💻",
    keywords: ["it park", "parsodi", "gayatri nagar", "vnit"]
  },
];

// Popular presets for instant 1-click selection chips
const QUICK_LOCATIONS = [
  { name: "Nagpur Railway Station", lat: 21.1524, lng: 79.0888, icon: "🚉" },
  { name: "RCOEM Campus, Nagpur", lat: 21.1764, lng: 79.0607, icon: "🏫" },
  { name: "Sitabuldi Market", lat: 21.1458, lng: 79.0825, icon: "🛍️" },
  { name: "Dharampeth / Traffic Park", lat: 21.1419, lng: 79.0620, icon: "🌳" },
  { name: "Civil Lines, Nagpur", lat: 21.1590, lng: 79.0715, icon: "🏛️" },
];

export default function AsaWhat() {
  const router = useNavigate();

  // Location selector dialog state
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [typedLocation, setTypedLocation] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState("");

  // Live filtered suggestions as the user types (e.g. "railw")
  const suggestions = useMemo(() => {
    const q = typedLocation.trim().toLowerCase();
    if (!q) return [];
    return ALL_LOCATION_SUGGESTIONS.filter((item) => {
      if (item.title.toLowerCase().includes(q)) return true;
      if (item.subtitle.toLowerCase().includes(q)) return true;
      if (item.city.toLowerCase().includes(q)) return true;
      if (item.keywords && item.keywords.some((kw) => kw.includes(q) || q.includes(kw))) return true;
      return false;
    });
  }, [typedLocation]);

  // Handle direct click on a suggestion item
  const handleSelectSuggestion = (sugg) => {
    setShowSuggestions(false);
    setShowLocationModal(false);
    router('/maps', {
      state: {
        lat: sugg.lat,
        lng: sugg.lng,
        locationName: sugg.title,
      },
    });
  };

  // Handle Current GPS Location
  const handleUseCurrentLocation = () => {
    setIsLocating(true);
    setGeoError("");

    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser. Please type your location.");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setShowLocationModal(false);
        router('/maps', {
          state: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            locationName: "My Current GPS Location",
          },
        });
      },
      (err) => {
        setIsLocating(false);
        console.warn("Geolocation acquisition failed:", err);
        setGeoError("GPS permission denied or unavailable. Please type your location above.");
      },
      { timeout: 7000, enableHighAccuracy: true }
    );
  };

  // Handle Typed Location or Custom Search
  const handleSelectTypedLocation = async (customQuery) => {
    const query = (customQuery || typedLocation).trim();
    if (!query) {
      setGeoError("Please enter a location or landmark name.");
      return;
    }

    // If suggestions list has an exact match, select it directly
    if (suggestions.length > 0) {
      handleSelectSuggestion(suggestions[0]);
      return;
    }

    setIsLocating(true);
    setGeoError("");

    // 1. Fast-path: Check against local landmark keywords
    const lower = query.toLowerCase();
    const matched = ALL_LOCATION_SUGGESTIONS.find((q) => {
      const qLower = q.title.toLowerCase();
      if ((lower.includes("station") || lower.includes("railway") || lower.includes("railw")) && qLower.includes("railway")) return true;
      if ((lower.includes("rcoem") || lower.includes("ramdeobaba") || lower.includes("ramdeo")) && qLower.includes("ramdeobaba")) return true;
      if ((lower.includes("sitabuldi") || lower.includes("buldi")) && qLower.includes("sitabuldi")) return true;
      if (lower.includes("dharampeth") && qLower.includes("dharampeth")) return true;
      if (lower.includes("civil lines") && qLower.includes("civil lines")) return true;
      return qLower.includes(lower);
    });

    if (matched) {
      setIsLocating(false);
      setShowLocationModal(false);
      router('/maps', {
        state: {
          lat: matched.lat,
          lng: matched.lng,
          locationName: matched.title,
        },
      });
      return;
    }

    // 2. Geocode with OpenStreetMap Nominatim
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
        { headers: { Accept: "application/json" } }
      );
      const data = await res.json();
      if (data && data.length > 0) {
        setIsLocating(false);
        setShowLocationModal(false);
        router('/maps', {
          state: {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            locationName: data[0].display_name ? data[0].display_name.split(",")[0] : query,
          },
        });
        return;
      }
    } catch (e) {
      console.warn("Geocoding network error, fallback to Nagpur center:", e);
    }

    // 3. Fallback: Default to RCOEM Nagpur with user typed label
    setIsLocating(false);
    setShowLocationModal(false);
    router('/maps', {
      state: {
        lat: 21.1764,
        lng: 79.0607,
        locationName: query,
      },
    });
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0e17 0%, #1a1033 50%, #0f0e17 100%)",
      display: "flex", flexDirection: "column",
      fontFamily: "'Inter', 'Karla', sans-serif",
      position: "relative", overflow: "hidden"
    }}>
      {/* Glow orbs */}
      <div style={{ position: "absolute", top: "-100px", right: "-100px", width: "350px", height: "350px", borderRadius: "50%", background: "radial-gradient(circle, rgba(97,89,183,0.3) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "-60px", left: "-60px", width: "250px", height: "250px", borderRadius: "50%", background: "radial-gradient(circle, rgba(203,140,197,0.2) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", gap: "10px", padding: "20px 24px", position: "relative", zIndex: 10 }}>
        <button
          onClick={() => router('/')}
          style={{
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "10px", padding: "8px 14px", cursor: "pointer",
            color: "rgba(255,255,255,0.7)", fontSize: "16px", marginRight: "8px",
            backdropFilter: "blur(8px)"
          }}
        >←</button>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(97,89,183,0.25)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={logo} alt="Logo" style={{ width: "24px", objectFit: "contain" }} />
        </div>
        <span style={{ fontSize: "18px", fontWeight: "800", color: "white", letterSpacing: "-0.4px" }}>Park-N-Go</span>
      </header>

      {/* Main */}
      <main style={{
        flex: 1, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        padding: "24px", gap: "32px", position: "relative", zIndex: 5
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: "rgba(97,89,183,0.15)", border: "1px solid rgba(97,89,183,0.3)",
            borderRadius: "20px", padding: "6px 16px", marginBottom: "20px"
          }}>
            <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "12px", fontWeight: "700", letterSpacing: "1px" }}>CHOOSE YOUR MODE</span>
          </div>
          <h1 style={{
            fontSize: "clamp(28px, 6vw, 42px)", fontWeight: "900",
            color: "white", margin: 0, letterSpacing: "-1px", lineHeight: "1.1"
          }}>
            How are you<br />
            <span style={{ background: "linear-gradient(135deg, #CB8CC5, #8b7cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
              parking today?
            </span>
          </h1>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", width: "100%", alignItems: "center" }}>
          <ModeCard
            emoji="🚗"
            title="City User"
            subtitle="Find and book parking spots near your location in seconds"
            onClick={() => setShowLocationModal(true)}
            accent="#8b7cf8"
          />
          <ModeCard
            emoji="🚛"
            title="Logistics User"
            subtitle="Specialized parking for trucks, freight, and commercial vehicles"
            onClick={() => router('/logistics')}
            accent="#CB8CC5"
          />
        </div>

        {/* Quick Portal Shortcuts */}
        <div style={{
          display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px",
          maxWidth: "480px", marginTop: "12px",
        }}>
          <button
            onClick={() => router('/parkings-cards')}
            style={{
              background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "14px", padding: "8px 16px", color: "rgba(255,255,255,0.8)",
              fontSize: "12px", fontWeight: "700", cursor: "pointer", transition: "all 0.2s"
            }}
          >
            🅿️ Live Cards
          </button>
          <button
            onClick={() => router('/forecast')}
            style={{
              background: "rgba(97,89,183,0.15)", border: "1px solid rgba(97,89,183,0.3)",
              borderRadius: "14px", padding: "8px 16px", color: "#c4b5fd",
              fontSize: "12px", fontWeight: "700", cursor: "pointer", transition: "all 0.2s"
            }}
          >
            📈 AI Forecast
          </button>
          <button
            onClick={() => router('/loyalty')}
            style={{
              background: "rgba(203,140,197,0.15)", border: "1px solid rgba(203,140,197,0.3)",
              borderRadius: "14px", padding: "8px 16px", color: "#f472b6",
              fontSize: "12px", fontWeight: "700", cursor: "pointer", transition: "all 0.2s"
            }}
          >
            ⭐ Loyalty
          </button>
          <button
            onClick={() => router('/admin/login')}
            style={{
              background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "14px", padding: "8px 16px", color: "rgba(255,255,255,0.8)",
              fontSize: "12px", fontWeight: "700", cursor: "pointer", transition: "all 0.2s"
            }}
          >
            🔐 Admin Console
          </button>
        </div>
      </main>

      {/* ── Location Prompt Modal (Appears after clicking City User) ── */}
      {showLocationModal && (
        <div
          onClick={() => {
            setShowLocationModal(false);
            setShowSuggestions(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(7, 6, 15, 0.78)",
            backdropFilter: "blur(12px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "linear-gradient(135deg, rgba(28, 22, 54, 0.96) 0%, rgba(15, 14, 28, 0.98) 100%)",
              border: "1px solid rgba(139, 124, 248, 0.25)",
              borderRadius: "26px",
              padding: "28px 24px",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.65), 0 0 35px rgba(139, 124, 248, 0.2)",
              color: "white",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              position: "relative",
            }}
          >
            {/* Modal Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{
                  width: "42px", height: "42px", borderRadius: "14px",
                  background: "rgba(139, 124, 248, 0.2)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "20px", border: "1px solid rgba(139, 124, 248, 0.3)"
                }}>
                  📍
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "19px", fontWeight: "800", color: "#f8fafc" }}>
                    Select Starting Location
                  </h3>
                  <p style={{ margin: "3px 0 0", fontSize: "12px", color: "rgba(255, 255, 255, 0.55)" }}>
                    Type your location or use current GPS
                  </p>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={() => {
                  setShowLocationModal(false);
                  setShowSuggestions(false);
                }}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: "rgba(255, 255, 255, 0.7)",
                  width: "32px", height: "32px",
                  borderRadius: "50%",
                  cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "14px", fontWeight: "700"
                }}
              >
                ✕
              </button>
            </div>

            {/* Error Message */}
            {geoError && (
              <div style={{
                background: "rgba(239, 68, 68, 0.15)",
                border: "1px solid rgba(239, 68, 68, 0.35)",
                borderRadius: "12px",
                padding: "10px 14px",
                color: "#fca5a5",
                fontSize: "12px",
                lineHeight: "1.4",
              }}>
                ⚠️ {geoError}
              </div>
            )}

            {/* Section 1: Type Location with Live Suggestions Dropdown */}
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#c4b5fd", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Type Location or Destination:
              </label>

              <div style={{ position: "relative" }}>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    value={typedLocation}
                    onChange={(e) => {
                      setTypedLocation(e.target.value);
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (suggestions.length > 0) {
                          handleSelectSuggestion(suggestions[0]);
                        } else {
                          handleSelectTypedLocation();
                        }
                      }
                    }}
                    placeholder="e.g. Railway station, Ramdeobaba, Dharampeth..."
                    autoFocus
                    style={{
                      flex: 1,
                      background: "rgba(255, 255, 255, 0.06)",
                      border: "1px solid rgba(255, 255, 255, 0.18)",
                      borderRadius: "14px",
                      padding: "12px 16px",
                      color: "white",
                      fontSize: "14px",
                      outline: "none",
                    }}
                  />
                  <button
                    onClick={() => {
                      if (suggestions.length > 0) {
                        handleSelectSuggestion(suggestions[0]);
                      } else {
                        handleSelectTypedLocation();
                      }
                    }}
                    disabled={isLocating}
                    style={{
                      background: "linear-gradient(135deg, #8b7cf8, #6366f1)",
                      color: "white",
                      border: "none",
                      borderRadius: "14px",
                      padding: "12px 18px",
                      fontWeight: "800",
                      fontSize: "13px",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      boxShadow: "0 4px 14px rgba(99, 102, 241, 0.4)",
                    }}
                  >
                    {isLocating ? "..." : "Go →"}
                  </button>
                </div>

                {/* ── LIVE AUTOCOMPLETE SUGGESTIONS DROPDOWN ── */}
                {showSuggestions && typedLocation.trim().length > 0 && (
                  <div style={{
                    position: "absolute",
                    top: "calc(100% + 6px)",
                    left: 0,
                    right: 0,
                    zIndex: 200,
                    background: "rgba(18, 14, 34, 0.98)",
                    border: "1px solid rgba(139, 124, 248, 0.35)",
                    borderRadius: "16px",
                    boxShadow: "0 18px 45px rgba(0, 0, 0, 0.8), 0 0 25px rgba(139, 124, 248, 0.25)",
                    backdropFilter: "blur(20px)",
                    maxHeight: "230px",
                    overflowY: "auto",
                    padding: "6px",
                  }}>
                    {suggestions.length > 0 ? (
                      suggestions.map((sugg, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSelectSuggestion(sugg)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            padding: "10px 12px",
                            borderRadius: "12px",
                            cursor: "pointer",
                            transition: "background 0.15s ease",
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(139, 124, 248, 0.22)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                        >
                          <span style={{ fontSize: "20px" }}>{sugg.icon}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: "13px", fontWeight: "800", color: "#f8fafc", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {sugg.title}
                            </div>
                            <div style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.55)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {sugg.subtitle}
                            </div>
                          </div>
                          <span style={{ fontSize: "11px", color: "#a5b4fc", fontWeight: "800", padding: "2px 8px", borderRadius: "6px", background: "rgba(139, 124, 248, 0.15)" }}>
                            Select →
                          </span>
                        </div>
                      ))
                    ) : (
                      <div
                        onClick={() => handleSelectTypedLocation()}
                        style={{
                          padding: "12px",
                          textAlign: "center",
                          fontSize: "12px",
                          color: "#c4b5fd",
                          cursor: "pointer",
                        }}
                      >
                        🔍 Search & geocode <strong>"{typedLocation}"</strong> on map →
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Preset Chips */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "10px" }}>
                <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)", width: "100%", fontWeight: "600", marginBottom: "2px" }}>
                  Quick select:
                </span>
                {QUICK_LOCATIONS.map((loc, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setTypedLocation(loc.name);
                      handleSelectTypedLocation(loc.name);
                    }}
                    style={{
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                      borderRadius: "18px",
                      padding: "5px 11px",
                      color: "rgba(255, 255, 255, 0.8)",
                      fontSize: "11px",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(139, 124, 248, 0.25)"; e.currentTarget.style.borderColor = "rgba(139, 124, 248, 0.5)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255, 255, 255, 0.05)"; e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.12)"; }}
                  >
                    {loc.icon} {loc.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Divider */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "rgba(255, 255, 255, 0.25)", fontSize: "11px", fontWeight: "700" }}>
              <div style={{ flex: 1, height: "1px", background: "rgba(255, 255, 255, 0.08)" }} />
              <span>OR</span>
              <div style={{ flex: 1, height: "1px", background: "rgba(255, 255, 255, 0.08)" }} />
            </div>

            {/* Section 2: Current Location Button */}
            <button
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                background: "rgba(97, 89, 183, 0.16)",
                border: "1px solid rgba(139, 124, 248, 0.45)",
                borderRadius: "16px",
                padding: "13px 18px",
                color: "white",
                fontWeight: "700",
                fontSize: "13px",
                cursor: isLocating ? "not-allowed" : "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => { if (!isLocating) e.currentTarget.style.background = "rgba(97, 89, 183, 0.3)"; }}
              onMouseLeave={(e) => { if (!isLocating) e.currentTarget.style.background = "rgba(97, 89, 183, 0.16)"; }}
            >
              <span style={{ fontSize: "17px" }}>🎯</span>
              <span>{isLocating ? "Acquiring GPS Location..." : "Use My Current Location"}</span>
            </button>
          </div>
        </div>
      )}

      <footer style={{ textAlign: "center", padding: "16px", color: "rgba(255,255,255,0.2)", fontSize: "12px" }}>
        © 2024 Park-N-Go · All rights reserved
      </footer>
    </div>
  );
}
