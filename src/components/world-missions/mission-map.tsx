"use client";

import { useEffect, useRef } from "react";
import { Crosshair } from "lucide-react";
import {
  communities,
  communityIds,
  type CommunityId,
  type Vehicle,
} from "@/lib/world-missions/disaster-response";

type Point = readonly [number, number];
type MapDispatch = { destination: CommunityId; vehicle: Vehicle };

const width = 720;
const height = 460;
const depot: Point = [345, 319];
const positions: Record<CommunityId, Point> = {
  tidehaven: [145, 249],
  cedarRidge: [418, 109],
  reedbank: [546, 206],
};
const coast: Point[] = [
  [0, 310],
  [60, 318],
  [96, 293],
  [145, 259],
  [177, 246],
  [194, 214],
  [217, 193],
  [247, 208],
  [266, 252],
  [284, 278],
  [308, 300],
  [340, 329],
  [380, 357],
  [421, 367],
  [459, 411],
  [501, 422],
  [558, 460],
];
const river: Point[] = [
  [340, 329],
  [373, 312],
  [404, 271],
  [453, 260],
  [488, 211],
  [546, 215],
  [585, 176],
  [620, 181],
  [665, 143],
  [720, 153],
];
const roadWaypoints: Record<CommunityId, Point[]> = {
  tidehaven: [
    [314, 270],
    [296, 226],
    [247, 172],
    [196, 178],
    [167, 215],
  ],
  cedarRidge: [
    [369, 280],
    [364, 225],
    [389, 183],
    [379, 141],
  ],
  reedbank: [
    [389, 328],
    [446, 296],
    [489, 271],
    [522, 249],
  ],
};

function segment(context: CanvasRenderingContext2D, points: readonly Point[]) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const point of points.slice(1)) context.lineTo(...point);
}

function routePoints({ destination, vehicle }: MapDispatch): Point[] {
  const end = positions[destination];
  if (vehicle === "helicopter") return [depot, end];
  if (vehicle === "truck") return [depot, ...roadWaypoints[destination], end];
  return destination === "tidehaven"
    ? [depot, [302, 340], [252, 311], [211, 281], end]
    : [depot, ...river.slice(1, 6), end];
}

function paintMap(
  canvas: HTMLCanvasElement,
  last: MapDispatch | null,
  planned: MapDispatch | null,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const styles = getComputedStyle(canvas);
  const color = (token: string) => styles.getPropertyValue(`--${token}`).trim();
  const stroke = (points: Point[], token: string, size: number) => {
    segment(context, points);
    context.strokeStyle = color(token);
    context.lineWidth = size;
    context.stroke();
  };
  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.fillStyle = color("surface-elevated");
  context.fillRect(0, 0, width, height);
  segment(context, [...coast, [720, 460], [720, 0], [0, 0]]);
  context.closePath();
  context.fillStyle = color("surface-strong");
  context.fill();
  context.save();
  context.clip();
  // Layer contour lines in the uplands and a denser relief around the ridge.
  for (let ring = 0; ring < 10; ring++) {
    const radius = 22 + ring * 21;
    const points: Point[] = [];
    for (let step = 0; step <= 64; step++) {
      const angle = (step / 64) * Math.PI * 2;
      const drift = 1 + Math.sin(angle * 3 + ring / 3) * 0.12;
      points.push([
        416 + Math.cos(angle) * radius * 1.36 * drift,
        76 + Math.sin(angle) * radius * 0.7 * drift,
      ]);
    }
    stroke(points, "border-strong", 1);
  }
  context.restore();
  context.globalAlpha = 0.65;
  for (let y = 36; y < height; y += 48)
    stroke(
      [
        [0, y],
        [width, y],
      ],
      "border",
      1,
    );
  for (let x = 24; x < width; x += 48)
    stroke(
      [
        [x, 0],
        [x, height],
      ],
      "border",
      1,
    );
  context.globalAlpha = 1;
  stroke(coast, "border-strong", 3);
  stroke(river, "surface-elevated", 22);
  stroke(river, "border-strong", 2);
  context.setLineDash([5, 8]);
  for (const destination of communityIds)
    stroke(routePoints({ destination, vehicle: "truck" }), "subtle", 1.5);
  context.setLineDash([]);
  if (last) {
    stroke(routePoints(last), "surface-elevated", 7);
    stroke(routePoints(last), "accent", 3);
  }
  if (planned) {
    context.setLineDash([7, 8]);
    stroke(routePoints(planned), "accent-hover", 2.5);
    context.setLineDash([]);
  }
}

export function MissionMap({
  delivered,
  selected,
  last,
  planned,
}: {
  delivered: Record<CommunityId, number>;
  selected: CommunityId | null;
  last: MapDispatch | null;
  planned: MapDispatch | null;
}) {
  const map = useRef<HTMLCanvasElement>(null);
  const lastDestination = last?.destination;
  const lastVehicle = last?.vehicle;
  const plannedDestination = planned?.destination;
  const plannedVehicle = planned?.vehicle;
  useEffect(() => {
    if (!map.current) return;
    paintMap(
      map.current,
      lastDestination && lastVehicle
        ? { destination: lastDestination, vehicle: lastVehicle }
        : null,
      plannedDestination && plannedVehicle
        ? { destination: plannedDestination, vehicle: plannedVehicle }
        : null,
    );
  }, [lastDestination, lastVehicle, plannedDestination, plannedVehicle]);

  return (
    <figure className="mission-map" aria-label="Alder Bay area map">
      <div className="mission-map-surface" aria-hidden="true">
        <canvas ref={map} width={width} height={height} />
        <div className="mission-map-name">Alder Bay</div>
        <div className="mission-map-north">↑ N</div>
        <span className="mission-map-terrain mission-map-inlet">
          Tidal inlet
        </span>
        <span className="mission-map-terrain mission-map-channel">
          Upstream channel
        </span>
        <div
          className="mission-map-depot"
          style={{
            left: `${(depot[0] / width) * 100}%`,
            top: `${(depot[1] / height) * 100}%`,
          }}
        >
          <Crosshair size={24} />
          <span>Supply depot</span>
        </div>
        {communityIds.map((id) => {
          const [x, y] = positions[id];
          const community = communities[id];
          return (
            <div
              key={id}
              className="mission-map-site"
              data-selected={selected === id}
              data-supplied={delivered[id] === community.need}
              style={{
                left: `${(x / width) * 100}%`,
                top: `${(y / height) * 100}%`,
              }}
            >
              <span className="mission-map-pin" />
              <span className="mission-map-label">
                <strong>{community.name}</strong>
                <span>
                  {delivered[id]}/{community.need} kits
                </span>
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="mission-map-caption">
        <span>Fictional region</span>
        {last ? (
          <span className="mission-map-legend">Last delivery</span>
        ) : null}
        {planned ? (
          <span className="mission-map-legend mission-map-legend-planned">
            Planned route
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
