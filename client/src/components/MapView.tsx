// tipos de L.MarkerCluster (el tsconfig solo carga vite/client)
/// <reference types="leaflet.markercluster" />
import {
  MapContainer,
  TileLayer,
  Marker,
  Tooltip,
} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { useEffect, useRef } from "react";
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
  const hovered = useBeaches((s) => s.hovered);

  const clusterRef = useRef<L.MarkerClusterGroup>(null);
  const markerRefs = useRef(new Map<string, L.Marker>());

  // Al pasar el ratón por una playa del listado, resalta su marcador
  // o, si está agrupada, el grupo que la contiene
  useEffect(() => {
    const marker = hovered ? markerRefs.current.get(hovered) : undefined;
    const visible = marker && clusterRef.current?.getVisibleParent(marker);
    if (!visible) return;

    visible.getElement()?.classList.add("resaltado");
    visible.setZIndexOffset(1000); // por encima de los marcadores vecinos

    return () => {
      visible.getElement()?.classList.remove("resaltado");
      visible.setZIndexOffset(0);
    };
  }, [hovered]);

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
        ref={clusterRef}
        iconCreateFunction={clusterIcon}
        showCoverageOnHover={false}
        maxClusterRadius={40}
      >
        {beaches.map((beach) => (
          <Marker
            key={beach.slug}
            ref={(marker) => {
              if (marker) markerRefs.current.set(beach.slug, marker);
              else markerRefs.current.delete(beach.slug);
            }}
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
