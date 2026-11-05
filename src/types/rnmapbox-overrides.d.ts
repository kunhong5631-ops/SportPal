import "@rnmapbox/maps";
import type { ReactNode } from "react";

declare module "@rnmapbox/maps" {
  interface ShapeSourceProps {
    children?: ReactNode;
  }
  interface PointAnnotationProps {
    children?: ReactNode;
  }
  interface MapViewProps {
    children?: ReactNode;
  }
  interface CameraProps {
    children?: ReactNode;
  }
  interface CalloutProps {
    children?: ReactNode;
  }
}
