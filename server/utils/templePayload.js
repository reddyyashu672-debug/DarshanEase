const parseMaybeJson = (val, fallback) => {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return fallback;
};

const toStringArray = (val) => {
  if (Array.isArray(val)) {
    return val.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      const parsed = parseMaybeJson(trimmed, []);
      return Array.isArray(parsed)
        ? parsed.map((item) => String(item).trim()).filter(Boolean)
        : [];
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

/**
 * Normalizes JSON or multipart/form-data temple payloads and maps uploaded image paths.
 */
const buildTempleFieldsFromRequest = (body = {}, files = []) => {
  const locationRaw = parseMaybeJson(body.location, body.location || {});
  const timingsRaw = parseMaybeJson(body.timings, body.timings || {});
  const contactRaw = parseMaybeJson(body.contact, body.contact || {});
  const accessibilityRaw = parseMaybeJson(body.accessibility, body.accessibility || {});
  const privacyRaw = parseMaybeJson(body.communityPrivacy, body.communityPrivacy || {});

  const rawLat = locationRaw.latitude ?? body.latitude;
  const rawLon = locationRaw.longitude ?? body.longitude;
  const latitude =
    rawLat !== undefined && rawLat !== null && rawLat !== '' ? Number(rawLat) : null;
  const longitude =
    rawLon !== undefined && rawLon !== null && rawLon !== '' ? Number(rawLon) : null;

  const uploadedPaths = Array.isArray(files)
    ? files
        .map((file) =>
          file.cloudUrl || (file.filename ? `/uploads/temples/${file.filename}` : '')
        )
        .filter(Boolean)
    : [];

  const bodyImages = toStringArray(body.images);
  const combinedImages = [...bodyImages, ...uploadedPaths];

  const payload = {};

  if (body.name !== undefined) payload.name = String(body.name).trim();
  if (body.religion !== undefined) payload.religion = String(body.religion).trim();
  if (body.tradition !== undefined) payload.tradition = String(body.tradition).trim();
  if (body.category !== undefined) payload.category = String(body.category).trim();
  if (body.deity !== undefined) payload.deity = String(body.deity).trim();
  if (body.description !== undefined) payload.description = String(body.description).trim();
  if (body.history !== undefined) payload.history = String(body.history).trim();
  if (body.officialWebsite !== undefined) {
    payload.officialWebsite = String(body.officialWebsite).trim();
  }
  if (body.visitorGuidelines !== undefined) {
    payload.visitorGuidelines = String(body.visitorGuidelines).trim();
  }
  if (body.bookingInstructions !== undefined) {
    payload.bookingInstructions = String(body.bookingInstructions).trim();
  }
  if (body.otherServices !== undefined) {
    payload.otherServices = toStringArray(body.otherServices);
  }
  if (body.featured !== undefined) {
    payload.featured = body.featured === true || body.featured === 'true';
  }
  if (body.isActive !== undefined) {
    payload.isActive = body.isActive === true || body.isActive === 'true';
  }

  const hasLocationInput =
    body.location !== undefined ||
    body.country !== undefined ||
    body.state !== undefined ||
    body.city !== undefined ||
    body.address !== undefined ||
    body.latitude !== undefined ||
    body.longitude !== undefined;

  if (hasLocationInput) {
    payload.location = {
      country: (locationRaw.country ?? body.country ?? '').trim(),
      state: (locationRaw.state ?? body.state ?? '').trim(),
      city: (locationRaw.city ?? body.city ?? '').trim(),
      address: (locationRaw.address ?? body.address ?? '').trim(),
      pincode: (locationRaw.pincode ?? body.pincode ?? '').trim(),
      latitude: Number.isNaN(latitude) ? null : latitude,
      longitude: Number.isNaN(longitude) ? null : longitude,
    };
  }

  const hasTimingsInput =
    body.timings !== undefined ||
    body.openingTime !== undefined ||
    body.closingTime !== undefined ||
    body.weeklyHolidays !== undefined;

  if (hasTimingsInput) {
    payload.timings = {
      openingTime: (timingsRaw.openingTime ?? body.openingTime ?? '').trim(),
      closingTime: (timingsRaw.closingTime ?? body.closingTime ?? '').trim(),
      morningSlot: (timingsRaw.morningSlot ?? body.morningSlot ?? '').trim(),
      eveningSlot: (timingsRaw.eveningSlot ?? body.eveningSlot ?? '').trim(),
      openingHoursRaw: (timingsRaw.openingHoursRaw ?? body.openingHoursRaw ?? '').trim(),
      weeklyHolidays: toStringArray(
        timingsRaw.weeklyHolidays ?? body.weeklyHolidays
      ),
    };
  }

  const hasContactInput =
    body.contact !== undefined || body.phone !== undefined || body.email !== undefined;
  if (hasContactInput) {
    payload.contact = {
      phone: (contactRaw.phone ?? body.phone ?? '').trim(),
      email: (contactRaw.email ?? body.email ?? '').trim().toLowerCase(),
    };
  }

  if (body.accessibility !== undefined) {
    payload.accessibility = {
      wheelchairAccessible: Boolean(accessibilityRaw.wheelchairAccessible),
      audioGuide: Boolean(accessibilityRaw.audioGuide),
      rampsOrElevators: Boolean(accessibilityRaw.rampsOrElevators),
      parkingAvailable: Boolean(accessibilityRaw.parkingAvailable),
      notes: (accessibilityRaw.notes || '').trim(),
    };
  }

  if (body.communityPrivacy !== undefined) {
    payload.communityPrivacy = {
      isSensitiveLocation: Boolean(privacyRaw.isSensitiveLocation),
      restrictedAccess: Boolean(privacyRaw.restrictedAccess),
      privacyNotice: (privacyRaw.privacyNotice || '').trim(),
    };
  }

  if (body.images !== undefined || uploadedPaths.length > 0) {
    payload.images = combinedImages;
  }

  return payload;
};

module.exports = {
  buildTempleFieldsFromRequest,
  toStringArray,
};
