import { Group } from "three";
import { expect, it } from "vitest";
import { countryPosition } from "./globe-country-interaction";
import { globeView } from "./globe-view";
it("reports geographic focus rather than camera axes after Earth orientation", () => {
  const earth = new Group();
  earth.rotation.y = -1.94;
  earth.updateMatrixWorld(true);
  for (const [latitude, longitude] of [
    [43.76666666, 12.41666666],
    [46, 2],
    [-25, 133],
    [36, 138],
  ]) {
    const camera = earth
      .localToWorld(countryPosition(latitude, longitude))
      .normalize()
      .multiplyScalar(6.05);
    const snapshot = globeView(camera, earth);
    expect(snapshot.latitude).toBeCloseTo(latitude, 6);
    expect(snapshot.longitude).toBeCloseTo(longitude, 6);
    expect(snapshot.distance).toBeCloseTo(6.05);
  }
});
