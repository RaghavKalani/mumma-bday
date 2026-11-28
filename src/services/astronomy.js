import * as Astronomy from "astronomy-engine";

export const birthdayAstronomy = {
  date: "29 November 1980",
  place: "Saharanpur, Uttar Pradesh, India",
  moonPhase: "Last Quarter",
  illumination: "Approximately half illuminated",
};

// Neutral reference instant because the exact birth time is unknown.
export const VISUALIZATION_DATE = new Date("1980-11-29T12:00:00Z");

const PLANET_NAMES = [
  "Mercury",
  "Venus",
  "Earth",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
  "Pluto",
];

const COMPRESSED_RADII = {
  Mercury: 2.15,
  Venus: 3.05,
  Earth: 3.9,
  Mars: 4.75,
  Jupiter: 6.15,
  Saturn: 7.55,
  Uranus: 8.85,
  Neptune: 10.05,
  Pluto: 11.1,
};

const MEAN_HELIO_DISTANCE_AU = {
  Mercury: 0.387,
  Venus: 0.723,
  Earth: 1,
  Mars: 1.524,
  Jupiter: 5.203,
  Saturn: 9.537,
  Uranus: 19.191,
  Neptune: 30.069,
  Pluto: 39.482,
};

function toBody(name) {
  return Astronomy.Body[name];
}

export function calculateSolarSystem(date = VISUALIZATION_DATE) {
  const sunVector = Astronomy.HelioVector(Astronomy.Body.Sun, date);

  const planets = PLANET_NAMES.map((name) => {
    const body = toBody(name);
    const vector = Astronomy.HelioVector(body, date);
    const distance = Astronomy.HelioDistance(body, date);
    const baseRadius = COMPRESSED_RADII[name];
    const meanDistance = MEAN_HELIO_DISTANCE_AU[name];
    const eccentricityScale = 0.94 + 0.06 * (distance / meanDistance);
    const radius = baseRadius * eccentricityScale;
    const horizontalLength = Math.sqrt(vector.x * vector.x + vector.z * vector.z) || 1;

    return {
      name,
      distanceAu: distance,
      position: [
        (vector.x / horizontalLength) * radius,
        vector.y * 1.8,
        (vector.z / horizontalLength) * radius,
      ],
    };
  });

  const earthMoonVector = Astronomy.GeoVector(Astronomy.Body.Moon, date, true);
  const earthGeocentric = Astronomy.GeoVector(Astronomy.Body.Earth, date, true);
  const moonLength = Math.sqrt(
    earthMoonVector.x * earthMoonVector.x +
    earthMoonVector.y * earthMoonVector.y +
    earthMoonVector.z * earthMoonVector.z,
  ) || 1;

  const moonRelative = {
    x: (earthMoonVector.x - earthGeocentric.x) / moonLength,
    y: (earthMoonVector.y - earthGeocentric.y) / moonLength,
    z: (earthMoonVector.z - earthGeocentric.z) / moonLength,
  };

  const moonPhaseAngle = Astronomy.MoonPhase(date);
  const moonIllumination = Astronomy.Illumination(Astronomy.Body.Moon, date);

  return {
    sun: { position: [0, 0, 0] },
    planets,
    moonRelative,
    moonPhaseAngle,
    moonPhaseFraction: moonIllumination.phase_fraction,
  };
}
