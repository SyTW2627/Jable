import {
  MapContainer,
  TileLayer,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

const MapView = () => {
  // Vista general de Tenerife
  const position: [number, number] = [
    28.2916,
    -16.6291
  ];

  return (
    <MapContainer
      center={position}
      zoom={9}
      scrollWheelZoom={true}
      className="w-full h-full"
      style={{
        height: "100%",
        width: "100%",
        borderRadius: "12px"
      }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url={`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
        subdomains="abcd"
        maxZoom={20}
      />
    </MapContainer>
  );
};

export default MapView;