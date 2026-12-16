const { Temple, DarshanService, Booking } = require('../models');
const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');

const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_HISTORY_MESSAGES = 8;
const MAX_MESSAGE_CHARS = 1000;
const REQUEST_TIMEOUT_MS = 20000;

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'about',
  'tell',
  'plan',
  'show',
  'help',
  'please',
  'what',
  'where',
  'when',
  'which',
  'best',
  'near',
  'trip',
  'tour',
  'visit',
  'place',
  'places',
  'temple',
  'temples',
  'sacred',
  'religious',
  'booking',
  'bookings',
  'darshan',
  'route',
  'routes',
  'travel',
  'festival',
  'festivals',
  'pilgrimage',
  'recommend',
  'suggest',
  'upcoming',
]);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Extracts concise search keywords from the latest user prompt for database grounding.
 */
const extractQueryTokens = (text) => {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return [...new Set(words)].slice(0, 5);
};

/**
 * Safely returns frontend-safe AI status metadata (never exposes API keys).
 */
const getAiStatus = () => ({
  configured: Boolean(env.openrouterApiKey),
  model: env.openrouterModel,
  fallbackModel: env.openrouterFallbackModel,
  maxInputChars: MAX_MESSAGE_CHARS,
  maxTokens: env.openrouterMaxTokens,
});

/**
 * Gathers verified DarshanEase MongoDB context (sacred places, verified fee tiers,
 * and authenticated devotee's own bookings) to prevent hallucinated pricing or schedules.
 */
const buildGroundedDatabaseContext = async (latestUserText, user) => {
  const tokens = extractQueryTokens(latestUserText);

  let matchedTemples = [];
  if (tokens.length > 0) {
    const tokenPatterns = tokens.map((t) => new RegExp(escapeRegex(t), 'i'));
    matchedTemples = await Temple.find({
      isActive: true,
      verificationStatus: 'verified',
      $or: [
        { name: { $in: tokenPatterns } },
        { religion: { $in: tokenPatterns } },
        { category: { $in: tokenPatterns } },
        { deity: { $in: tokenPatterns } },
        { 'location.city': { $in: tokenPatterns } },
        { 'location.state': { $in: tokenPatterns } },
        { 'location.country': { $in: tokenPatterns } },
      ],
    })
      .select(
        'name religion category deity location timings darshanAvailability normalDarshanPrice vipDarshanPrice otherServices bookingInstructions'
      )
      .sort({ featured: -1, darshanAvailability: -1 })
      .limit(6)
      .lean();
  }

  if (matchedTemples.length === 0) {
    matchedTemples = await Temple.find({
      isActive: true,
      verificationStatus: 'verified',
    })
      .select(
        'name religion category deity location timings darshanAvailability normalDarshanPrice vipDarshanPrice otherServices'
      )
      .sort({ darshanAvailability: -1, featured: -1 })
      .limit(6)
      .lean();
  }

  const templeIds = matchedTemples.map((t) => t._id);
  const services =
    templeIds.length > 0
      ? await DarshanService.find({ temple: { $in: templeIds }, isActive: true })
          .select('temple name type price currency convenienceFeePercent durationMinutes availableSlots')
          .lean()
      : [];

  const servicesByTemple = new Map();
  for (const svc of services) {
    const key = svc.temple.toString();
    if (!servicesByTemple.has(key)) servicesByTemple.set(key, []);
    servicesByTemple.get(key).push({
      name: svc.name,
      type: svc.type,
      feeMode: Number(svc.price) === 0 ? 'Free (No payment required)' : 'Paid (Razorpay Test Mode)',
      ticketPriceInr: Number(svc.price) || 0,
      convenienceFeePercent: Number(svc.price) === 0 ? 0 : Number(svc.convenienceFeePercent ?? 5),
      durationMinutes: svc.durationMinutes,
    });
  }

  const religionsSupported = await Temple.distinct('religion', {
    isActive: true,
    verificationStatus: 'verified',
  });

  const directorySnapshot = matchedTemples.map((t) => ({
    name: t.name,
    religion: t.religion,
    category: t.category,
    deity: t.deity || undefined,
    location: [t.location?.city, t.location?.state, t.location?.country].filter(Boolean).join(', '),
    timings: [t.timings?.openingTime, t.timings?.closingTime].filter(Boolean).join(' - '),
    onlineBookingEnabled: Boolean(t.darshanAvailability),
    verifiedPasses: servicesByTemple.get(t._id.toString()) || [],
  }));

  let userBookingsSnapshot = null;
  if (user?._id) {
    const bookings = await Booking.find({ devotee: user._id })
      .populate('temple', 'name location.city location.country')
      .select(
        'bookingCode darshanType darshanDate timeSlot ticketQuantity totalAmount isFreeBooking bookingType status payment.paymentStatus payment.methodLabel'
      )
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    userBookingsSnapshot = bookings.map((b) => ({
      bookingCode: b.bookingCode,
      templeName: b.temple?.name,
      location: [b.temple?.location?.city, b.temple?.location?.country].filter(Boolean).join(', '),
      darshanType: b.darshanType,
      darshanDate: b.darshanDate ? new Date(b.darshanDate).toISOString().split('T')[0] : null,
      timeSlot: b.timeSlot,
      tickets: b.ticketQuantity,
      bookingMode: b.isFreeBooking ? 'Free' : 'Paid',
      totalAmountInr: b.totalAmount,
      status: b.status,
      paymentStatus: b.payment?.paymentStatus,
      paymentMethod: b.payment?.methodLabel || undefined,
    }));
  }

  return {
    religionsSupported,
    sacredPlaces: directorySnapshot,
    userAuthenticated: Boolean(user?._id),
    userName: user?.name || undefined,
    userRecentBookings: userBookingsSnapshot,
  };
};

/**
 * Builds OpenRouter-ready message list enforcing bounded context length and system instructions.
 */
const buildSystemInstruction = (contextData) =>
  [
    'You are the DarshanEase AI Assistant, a serene, respectful, multilingual spiritual journey and booking guide.',
    'Respond naturally in the exact language used by the user (supports Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, English, and global languages).',
    'Capabilities: pilgrimage itinerary planning, recommending sacred places across all faiths (Hinduism, Christianity, Islam, Sikhism, Buddhism, Jainism, Judaism, Shinto, Taoism, Indigenous & Traditional), explaining sacred place history/etiquette, suggesting practical travel routes, sharing general major religious festival awareness, and guiding users on DarshanEase booking/QR/PDF/Free-vs-Paid checkout.',
    'Strict truthfulness rules:',
    '1. For DarshanEase directory availability, exact ticket fees, and user bookings, rely ONLY on the DARSHANEASE_VERIFIED_CONTEXT JSON below. Never invent prices, fake confirmation codes, or claim hidden charges.',
    '2. If a place has verifiedPasses with ticketPriceInr=0, clearly state that official entry is Free with zero booking fees.',
    '3. If a place has Paid passes, mention exact INR ticket prices and note payments run securely via Razorpay Test Mode (UPI/PhonePe/GPay, Cards, Netbanking, Wallets), with QR & PDF passes generated after verification.',
    '4. If the user asks about their personal bookings and userAuthenticated is false, politely invite them to sign in to view personal bookings.',
    '5. When discussing festivals or transit schedules outside verified directory data, note concisely that travelers should verify exact annual dates/timings with official local authorities.',
    'Keep responses concise, structured with bullet points when helpful, and free of markdown tables if simple bullets read cleaner in chat.',
    `DARSHANEASE_VERIFIED_CONTEXT=${JSON.stringify(contextData)}`,
  ].join('\n');

/**
 * Extracts text safely from OpenRouter chat completion response choices.
 */
const extractAssistantText = (data) => {
  const rawContent = data?.choices?.[0]?.message?.content;
  if (typeof rawContent === 'string') {
    return rawContent.trim();
  }
  if (Array.isArray(rawContent)) {
    return rawContent
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('')
      .trim();
  }
  return '';
};

/**
 * Executes a single sanitized request to OpenRouter with strict timeout & zero secret leakage.
 */
const invokeOpenRouterModel = async ({ model, messages, maxTokens, inlineSystem = false }) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let preparedMessages = messages;
  if (inlineSystem && messages[0]?.role === 'system') {
    const sysText = messages[0].content;
    const rest = messages.slice(1);
    const firstUserIdx = rest.findIndex((m) => m.role === 'user');
    if (firstUserIdx >= 0) {
      preparedMessages = rest.map((m, idx) =>
        idx === firstUserIdx
          ? { role: 'user', content: `[Instructions]\n${sysText}\n\n[User Request]\n${m.content}` }
          : m
      );
    }
  }

  try {
    const res = await fetch(OPENROUTER_CHAT_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openrouterApiKey}`,
        'HTTP-Referer': env.clientUrl.split(',')[0].trim() || 'http://localhost:5173',
        'X-Title': 'DarshanEase',
      },
      body: JSON.stringify({
        model,
        messages: preparedMessages,
        max_tokens: maxTokens,
        temperature: 0.5,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const upstreamStatus = res.status;
      const err = new Error(data?.error?.message || `OpenRouter HTTP ${upstreamStatus}`);
      err.upstreamStatus = upstreamStatus;
      throw err;
    }

    const reply = extractAssistantText(data);
    if (!reply) {
      const emptyErr = new Error('OpenRouter returned an empty completion');
      emptyErr.upstreamStatus = 502;
      throw emptyErr;
    }

    return {
      reply,
      modelUsed: data.model || model,
      usage: data.usage
        ? {
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          }
        : undefined,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('AI service request timed out.');
      timeoutErr.upstreamStatus = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Generates a grounded multilingual AI reply via OpenRouter free models.
 */
const generateAssistantReply = async ({ message, messages, user = null }) => {
  if (!env.openrouterApiKey) {
    throw new ApiError(
      503,
      'AI Assistant service is not configured yet on the server.'
    );
  }

  const sanitizedHistory = Array.isArray(messages)
    ? messages
        .filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m?.content === 'string')
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, MAX_MESSAGE_CHARS),
        }))
        .filter((m) => m.content.length > 0)
        .slice(-MAX_HISTORY_MESSAGES)
    : [];

  if (sanitizedHistory.length === 0 && typeof message === 'string' && message.trim()) {
    sanitizedHistory.push({
      role: 'user',
      content: message.trim().slice(0, MAX_MESSAGE_CHARS),
    });
  }

  const latestUserMsg = [...sanitizedHistory].reverse().find((m) => m.role === 'user');
  if (!latestUserMsg) {
    throw new ApiError(400, 'Please enter a message for the AI Assistant.');
  }

  const dbContext = await buildGroundedDatabaseContext(latestUserMsg.content, user);
  const systemPrompt = buildSystemInstruction(dbContext);
  const fullMessages = [{ role: 'system', content: systemPrompt }, ...sanitizedHistory];

  const modelsToTry = [
    ...new Set(
      [
        env.openrouterModel,
        env.openrouterFallbackModel,
        'google/gemma-4-26b-a4b-it:free',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
        'z-ai/glm-5.3:free',
      ].filter(Boolean)
    ),
  ];

  let lastErr = null;
  for (const model of modelsToTry) {
    try {
      const result = await invokeOpenRouterModel({
        model,
        messages: fullMessages,
        maxTokens: env.openrouterMaxTokens,
      });

      return {
        reply: result.reply,
        model: result.modelUsed,
        usage: result.usage,
        timestamp: new Date().toISOString(),
        contextPlacesCount: dbContext.sacredPlaces.length,
      };
    } catch (err) {
      lastErr = err;
      // Retry automatically with inline system prompt if provider rejects system role
      if (err.upstreamStatus === 400 && /system|developer instruction/i.test(err.message || '')) {
        try {
          const retried = await invokeOpenRouterModel({
            model,
            messages: fullMessages,
            maxTokens: env.openrouterMaxTokens,
            inlineSystem: true,
          });
          return {
            reply: retried.reply,
            model: retried.modelUsed,
            usage: retried.usage,
            timestamp: new Date().toISOString(),
            contextPlacesCount: dbContext.sacredPlaces.length,
          };
        } catch (inlineErr) {
          lastErr = inlineErr;
        }
      }

      // Stop retrying on invalid key/auth failures
      if (err.upstreamStatus === 401 || err.upstreamStatus === 403) {
        break;
      }
    }
  }

  // Always translate upstream errors to sanitized ApiError (never expose API key or raw headers)
  const status = lastErr?.upstreamStatus;
  if (status === 401 || status === 403) {
    throw new ApiError(
      502,
      'AI provider authentication failed on the server. Please verify OPENROUTER_API_KEY configuration.'
    );
  }
  if (status === 429) {
    throw new ApiError(
      429,
      'The free AI model is currently busy due to upstream rate limits. Please wait a few seconds and try again.'
    );
  }
  if (status === 504) {
    throw new ApiError(
      504,
      'The AI service took too long to respond. Please try again.'
    );
  }

  throw new ApiError(
    502,
    'Unable to reach the AI Assistant service right now. Please try again shortly.'
  );
};

module.exports = {
  getAiStatus,
  generateAssistantReply,
  buildGroundedDatabaseContext,
};
