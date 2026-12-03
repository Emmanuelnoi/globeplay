import { choice, order, pack, source, stops } from "./authoring";
import { EDITORIAL_RECORDS } from "./editorial-records";
const sources = [
  source(
    "longitude",
    "What is longitude?",
    "NOAA National Ocean Service",
    "https://oceanservice.noaa.gov/facts/longitude.html",
  ),
  source(
    "time",
    "Communicating Time: learning activity",
    "Royal Museums Greenwich",
    "https://www.rmg.co.uk/file/4442/download?token=U8W7DBGj",
  ),
];
export default pack(
  {
    id: "time-zone-chase",
    review: EDITORIAL_RECORDS["time-zone-chase"],
    title: "Time Zone Chase",
    learningObjective:
      "Calculate clock differences from explicitly supplied UTC offsets and distinguish the exercise from live civil time.",
    topic: "time",
    difficulty: "advanced",
    durationMinutes: 12,
    stamp: {
      id: "time-zone-chase",
      title: "Clock Cartographer",
      mark: "time",
      description: "Six meridian ticks surrounding a clock with two hands.",
    },
  },
  sources,
  stops([
    {
      id: "reference",
      countryId: "GBR",
      title: "United Kingdom: reference clock",
      latitude: 51.48,
      longitude: 0,
      routeDescription:
        "Begin near Greenwich in the United Kingdom, at the reference meridian.",
      story:
        "Deliver a message using fixed exercise clocks. Every supplied UTC offset is hypothetical and constant: it is not a country's current time zone, seasonal rule or live local time. Start with a reference clock at UTC+0 showing 12:00; keep that instant fixed while calculating the next clocks.",
      task: choice(
        "At this exercise instant, UTC+0 shows 12:00. What does UTC+2 show?",
        [
          ["ten", "10:00, same day"],
          ["twelve", "12:00, same day"],
          ["fourteen", "14:00, same day"],
        ],
        "fourteen",
        "In the exercise, add two hours to 12:00 to obtain 14:00. No live civil-time claim is made.",
        ["time", "longitude"],
        "A positive offset adds hours to UTC.",
      ),
    },
    {
      id: "west",
      countryId: "CAN",
      title: "Canada: subtract an offset",
      latitude: 45,
      longitude: -75,
      routeDescription:
        "Travel west across the Atlantic to an illustrative Canadian marker.",
      story:
        "The message moves west on the globe, while the worksheet gives this stop a fixed UTC−5 clock. The map helps orientation, but use the stated offset—not an inferred national time zone—to solve the puzzle.",
      task: choice(
        "UTC is 12:00. What does the fixed exercise clock UTC−5 show?",
        [
          ["five", "05:00, same day"],
          ["seven", "07:00, same day"],
          ["seventeen", "17:00, same day"],
        ],
        "seven",
        "12:00 minus five hours equals 07:00. Canada has multiple real time zones; this is only the supplied exercise offset.",
        ["time"],
        "Subtract five, rather than adding it.",
      ),
    },
    {
      id: "south",
      countryId: "BRA",
      title: "Brazil: compare two exercise clocks",
      latitude: -15,
      longitude: -48,
      routeDescription: "Travel southeast to an illustrative Brazilian marker.",
      story:
        "Assign this checkpoint UTC−3. At the same instant, compare it with the previous UTC−5 clock. The difference between offsets gives a clock difference without needing a live weather, travel or time-zone service.",
      task: choice(
        "At the same instant, how does a fixed UTC−3 exercise clock compare with a fixed UTC−5 clock?",
        [
          ["two", "2 hours later"],
          ["eight", "8 hours later"],
          ["earlier", "2 hours earlier"],
        ],
        "two",
        "Subtract the offsets: −3 − (−5) = 2. UTC−3 is two hours later in this fixed-clock exercise.",
        ["time"],
        "Place both offsets on a number line. Count the gap and check which offset gives the later clock reading.",
      ),
    },
    {
      id: "east",
      countryId: "KEN",
      title: "Kenya: order the worksheet clocks",
      latitude: -1,
      longitude: 37,
      routeDescription: "Cross east to an illustrative Kenyan marker.",
      story:
        "This worksheet checkpoint uses UTC+3. Before advancing farther east, sort three fixed offsets by their clock readings at the same UTC instant. Country labels are route anchors; the given values are puzzle data, not national time-zone summaries.",
      task: order(
        "At UTC 12:00, order these exercise clocks from earliest to latest.",
        [
          ["plus-three", "KEN", "Kenya marker: UTC+3"],
          ["zero", "GBR", "UK marker: UTC+0"],
          ["minus-five", "CAN", "Canada marker: UTC−5"],
        ],
        ["minus-five", "zero", "plus-three"],
        "The exercise readings are 07:00, 12:00, and 15:00 respectively, all on the same day.",
        ["time"],
        "Start with the most negative offset.",
      ),
    },
    {
      id: "far-east",
      countryId: "JPN",
      title: "Japan: cross midnight on paper",
      latitude: 35,
      longitude: 140,
      routeDescription:
        "Continue northeast to an illustrative Japanese marker.",
      story:
        "At this checkpoint the worksheet uses UTC+9. Change the UTC instant to 20:00 and watch the date, not just the hour. Clock arithmetic can carry a result into the next day even though the journey marker itself has not moved.",
      task: choice(
        "UTC is 20:00 on day 1. At fixed UTC+9, what is the result?",
        [
          ["same", "05:00 on day 1"],
          ["eleven", "11:00 on day 1"],
          ["next", "05:00 on day 2"],
        ],
        "next",
        "20 + 9 = 29 hours: subtract 24 to get 05:00 and advance the date to day 2.",
        ["time"],
        "An hour value above 23 rolls into the next day.",
      ),
    },
    {
      id: "finish",
      countryId: "AUS",
      title: "Australia: read the route, check the rule",
      latitude: -35,
      longitude: 149,
      routeDescription:
        "Travel south to an illustrative Australian marker to finish the worksheet.",
      story:
        "Finish by separating longitude from civil time. A coordinate tells you east or west position; it does not by itself supply a legal time-zone offset. These exercises therefore stated every offset explicitly and ignored seasonal changes, rather than pretending the globe is a live clock service.",
      task: choice(
        "A new marker has only longitude. What do you still need for an exact civil-clock calculation?",
        [
          ["offset", "The applicable UTC offset and date rules"],
          ["latitude", "The latitude and hemisphere"],
          [
            "solar",
            "Longitude divided by 15, without checking time-zone rules",
          ],
        ],
        "offset",
        "Longitude describes east–west position. Exact civil time requires applicable time-zone rules; this pack avoids that dependency by providing fixed offsets.",
        ["longitude", "time"],
        "Use the clock rule, not just a geographic coordinate.",
        "route-clue",
      ),
    },
  ]),
);
