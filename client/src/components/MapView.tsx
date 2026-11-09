import {
  MapContainer,
  TileLayer,
  Marker,
  Popup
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
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <Marker position={[28.4636, -16.2518]}>
        <Popup>
          Santa Cruz de Tenerife
        </Popup>
      </Marker>
    </MapContainer>
  );
};

export default MapView;