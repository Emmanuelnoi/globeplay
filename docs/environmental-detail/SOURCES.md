# Environmental detail — placement and modeling limits

Primary references checked 23 October 2026. All geometry is authored and bundled. No imagery, land-cover dataset, live weather, terrain elevations or network service is used by the scenery renderer.

| Illustrative region | Regional reference | Anchor (latitude, longitude) |
| --- | --- | --- |
| Andes | [NASA: Bolivian Andes](https://science.nasa.gov/earth/earth-observatory/bolivian-andes-8830/) | −15°, −70° |
| Himalayas | [NASA: An Astronaut's View of the Himalayas](https://science.nasa.gov/earth/earth-observatory/an-astronauts-view-of-the-himalayas-144355/) | 29°, 86° |
| Rockies | [NPS: Rocky Mountain System Provinces](https://home.nps.gov/articles/rockies.htm) | 40°, −106° |
| Alps | [NASA: Spring Snow Cover in the Alps](https://science.nasa.gov/earth/earth-observatory/spring-snow-cover-in-the-alps-87753/) | 46.4°, 9.8° |
| Amazon interior | [NASA: Mapping the Amazon](https://science.nasa.gov/earth/earth-observatory/mapping-the-amazon-145649/) | −3°, −62° |
| Congo Basin interior | [NASA: Tropical Deforestation](https://science.nasa.gov/earth/earth-observatory/tropical-deforestation/) | 0°, 22° |
| Scandinavian / Siberian interiors | [NASA: Tundra Vegetation to Grow Taller, Greener](https://www.nasa.gov/earth/tundra-vegetation-to-grow-taller-greener-through-2100-nasa-study-finds/), [NASA: Siberia Forest Structure](https://earth.gsfc.nasa.gov/bio/gallery/siberia-forest-structure-pi-jon-ranson) | 63°, 15° / 60°, 100° |

The sources support broad regional placement, not the authored coordinates of individual decorative cones. Each terrain anchor supplies three sparse silhouettes with small fixed offsets. Unit tests check all 24 resulting instance positions against the application's bundled land polygons. This excludes ocean placement at the map's resolution, but is not a claim that every cone represents an actual peak, tree, forest patch, or surveyed land-cover boundary. Silhouettes are deliberately not comprehensive.

Cloud anchors are fixed decorative positions across the globe, including oceans. They are not observations, forecasts, climatology or weather patterns. Their three low-poly lobes are shape detail, not additional weather clusters. The neutral blue rim is a material-depth cue, not an atmospheric model.

All scenery is labeled “Illustrative scenery,” has no required educational meaning, and is omitted outside Explore. A 12° angular clear-space test hides nearby clusters/terrain around currently visible earned landmarks. All capability tiers remain able to use the complete geography, country, journey and landmark text without scenery.
