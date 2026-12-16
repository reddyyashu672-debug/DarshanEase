import * as THREE from 'three';

/**
 * Converts latitude / longitude (degrees) into 3D Cartesian coordinates
 * aligned with Three.js SphereGeometry UV mapping (u = (lng + 180)/360, v = (90 - lat)/180).
 */
export const latLngToVector3 = (lat, lng, radius = 2.0) => {
  const safeLat = Number(lat) || 0;
  const safeLng = Number(lng) || 0;
  const phi = ((90 - safeLat) * Math.PI) / 180;
  const theta = ((safeLng + 180) * Math.PI) / 180;

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return new THREE.Vector3(x, y, z);
};

/**
 * Generates elevated great-circle spline points between two coordinates on the globe.
 */
export const createGreatCircleArcPoints = (
  lat1,
  lng1,
  lat2,
  lng2,
  radius = 2.02,
  segments = 36
) => {
  const start = latLngToVector3(lat1, lng1, radius);
  const end = latLngToVector3(lat2, lng2, radius);
  const distance = start.distanceTo(end);
  const midLift = Math.min(0.85, Math.max(0.18, distance * 0.28));

  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const interpolated = new THREE.Vector3().lerpVectors(start, end, t).normalize();
    const arcHeight = radius + Math.sin(t * Math.PI) * midLift;
    points.push(interpolated.multiplyScalar(arcHeight));
  }
  return points;
};

/**
 * Curated multi-stop pilgrimage & spiritual heritage trails matched against real DB landmarks.
 */
export const PILGRIMAGE_ROUTES = [
  {
    id: 'indian-darshan',
    name: 'Sacred Indian Darshan Corridor',
    subtitle: 'Bookable Jyotirlinga, Divya Desam & Temple Trail',
    color: '#ffd670',
    stops: [
      'Shree Somnath Jyotirlinga Temple',
      'Sri Kashi Vishwanath Temple',
      'Tirumala Sri Venkateswara Temple',
      'Sri Meenakshi Sundareswarar Temple',
    ],
  },
  {
    id: 'himalayan-buddhist',
    name: 'Himalayan & South Asian Sacred Circuit',
    subtitle: 'Nepal, Bhutan & Sri Lanka Heritage Sanctuaries',
    color: '#f59e0b',
    stops: [
      'Pashupatinath Temple',
      'Boudhanath Stupa',
      "Paro Taktsang (Tiger's Nest Monastery)",
      'Sri Dalada Maligawa (Temple of the Sacred Tooth Relic)',
    ],
  },
  {
    id: 'southeast-east-asia',
    name: 'Southeast & East Asia Heritage Trail',
    subtitle: 'Cambodia, Thailand, Indonesia, Singapore, Malaysia & Japan',
    color: '#38bdf8',
    stops: [
      'Angkor Wat Temple Complex',
      'Wat Arun Ratchawararam',
      'Prambanan Temple Compounds',
      'Sri Mariamman Temple',
      'Sri Subramaniar Swamy Temple (Batu Caves)',
      'Fushimi Inari Taisha',
    ],
  },
  {
    id: 'interfaith-world',
    name: 'Global Interfaith Landmarks Route',
    subtitle: 'Cross-cultural sanctuaries across India, UAE, Europe & Australia',
    color: '#fb7185',
    stops: [
      'Sri Harmandir Sahib (Golden Temple)',
      'Sheikh Zayed Grand Mosque',
      'Great Synagogue of Rome (Tempio Maggiore)',
      'Notre-Dame Cathedral of Paris',
      'BAPS Shri Swaminarayan Akshardham (Robbinsville)',
    ],
  },
];

// Simplified continent & island polygons ([lng, lat]) for an accurate offline globe canvas map
const CONTINENT_POLYGONS = [
  // North America
  [[-168,65],[-162,70],[-140,70],[-125,71],[-95,70],[-80,62],[-65,60],[-53,47],[-67,44],[-75,35],[-81,25],[-83,29],[-90,29],[-97,26],[-96,19],[-88,21],[-84,11],[-79,9],[-85,11],[-93,15],[-105,20],[-112,28],[-117,32],[-124,42],[-130,54],[-150,60],[-166,60]],
  // Greenland
  [[-55,60],[-42,60],[-20,70],[-18,81],[-45,83],[-68,76],[-52,68]],
  // South America
  [[-79,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-14],[-41,-22],[-48,-28],[-54,-34],[-62,-40],[-67,-54],[-74,-52],[-73,-40],[-71,-30],[-70,-18],[-78,-12],[-81,-5],[-79,2]],
  // Africa
  [[-17,15],[-13,28],[-6,36],[10,37],[11,33],[25,31],[33,31],[39,20],[43,12],[51,12],[45,2],[40,-5],[40,-15],[35,-24],[28,-33],[18,-35],[15,-25],[12,-12],[9,4],[2,6],[-8,5],[-15,11]],
  // Europe + Scandinavia
  [[-9,37],[-9,43],[-2,43],[-5,48],[2,51],[8,54],[8,58],[5,62],[18,69],[29,71],[32,68],[28,60],[22,60],[19,55],[14,54],[24,42],[29,41],[24,38],[18,40],[15,38],[12,44],[6,43],[0,39],[-5,36]],
  // UK & Ireland
  [[-6,50],[-5,55],[-3,58],[0,53],[1,51]],
  // Asia + Middle East + India + SE Asia + China
  [[27,41],[35,36],[35,31],[43,13],[54,17],[60,22],[56,26],[62,25],[68,23],[73,19],[77,8],[80,13],[86,20],[91,22],[97,16],[100,13],[104,2],[104,10],[109,13],[108,21],[116,23],[122,31],[120,38],[127,36],[129,40],[135,44],[142,53],[160,60],[178,66],[160,70],[130,72],[105,76],[85,73],[68,70],[55,68],[42,67],[35,62],[38,47],[48,43],[54,42],[44,41]],
  // Sri Lanka
  [[80,9],[82,8],[81,6],[79.5,7.5]],
  // Japan
  [[130,32],[132,34],[137,35],[141,38],[145,44],[141,45],[139,39],[135,35]],
  // Indonesia / Java / Sumatra / Borneo
  [[96,5],[105,-5],[106,-7],[114,-8],[114,-7],[103,-1]],
  [[109,2],[117,5],[118,-3],[111,-3]],
  // Australia & Tasmania
  [[114,-22],[122,-17],[131,-12],[136,-12],[136,-15],[142,-11],[146,-18],[153,-27],[150,-37],[141,-38],[136,-35],[129,-32],[115,-34],[113,-27]],
  // New Zealand
  [[173,-35],[178,-38],[172,-44],[167,-46],[172,-41]],
];

/**
 * Generates an accurate stylized Earth CanvasTexture once on mount with
 * latitude/longitude graticule and continental landmass silhouettes matching DarshanEase theme.
 */
export const createSacredEarthTexture = () => {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep nocturnal ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#132238');
  oceanGrad.addColorStop(0.5, '#0f1c30');
  oceanGrad.addColorStop(1, '#181426');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold graticule lines every 30 degrees
  ctx.strokeStyle = 'rgba(212, 160, 23, 0.16)';
  ctx.lineWidth = 1;
  for (let lng = -150; lng <= 180; lng += 30) {
    const x = ((lng + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Equator accent
  ctx.strokeStyle = 'rgba(255, 214, 112, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  // Draw continents in warm sandstone / temple gold tint
  ctx.fillStyle = '#3b241c';
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 1.6;

  CONTINENT_POLYGONS.forEach((poly) => {
    ctx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const x = ((lng + 180) / 360) * width;
      const y = ((90 - lat) / 180) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};
