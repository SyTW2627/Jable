// tipos de L.MarkerCluster (el tsconfig solo carga vite/client)
/// <reference types="leaflet.markercluster" />
import {
  MapContainer,
  TileLayer,
  Marker,
  Tooltip,
} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { markerCategory, markerIcon, type MarkerCategory } from "../mapIcons";
import { useBeaches } from "../store/beaches";
import { useRanking } from "../store/ranking";

import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";

const CATEGORY_ORDER: MarkerCategory[] = ["ideal", "good", "fair", "out"];

// Círculo con el número de playas cercanas agrupadas (estilos .grupo en index.css).
// Toma el estilo de la mejor playa que contiene, para que se vea dónde están las buenas.
function clusterIcon(cluster: L.MarkerCluster) {
  const categories = cluster.getAllChildMarkers().map((m) => {
    const className = (m.options.icon as L.DivIcon | undefined)?.options.className ?? "";
    return CATEGORY_ORDER.find((c) => className.includes(`marcador--${c}`)) ?? "out";
  });
  const best = CATEGORY_ORDER.find((c) => categories.includes(c)) ?? "out";
  return L.divIcon({
    html: String(cluster.getChildCount()),
    className: `grupo grupo--${best}`,
    iconSize: [32, 32],
  });
}

const legend: { category: MarkerCategory; label: string }[] = [
  { category: "ideal", label: "Ideal" },
  { category: "good", label: "Buena" },
  { category: "fair", label: "Regular" },
  { category: "out", label: "No cumple lo que buscas" },
];

const MapView = () => {
  const beaches = useBeaches((s) => s.beaches);
  const selected = useBeaches((s) => s.selected);
  const select = useBeaches((s) => s.select);
  const hovered = useBeaches((s) => s.hovered);
  const ranked = useRanking();

  // Puesto y puntuación de cada playa en el ranking (las que no cumplen no están)
  const positions = useMemo(
    () => new Map(ranked.map(({ beach, recommendation }, i) => [beach.slug, { rank: i + 1, score: recommendation.score }])),
    [ranked],
  );

  const clusterRef = useRef<L.MarkerClusterGroup>(null);
  const markerRefs = useRef(new Map<string, L.Marker>());

  // Si cambia el ranking (otro plan), los grupos se vuelven a dibujar con su nueva mejor playa
  useEffect(() => {
    clusterRef.current?.refreshClusters();
  }, [positions]);

  // Al pasar el ratón por una playa del listado, resalta su marcador
  // o, si está agrupada, el grupo que la contiene
  useEffect(() => {
    const marker = hovered ? markerRefs.current.get(hovered) : undefined;
    const visible = marker && clusterRef.current?.getVisibleParent(marker);
    if (!visible) return;

    const previous = visible.options.zIndexOffset ?? 0;
    visible.getElement()?.classList.add("resaltado");
    visible.setZIndexOffset(1000); // por encima de los marcadores vecinos

    return () => {
      visible.getElement()?.classList.remove("resaltado");
      visible.setZIndexOffset(previous);
    };
  }, [hovered]);

  // Vista general de Tenerife
  const position: [number, number] = [
    28.2916,
    -16.6291
  ];

  return (
    <div className="relative h-full w-full">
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
          {beaches.map((beach) => {
            const position = positions.get(beach.slug);
            const category = markerCategory(position?.score ?? null);
            return (
              <Marker
                key={beach.slug}
                ref={(marker) => {
                  if (marker) markerRefs.current.set(beach.slug, marker);
                  else markerRefs.current.delete(beach.slug);
                }}
                position={[beach.latitude, beach.longitude]}
                icon={markerIcon(category, position?.rank ?? null, beach.slug === selected?.slug)}
                zIndexOffset={position ? 500 - position.rank : 0} // las primeras del ranking, encima
                eventHandlers={{ click: () => select(beach.slug) }}
              >
                <Tooltip direction="top" offset={[0, -8]}>
                  {position ? `${position.rank}. ${beach.name} · ${position.score}` : `${beach.name} · no cumple lo que buscas`}
                </Tooltip>
              </Marker>
            );
          })}
        </MarkerClusterGroup>
      </MapContainer>

      {/* Leyenda: el relleno de cada marcador dice lo adecuada que es la playa */}
      <ul aria-label="Leyenda del mapa" className="absolute bottom-6 left-3 z-[1000] space-y-1 rounded-xl bg-surface/95 px-3 py-2 text-xs text-foreground shadow-jable-card">
        {legend.map(({ category, label }) => (
          <li key={category} className="flex items-center gap-2">
            <span aria-hidden="true" className={`leyenda leyenda--${category}`} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default MapView;
