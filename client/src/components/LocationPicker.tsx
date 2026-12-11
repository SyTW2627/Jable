import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import { markerIcon } from "../mapIcons";

import "leaflet/dist/leaflet.css";

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onPick: (latitude: number, longitude: number) => void;
}

const TENERIFE: [number, number] = [28.29, -16.6];

// Escucha los clics en el mapa (react-leaflet solo da los eventos dentro de un hijo de MapContainer)
function ClickHandler({ onPick }: Pick<LocationPickerProps, "onPick">) {
  useMapEvents({ click: (event) => onPick(event.latlng.lat, event.latlng.lng) });
  return null;
}

// Mapa del panel de administración: un clic coloca la playa (rellena latitud y longitud)
export default function LocationPicker({ latitude, longitude, onPick }: LocationPickerProps) {
  const position: [number, number] | null = latitude !== null && longitude !== null ? [latitude, longitude] : null;

  return (
    <MapContainer
      center={position ?? TENERIFE}
      className="h-72 w-full rounded-jable border border-line"
      zoom={position ? 14 : 9}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        maxZoom={20}
        subdomains="abcd"
        url={`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
      />
      <ClickHandler onPick={onPick} />
      {position && <Marker icon={markerIcon("ideal", null, true)} position={position} />}
    </MapContainer>
  );
}
