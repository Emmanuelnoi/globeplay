import {
  geographyLayerSchema,
  type GeographyLayerData,
  type GeographyLayerId,
} from "./contracts";
const loaders = {
  equator: () => import("./data/equator"),
  climate: () => import("./data/climate"),
  time: () => import("./data/time"),
  mountains: () => import("./data/mountains"),
};
export async function loadGeographyLayer(
  id: GeographyLayerId,
): Promise<GeographyLayerData> {
  const data = geographyLayerSchema.parse((await loaders[id]()).default);
  if (data.id !== id) throw new Error("Unexpected layer");
  return data;
}
