import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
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

// center de MapContainer solo vale al crear el mapa: si se escriben las coordenadas a mano
// y el marcador queda fuera de la vista, el mapa se desplaza hasta él
function FollowMarker({ position }: { position: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (position && !map.getBounds().contains(position)) map.setView(position, Math.max(map.getZoom(), 14));
  }, [map, position?.[0], position?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Mapa del panel de administración: un clic coloca la playa (rellena latitud y longitud)
export default function LocationPicker({ latitude, longitude, onPick }: LocationPickerProps) {
  const position: [number, number] | null = latitude !== null && longitude !== null ? [latitude, longitude] : null;

  // La altura va en el div: .leaflet-container (index.css) ocupa el 100 % de su contenedor
  return (
    <div className="h-80 overflow-hidden rounded-jable border border-line">
      <MapContainer
        center={position ?? TENERIFE}
        zoom={position ? 14 : 9}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          maxZoom={20}
          subdomains="abcd"
          url={`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
        />
        <ClickHandler onPick={onPick} />
        <FollowMarker position={position} />
        {position && <Marker icon={markerIcon("ideal", null, true)} position={position} />}
      </MapContainer>
    </div>
  );
}
