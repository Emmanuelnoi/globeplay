import type { Group, Vector3 } from "three";
import type { GlobeViewSnapshot } from "./globe-engine.types";
/** Camera world axes are not geographic axes: undo Earth's orientation first. */
export function globeView(
  cameraPosition: Vector3,
  earth: Group | null,
): GlobeViewSnapshot {
  const position = cameraPosition.clone();
  if (earth) {
    earth.updateMatrixWorld(true);
    earth.worldToLocal(position);
  }
  position.normalize();
  return {
    latitude:
      (Math.asin(Math.max(-1, Math.min(1, position.y))) * 180) / Math.PI,
    longitude: (Math.atan2(-position.z, position.x) * 180) / Math.PI,
    distance: cameraPosition.length(),
  };
}
