// tipos de L.MarkerCluster (el tsconfig solo carga vite/client)
/// <reference types="leaflet.markercluster" />
import {
  MapContainer,
  TileLayer,
  Marker,
  Tooltip,
} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import { useBeaches } from "../store/beaches";

import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";

// Punto de cada playa (estilos .marcador en index.css)
const beachIcon = L.divIcon({ className: "marcador", iconSize: [14, 14] });
const activeBeachIcon = L.divIcon({ className: "marcador marcador--activo", iconSize: [14, 14] });

// Círculo con el número de playas cercanas agrupadas (estilos .grupo en index.css)
function clusterIcon(cluster: L.MarkerCluster) {
  return L.divIcon({
    html: String(cluster.getChildCount()),
    className: "grupo",
    iconSize: [32, 32],
  });
}

const MapView = () => {
  const beaches = useBeaches((s) => s.beaches);
  const selected = useBeaches((s) => s.selected);
  const select = useBeaches((s) => s.select);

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

      <MarkerClusterGroup
        iconCreateFunction={clusterIcon}
        showCoverageOnHover={false}
        maxClusterRadius={40}
      >
        {beaches.map((beach) => (
          <Marker
            key={beach.slug}
            position={[beach.latitude, beach.longitude]}
            icon={beach.slug === selected?.slug ? activeBeachIcon : beachIcon}
            eventHandlers={{ click: () => select(beach.slug) }}
          >
            <Tooltip direction="top" offset={[0, -8]}>{beach.name}</Tooltip>
          </Marker>
        ))}
      </MarkerClusterGroup>
    </MapContainer>
  );
};

export default MapView;
