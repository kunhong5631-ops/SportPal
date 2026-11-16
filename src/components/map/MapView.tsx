import React, { useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Mapbox from "../../lib/mapbox";
import { LngLat, MapBounds } from "../../types/map";
import { DEFAULT_ZOOM } from "../../utils/constants";

export interface MapIdleState {
  bounds: MapBounds;
  center: LngLat;
  zoom: number;
}

interface MapViewProps {
  initialCenter: LngLat;
  initialZoom?: number;
  styleURL?: string;
  showUserLocation?: boolean;
  /** Android: TextureView renders reliably inside a Modal, GLSurfaceView may not */
  inModal?: boolean;
  /** Distance from the bottom edge for the Mapbox logo and ⓘ, clear of overlays */
  ornamentBottom?: number;
  children?: React.ReactNode;
  onIdle?: (state: MapIdleState) => void;
  ref?: React.Ref<MapViewHandle>;
}

// Same inset as the "games in view" pill and other map overlays
const ORNAMENT_LEFT = 16;
// Mapbox wordmark width plus a small gap before the ⓘ button
const LOGO_WIDTH = 88;

export interface MapViewHandle {
  flyTo: (coords: LngLat, zoom?: number) => void;
}

export default function GameMapView({
  initialCenter,
  initialZoom = DEFAULT_ZOOM,
  styleURL = Mapbox.StyleURL.Light,
  showUserLocation = false,
  inModal = false,
  ornamentBottom = 8,
  children,
  onIdle,
  ref,
}: MapViewProps) {
  const cameraRef = useRef<Mapbox.Camera>(null);
  const [styleLoaded, setStyleLoaded] = useState(false);

  useImperativeHandle(ref, () => ({
    flyTo: (coords, zoom = Math.max(DEFAULT_ZOOM, 14)) => {
      cameraRef.current?.setCamera({
        centerCoordinate: coords,
        zoomLevel: zoom,
        animationDuration: 600,
      });
    },
  }));

  return (
    <View style={styles.container}>
      <Mapbox.MapView
        style={styles.map}
        styleURL={styleURL}
        surfaceView={!inModal}
        onDidFinishLoadingStyle={() => setStyleLoaded(true)}
        onMapIdle={(state) => {
          const { bounds, center, zoom } = state.properties;
          onIdle?.({
            bounds: { ne: bounds.ne as LngLat, sw: bounds.sw as LngLat },
            center: center as LngLat,
            zoom,
          });
        }}
        compassEnabled={false}
        scaleBarEnabled={false}
        // Mapbox's terms require its logo and attribution (ⓘ) to stay visible
        logoEnabled
        // left edge lines up with the map's floating controls (16px inset)
        logoPosition={{ bottom: ornamentBottom, left: ORNAMENT_LEFT }}
        attributionEnabled
        attributionPosition={{ bottom: ornamentBottom, left: ORNAMENT_LEFT + LOGO_WIDTH }}
      >
        {/* defaultSettings (not centerCoordinate) so re-renders never snap the camera back */}
        <Mapbox.Camera
          ref={cameraRef}
          defaultSettings={{
            centerCoordinate: initialCenter,
            zoomLevel: initialZoom,
          }}
        />
        {showUserLocation && (
          <Mapbox.UserLocation visible showsUserHeadingIndicator />
        )}
        {styleLoaded && children}
      </Mapbox.MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});
