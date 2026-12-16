const { Temple } = require('../models');
const ApiError = require('../utils/ApiError');

const OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Validates and normalizes an imported temple record without inventing missing fields.
 */
const normalizeImportedTemple = (raw, defaultSourceName = 'Curated Import') => {
  const name = typeof raw?.name === 'string' ? raw.name.trim() : '';
  const country =
    typeof raw?.location?.country === 'string'
      ? raw.location.country.trim()
      : typeof raw?.country === 'string'
        ? raw.country.trim()
        : '';

  if (!name || !country) {
    return { valid: false, reason: 'Temple name and country are required.' };
  }

  const rawLat = raw?.location?.latitude ?? raw?.latitude;
  const rawLon = raw?.location?.longitude ?? raw?.longitude;
  const latitude =
    rawLat !== undefined && rawLat !== null && rawLat !== ''
      ? Number(rawLat)
      : null;
  const longitude =
    rawLon !== undefined && rawLon !== null && rawLon !== ''
      ? Number(rawLon)
      : null;

  if (latitude !== null && (Number.isNaN(latitude) || latitude < -90 || latitude > 90)) {
    return { valid: false, reason: `Invalid latitude for ${name}.` };
  }
  if (longitude !== null && (Number.isNaN(longitude) || longitude < -180 || longitude > 180)) {
    return { valid: false, reason: `Invalid longitude for ${name}.` };
  }

  const externalId =
    raw?.source?.externalId ||
    raw?.externalId ||
    undefined;

  const doc = {
    name,
    religion: (raw?.religion || 'Hinduism').trim(),
    tradition: typeof raw?.tradition === 'string' ? raw.tradition.trim() : '',
    category: (raw?.category || 'Temple').trim(),
    deity: typeof raw?.deity === 'string' ? raw.deity.trim() : '',
    description: typeof raw?.description === 'string' ? raw.description.trim() : '',
    history: typeof raw?.history === 'string' ? raw.history.trim() : '',
    location: {
      country,
      state: (raw?.location?.state ?? raw?.state ?? '').trim(),
      city: (raw?.location?.city ?? raw?.city ?? '').trim(),
      address: (raw?.location?.address ?? raw?.address ?? '').trim(),
      pincode: (raw?.location?.pincode ?? raw?.pincode ?? '').trim(),
      latitude,
      longitude,
    },
    timings: {
      openingTime: (raw?.timings?.openingTime ?? raw?.openingTime ?? '').trim(),
      closingTime: (raw?.timings?.closingTime ?? raw?.closingTime ?? '').trim(),
      morningSlot: (raw?.timings?.morningSlot ?? '').trim(),
      eveningSlot: (raw?.timings?.eveningSlot ?? '').trim(),
      openingHoursRaw: (raw?.timings?.openingHoursRaw ?? raw?.openingHoursRaw ?? '').trim(),
      weeklyHolidays: Array.isArray(raw?.timings?.weeklyHolidays)
        ? raw.timings.weeklyHolidays
        : [],
    },
    contact: {
      phone: (raw?.contact?.phone ?? raw?.phone ?? '').trim(),
      email: (raw?.contact?.email ?? raw?.email ?? '').trim().toLowerCase(),
    },
    officialWebsite: (raw?.officialWebsite ?? raw?.website ?? '').trim(),
    images: Array.isArray(raw?.images) ? raw.images.filter(Boolean) : [],
    accessibility: {
      wheelchairAccessible: Boolean(raw?.accessibility?.wheelchairAccessible),
      audioGuide: Boolean(raw?.accessibility?.audioGuide),
      rampsOrElevators: Boolean(raw?.accessibility?.rampsOrElevators),
      parkingAvailable: Boolean(raw?.accessibility?.parkingAvailable),
      notes: typeof raw?.accessibility?.notes === 'string' ? raw.accessibility.notes.trim() : '',
    },
    visitorGuidelines:
      typeof raw?.visitorGuidelines === 'string' ? raw.visitorGuidelines.trim() : '',
    communityPrivacy: {
      isSensitiveLocation: Boolean(raw?.communityPrivacy?.isSensitiveLocation),
      restrictedAccess: Boolean(raw?.communityPrivacy?.restrictedAccess),
      privacyNotice:
        typeof raw?.communityPrivacy?.privacyNotice === 'string'
          ? raw.communityPrivacy.privacyNotice.trim()
          : '',
    },
    // Never invent online booking availability or ticket prices for imported data
    darshanAvailability: false,
    normalDarshanPrice: null,
    vipDarshanPrice: null,
    otherServices: Array.isArray(raw?.otherServices) ? raw.otherServices : [],
    bookingInstructions:
      typeof raw?.bookingInstructions === 'string' ? raw.bookingInstructions.trim() : '',
    verificationStatus: 'pending',
    source: {
      name: (raw?.source?.name || defaultSourceName).trim(),
      externalId: externalId ? String(externalId).trim() : undefined,
      url: (raw?.source?.url || '').trim(),
    },
    isActive: true,
    featured: Boolean(raw?.featured),
  };

  return { valid: true, doc };
};

/**
 * Checks whether a temple already exists in MongoDB by externalId, name+location, or nearby coordinates.
 */
const findDuplicateTemple = async (doc) => {
  if (doc.source?.externalId) {
    const byExternal = await Temple.findOne({
      'source.externalId': doc.source.externalId,
    })
      .select('_id name location')
      .lean();
    if (byExternal) return byExternal;
  }

  const nameLocationMatch = {
    name: new RegExp(`^${escapeRegex(doc.name)}$`, 'i'),
    'location.country': new RegExp(`^${escapeRegex(doc.location.country)}$`, 'i'),
  };
  if (doc.location.city) {
    nameLocationMatch['location.city'] = new RegExp(
      `^${escapeRegex(doc.location.city)}$`,
      'i'
    );
  }

  const byNameLoc = await Temple.findOne(nameLocationMatch)
    .select('_id name location')
    .lean();
  if (byNameLoc) return byNameLoc;

  if (
    typeof doc.location.latitude === 'number' &&
    typeof doc.location.longitude === 'number'
  ) {
    const delta = 0.002; // ~220 meters tolerance
    const nearby = await Temple.findOne({
      name: new RegExp(`^${escapeRegex(doc.name)}$`, 'i'),
      'location.latitude': {
        $gte: doc.location.latitude - delta,
        $lte: doc.location.latitude + delta,
      },
      'location.longitude': {
        $gte: doc.location.longitude - delta,
        $lte: doc.location.longitude + delta,
      },
    })
      .select('_id name location')
      .lean();
    if (nearby) return nearby;
  }

  return null;
};

/**
 * Imports an array of validated temple records, skipping duplicates cleanly.
 */
const importTempleDataset = async (
  records,
  { sourceName = 'Curated Dataset', markVerified = false, adminUserId = null } = {}
) => {
  if (!Array.isArray(records) || records.length === 0) {
    throw new ApiError(400, 'Please provide a non-empty array of temple records.');
  }

  const summary = {
    totalReceived: records.length,
    importedCount: 0,
    skippedDuplicateCount: 0,
    invalidCount: 0,
    importedTemples: [],
    duplicates: [],
    errors: [],
  };

  for (let i = 0; i < records.length; i += 1) {
    const normalized = normalizeImportedTemple(records[i], sourceName);
    if (!normalized.valid) {
      summary.invalidCount += 1;
      summary.errors.push({ index: i, reason: normalized.reason });
      continue;
    }

    const candidate = normalized.doc;
    const duplicate = await findDuplicateTemple(candidate);
    if (duplicate) {
      summary.skippedDuplicateCount += 1;
      summary.duplicates.push({
        index: i,
        name: candidate.name,
        existingId: duplicate._id,
      });
      continue;
    }

    if (markVerified) {
      candidate.verificationStatus = 'verified';
      candidate.verifiedBy = adminUserId || null;
      candidate.lastVerifiedAt = new Date();
    }

    const created = await Temple.create(candidate);
    summary.importedCount += 1;
    summary.importedTemples.push({
      _id: created._id,
      name: created.name,
      country: created.location.country,
      city: created.location.city,
      verificationStatus: created.verificationStatus,
    });
  }

  return summary;
};

const RELIGION_DISPLAY_MAP = {
  hindu: 'Hinduism',
  christian: 'Christianity',
  muslim: 'Islam',
  buddhist: 'Buddhism',
  jain: 'Jainism',
  sikh: 'Sikhism',
  jewish: 'Judaism',
  shinto: 'Shinto',
  taoist: 'Taoism',
  indigenous: 'Indigenous & Traditional',
  animist: 'Indigenous & Traditional',
  shamanic: 'Indigenous & Traditional',
};

const CATEGORY_DISPLAY_MAP = {
  hindu: 'Temple',
  christian: 'Church',
  muslim: 'Mosque',
  buddhist: 'Buddhist Temple',
  jain: 'Jain Temple',
  sikh: 'Gurdwara',
  jewish: 'Synagogue',
  shinto: 'Shrine',
  taoist: 'Temple',
  indigenous: 'Sacred Site',
  animist: 'Sacred Site',
  shamanic: 'Sacred Site',
};

const inferOsmCategory = (tags, relKey) => {
  const building = (tags.building || '').toLowerCase();
  if (building === 'cathedral') return 'Cathedral';
  if (building === 'church' || building === 'chapel') return 'Church';
  if (building === 'mosque') return 'Mosque';
  if (building === 'synagogue') return 'Synagogue';
  if (building === 'monastery') return 'Monastery';
  if (building === 'shrine') return 'Shrine';
  if (tags['historic'] === 'stupa' || tags['buddhist'] === 'stupa') return 'Stupa';
  return CATEGORY_DISPLAY_MAP[relKey] || 'Sacred Site';
};

/**
 * Discovers real sacred place locations from OpenStreetMap Overpass API without inventing attributes
 * and imports them as pending verification records.
 */
const discoverAndImportFromOpenStreetMap = async ({
  country,
  city = '',
  religion = 'all',
  limit = 15,
  adminUserId = null,
}) => {
  if (!country || !country.trim()) {
    throw new ApiError(400, 'Country is required for OpenStreetMap discovery.');
  }

  const safeLimit = Math.min(30, Math.max(1, Number(limit) || 15));
  const safeCountry = country.trim().replace(/"/g, '');
  const safeCity = city.trim().replace(/"/g, '');
  const safeReligion = (religion || 'all').trim().toLowerCase();

  const religionFilter =
    safeReligion === 'all'
      ? '["religion"~"hindu|christian|muslim|buddhist|jain|sikh|jewish|shinto|taoist|animist|shamanic",i]'
      : safeReligion === 'indigenous'
        ? '["religion"~"animist|shamanic|indigenous",i]'
        : `["religion"~"${safeReligion}",i]`;

  const areaQuery = safeCity
    ? `area["name"="${safeCity}"]["boundary"="administrative"]->.searchArea;`
    : `area["name:en"="${safeCountry}"]->.countryEn; area["name"="${safeCountry}"]->.countryLocal; (.countryEn; .countryLocal;)->.searchArea;`;

  const overpassQuery = `
    [out:json][timeout:20];
    ${areaQuery}
    (
      node["amenity"="place_of_worship"]${religionFilter}(area.searchArea);
      way["amenity"="place_of_worship"]${religionFilter}(area.searchArea);
    );
    out center tags ${safeLimit};
  `;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);

  let data;
  try {
    const response = await fetch(OVERPASS_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'DarshanEase-GlobalDirectory/1.0',
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        502,
        `OpenStreetMap Overpass API returned status ${response.status}.`
      );
    }

    data = await response.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      504,
      `Unable to reach OpenStreetMap Overpass API: ${err.message}`
    );
  } finally {
    clearTimeout(timer);
  }

  const elements = Array.isArray(data?.elements) ? data.elements : [];
  const mappedRecords = elements
    .map((el) => {
      const tags = el.tags || {};
      const placeName = tags['name:en'] || tags.name;
      if (!placeName) return null;

      const lat = el.lat ?? el.center?.lat ?? null;
      const lon = el.lon ?? el.center?.lon ?? null;
      const relKey = (tags.religion || safeReligion || '').toLowerCase();
      const streetParts = [tags['addr:housenumber'], tags['addr:street']]
        .filter(Boolean)
        .join(' ');

      return {
        name: placeName,
        religion: RELIGION_DISPLAY_MAP[relKey] || tags.religion || 'Other',
        tradition: tags.denomination || '',
        category: inferOsmCategory(tags, relKey),
        deity: tags.deity || '',
        description: tags.description || '',
        location: {
          country: safeCountry,
          state: tags['addr:state'] || tags['addr:province'] || '',
          city: tags['addr:city'] || tags['addr:town'] || safeCity || '',
          address: tags['addr:full'] || streetParts || '',
          pincode: tags['addr:postcode'] || '',
          latitude: lat,
          longitude: lon,
        },
        timings: {
          openingHoursRaw: tags.opening_hours || '',
        },
        contact: {
          phone: tags.phone || tags['contact:phone'] || '',
          email: tags.email || tags['contact:email'] || '',
        },
        officialWebsite: tags.website || tags['contact:website'] || '',
        accessibility: {
          wheelchairAccessible: tags.wheelchair === 'yes',
        },
        source: {
          name: 'OpenStreetMap',
          externalId: `osm:${el.type}/${el.id}`,
          url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
        },
      };
    })
    .filter(Boolean);

  if (mappedRecords.length === 0) {
    return {
      totalFetchedFromOSM: elements.length,
      totalReceived: 0,
      importedCount: 0,
      skippedDuplicateCount: 0,
      invalidCount: 0,
      importedTemples: [],
      duplicates: [],
      errors: [],
    };
  }

  const importSummary = await importTempleDataset(mappedRecords, {
    sourceName: 'OpenStreetMap',
    markVerified: false,
    adminUserId,
  });

  return {
    totalFetchedFromOSM: elements.length,
    ...importSummary,
  };
};

module.exports = {
  normalizeImportedTemple,
  findDuplicateTemple,
  importTempleDataset,
  discoverAndImportFromOpenStreetMap,
};
