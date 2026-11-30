import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Info, MapPin } from 'lucide-react';
import { useViewport } from '../../context/ViewportContext';
import {
  ChileLocation,
  ChileLocationKind,
  findChileLocationByName,
  getLocationAveragePriceUF,
  getShortPropertyTypeLabel,
  MAP_EXPLORE_LOCATIONS,
  UDD_SAN_CARLOS_COORDS,
} from '../../data/chileLocations';
import { PreferenceImportance, PropertyType } from '../../types/app';
import { formatUF } from '../../utils/financialEngine';

export interface MapFocusTarget {
  lat: number;
  lng: number;
  name: string;
  kind: ChileLocationKind;
  ts: number;
}

interface ChileLocationsMapProps {
  getLocationImportance: (locationName: string) => PreferenceImportance;
  selectedLocationNames: string[];
  propertyType: PropertyType | null;
  focusLocation: MapFocusTarget | null;
  onToggleLocation: (locationName: string) => void;
}

const DEFAULT_ZOOM = 12;

function getZoomForKind(kind: ChileLocationKind): number {
  switch (kind) {
    case 'Barrio':
      return 13;
    case 'Región':
      return 8;
    case 'Comuna':
    default:
      return 12;
  }
}

function getMarkerPalette(importance: PreferenceImportance): {
  bg: string;
  border: string;
  text: string;
  subtext: string;
  zIndex: number;
} {
  switch (importance) {
    case 'opcional':
      return {
        bg: '#2772CC',
        border: '#1D5699',
        text: '#FFFFFF',
        subtext: 'rgba(255,255,255,0.88)',
        zIndex: 30,
      };
    case 'ideal':
      return {
        bg: '#FF8133',
        border: '#C8500A',
        text: '#FFFFFF',
        subtext: '#FFFFFF',
        zIndex: 40,
      };
    case 'descartar':
      return {
        bg: '#ED0C19',
        border: '#B50914',
        text: '#FFFFFF',
        subtext: '#FFFFFF',
        zIndex: 25,
      };
    case 'none':
    default:
      return {
        bg: '#FFFFFF',
        border: '#455A64',
        text: '#1E293B',
        subtext: '#455A64',
        zIndex: 10,
      };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Controlador interno para panTo suave y redimensionado en Google Maps */
const GoogleMapPanController: React.FC<{
  focusLocation: MapFocusTarget | null;
  recenterSignal: number;
  isDesktopWeb: boolean;
}> = ({ focusLocation, recenterSignal, isDesktopWeb }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const timer = window.setTimeout(() => {
      const gMaps = (window as unknown as {
        google?: { maps?: { event?: { trigger: (instance: unknown, ev: string) => void } } };
      }).google?.maps;
      gMaps?.event?.trigger(map, 'resize');
    }, 100);
    return () => window.clearTimeout(timer);
  }, [map, isDesktopWeb]);

  useEffect(() => {
    if (!map || !focusLocation) return;
    map.panTo({ lat: focusLocation.lat, lng: focusLocation.lng });
    const targetZoom = getZoomForKind(focusLocation.kind);
    const currentZoom = map.getZoom();
    if (currentZoom !== undefined && Math.abs(currentZoom - targetZoom) > 1) {
      map.setZoom(targetZoom);
    }
  }, [map, focusLocation]);

  useEffect(() => {
    if (!map || recenterSignal === 0) return;
    map.panTo(UDD_SAN_CARLOS_COORDS);
    map.setZoom(DEFAULT_ZOOM);
  }, [map, recenterSignal]);

  return null;
};

/** Mapa interactivo de respaldo con Leaflet y tiles reales */
const LeafletFallbackMap: React.FC<{
  locations: ChileLocation[];
  getLocationImportance: (locationName: string) => PreferenceImportance;
  propertyType: PropertyType | null;
  focusLocation: MapFocusTarget | null;
  recenterSignal: number;
  isDesktopWeb: boolean;
  onToggleLocation: (locationName: string) => void;
}> = ({
  locations,
  getLocationImportance,
  propertyType,
  focusLocation,
  recenterSignal,
  isDesktopWeb,
  onToggleLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onToggleRef = useRef(onToggleLocation);
  onToggleRef.current = onToggleLocation;

  // Inicializar mapa Leaflet centrado en UDD San Carlos de Apoquindo
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [UDD_SAN_CARLOS_COORDS.lat, UDD_SAN_CARLOS_COORDS.lng],
      zoom: DEFAULT_ZOOM,
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      {
        maxZoom: 18,
        subdomains: 'abcd',
      }
    ).addTo(map);

    // Marcador diferenciado de ubicación actual (UDD San Carlos de Apoquindo)
    const userIcon = L.divIcon({
      className: 'bci-map-div-icon',
      html: `
        <div class="bci-map-user-pin" title="Tu ubicación · UDD San Carlos de Apoquindo">
          <span class="bci-map-user-dot"></span>
          <span class="bci-map-user-label">Tu ubicación · UDD San Carlos de Apoquindo</span>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    L.marker([UDD_SAN_CARLOS_COORDS.lat, UDD_SAN_CARLOS_COORDS.lng], {
      icon: userIcon,
      interactive: false,
      zIndexOffset: 500,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layer;

    // Asegurar tamaño correcto tras montar y al cambiar entre Vista Web e iPhone
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(timer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [isDesktopWeb]);

  // Sincronizar marcadores interactivos con el estado de prioridades
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    const shortType = getShortPropertyTypeLabel(propertyType);

    for (const loc of locations) {
      const imp = getLocationImportance(loc.name);
      const palette = getMarkerPalette(imp);
      const avgUF = getLocationAveragePriceUF(loc, propertyType);
      const priceHint = `${shortType}: ${formatUF(avgUF)}`;

      const pillIcon = L.divIcon({
        className: 'bci-map-div-icon',
        html: `
          <button
            type="button"
            class="bci-map-sector-pill"
            style="background:${palette.bg};border-color:${palette.border};color:${palette.text};"
            aria-label="${escapeHtml(loc.name)} (${escapeHtml(priceHint)})"
          >
            <span class="bci-map-sector-name">${escapeHtml(loc.name)}</span>
            <span class="bci-map-sector-price" style="color:${palette.subtext};">${escapeHtml(formatUF(avgUF))}</span>
          </button>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([loc.lat, loc.lng], {
        icon: pillIcon,
        zIndexOffset: palette.zIndex * 10,
      });

      marker.on('click', () => {
        onToggleRef.current(loc.name);
      });

      marker.addTo(layer);
    }
  }, [locations, getLocationImportance, propertyType]);

  // Desplazamiento suave (panTo / flyTo) al buscar/seleccionar un sector
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusLocation) return;
    map.flyTo(
      [focusLocation.lat, focusLocation.lng],
      getZoomForKind(focusLocation.kind),
      { duration: 0.65 }
    );
  }, [focusLocation]);

  // Recentrarse en UDD San Carlos de Apoquindo
  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenterSignal === 0) return;
    map.flyTo(
      [UDD_SAN_CARLOS_COORDS.lat, UDD_SAN_CARLOS_COORDS.lng],
      DEFAULT_ZOOM,
      { duration: 0.6 }
    );
  }, [recenterSignal]);

  return (
    <div
      ref={containerRef}
      className={`w-full bg-[#E8EFF4] transition-[height] duration-200 ${
        isDesktopWeb ? 'h-[360px]' : 'h-[270px]'
      }`}
      aria-label="Mapa interactivo de sectores de Chile"
    />
  );
};

export const ChileLocationsMap: React.FC<ChileLocationsMapProps> = ({
  getLocationImportance,
  selectedLocationNames,
  propertyType,
  focusLocation,
  onToggleLocation,
}) => {
  const { isDesktopWeb } = useViewport();
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [googleAuthFailed, setGoogleAuthFailed] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);

  // Escuchar fallo de autenticación de Google Maps para degradar limpiamente a Leaflet
  useEffect(() => {
    if (!apiKey) return;
    const win = window as Window & { gm_authFailure?: () => void };
    const previousHandler = win.gm_authFailure;
    win.gm_authFailure = () => {
      setGoogleAuthFailed(true);
      if (typeof previousHandler === 'function') {
        previousHandler();
      }
    };
    return () => {
      win.gm_authFailure = previousHandler;
    };
  }, [apiKey]);

  const useGoogleMaps = Boolean(apiKey) && !googleAuthFailed;

  // Unir sectores cercanos a UDD + cualquier sector/comuna/región seleccionado o buscado en Chile
  const visibleLocations = useMemo(() => {
    const byId = new Map<string, ChileLocation>();
    for (const loc of MAP_EXPLORE_LOCATIONS) {
      if (loc) byId.set(loc.id, loc);
    }
    for (const name of selectedLocationNames) {
      const found = findChileLocationByName(name);
      if (found) byId.set(found.id, found);
    }
    if (focusLocation) {
      const found = findChileLocationByName(focusLocation.name);
      if (found) byId.set(found.id, found);
    }
    return Array.from(byId.values());
  }, [selectedLocationNames, focusLocation]);

  const shortType = getShortPropertyTypeLabel(propertyType);

  return (
    <section
      aria-label="Mapa interactivo de sectores"
      className="space-y-2 pt-1"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="bci-secondary font-bold text-[var(--gray-dark)] flex items-center gap-1.5">
            <MapPin
              className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
              aria-hidden="true"
            />
            <span>Explora en el mapa</span>
          </h2>
          <p className="bci-footnote text-[var(--gray-semidark)] mt-0.5">
            Toca un sector para priorizarlo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRecenterSignal((prev) => prev + 1)}
          aria-label="Centrar mapa en tu ubicación (UDD San Carlos de Apoquindo)"
          className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[38px] rounded-full bg-white border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-dark)] hover:border-[var(--blue-normal)] transition-colors cursor-pointer"
        >
          <Crosshair
            className="w-3.5 h-3.5 text-[var(--blue-normal)]"
            aria-hidden="true"
          />
          <span>Mi ubicación</span>
        </button>
      </div>

      {/* Contenedor aislado para que los controles del mapa no se superpongan al header ni a los dropdowns */}
      <div className="relative isolate z-0 rounded-2xl overflow-hidden border border-[var(--border-header)] shadow-xs bg-[#E8EFF4]">
        {useGoogleMaps ? (
          <APIProvider apiKey={apiKey}>
            <div
              className={`w-full transition-[height] duration-200 ${
                isDesktopWeb ? 'h-[360px]' : 'h-[270px]'
              }`}
            >
              <GoogleMap
                defaultCenter={UDD_SAN_CARLOS_COORDS}
                defaultZoom={DEFAULT_ZOOM}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                streetViewControl={false}
                mapTypeControl={false}
                fullscreenControl={false}
                className="w-full h-full"
              >
                <GoogleMapPanController
                  focusLocation={focusLocation}
                  recenterSignal={recenterSignal}
                  isDesktopWeb={isDesktopWeb}
                />

                {/* Marcador diferenciado de ubicación actual: UDD San Carlos de Apoquindo */}
                <AdvancedMarker
                  position={UDD_SAN_CARLOS_COORDS}
                  zIndex={600}
                  title="Tu ubicación · UDD San Carlos de Apoquindo"
                >
                  <div className="bci-map-user-pin pointer-events-none">
                    <span className="bci-map-user-dot" />
                    <span className="bci-map-user-label">
                      Tu ubicación · UDD San Carlos de Apoquindo
                    </span>
                  </div>
                </AdvancedMarker>

                {/* Marcadores interactivos de comunas y sectores */}
                {visibleLocations.map((loc) => {
                  const imp = getLocationImportance(loc.name);
                  const palette = getMarkerPalette(imp);
                  const avgUF = getLocationAveragePriceUF(loc, propertyType);

                  return (
                    <AdvancedMarker
                      key={loc.id}
                      position={{ lat: loc.lat, lng: loc.lng }}
                      zIndex={palette.zIndex * 10}
                      onClick={() => onToggleLocation(loc.name)}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLocation(loc.name);
                        }}
                        aria-label={`${loc.name} · Promedio ${shortType}: ${formatUF(avgUF)}. Toca para seleccionar o cambiar prioridad.`}
                        className="bci-map-sector-pill"
                        style={{
                          backgroundColor: palette.bg,
                          borderColor: palette.border,
                          color: palette.text,
                        }}
                      >
                        <span className="bci-map-sector-name">{loc.name}</span>
                        <span
                          className="bci-map-sector-price"
                          style={{ color: palette.subtext }}
                        >
                          {formatUF(avgUF)}
                        </span>
                      </button>
                    </AdvancedMarker>
                  );
                })}
              </GoogleMap>
            </div>
          </APIProvider>
        ) : (
          <LeafletFallbackMap
            locations={visibleLocations}
            getLocationImportance={getLocationImportance}
            propertyType={propertyType}
            focusLocation={focusLocation}
            recenterSignal={recenterSignal}
            isDesktopWeb={isDesktopWeb}
            onToggleLocation={onToggleLocation}
          />
        )}

        {/* Aviso discreto cuando falta VITE_GOOGLE_MAPS_API_KEY en .env */}
        {!useGoogleMaps && (
          <div
            role="note"
            className="pointer-events-none absolute bottom-2 left-2 right-2 z-[450] flex justify-start"
          >
            <span className="inline-flex items-center gap-1.5 max-w-full rounded-lg bg-white/95 border border-[var(--border-card)] px-2.5 py-1 bci-micro font-semibold text-[var(--gray-dark)] shadow-xs">
              <Info
                className="w-3.5 h-3.5 text-[var(--blue-normal)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                Agrega <code className="font-bold">VITE_GOOGLE_MAPS_API_KEY</code> en{' '}
                <code className="font-bold">.env</code>
              </span>
            </span>
          </div>
        )}
      </div>

      {/* Leyenda breve de colores de pines (orden ascendente: Descartar -> Opcional -> Ideal) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 bci-micro font-semibold text-[var(--gray-dark)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-full bg-white border-2 border-[#455A64]"
            aria-hidden="true"
          />
          Neutro
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-full bg-[#ED0C19]"
            aria-hidden="true"
          />
          Descartar
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-full bg-[#2772CC]"
            aria-hidden="true"
          />
          Opcional
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-full bg-[#FF8133]"
            aria-hidden="true"
          />
          Ideal
        </span>
      </div>
    </section>
  );
};
