const rawUploadsBase = (
  import.meta.env.VITE_UPLOADS_BASE_URL ??
  (import.meta.env.PROD ? 'https://darshanease-g9x5.onrender.com' : '')
)
  .trim()
  .replace(/\/+$/, '');
const UPLOADS_BASE_URL = rawUploadsBase.endsWith('/uploads')
  ? rawUploadsBase.slice(0, -'/uploads'.length)
  : rawUploadsBase;

/**
 * Formats numbers in Indian Rupees (INR).
 */
export const formatCurrency = (amount) => {
  const numeric = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numeric);
};

/**
 * Formats an ISO date string into a readable date.
 */
export const formatDate = (dateValue, locale = 'en-IN') => {
  if (!dateValue) return 'N/A';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleDateString(locale || 'en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

/**
 * Resolves a stored image path (e.g. /uploads/temples/...) against the backend URL.
 */
export const resolveImageUrl = (imagePath) => {
  if (!imagePath) {
    return '/favicon.svg';
  }
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return `${UPLOADS_BASE_URL}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
};

/**
 * Returns today's date formatted as YYYY-MM-DD for HTML date inputs.
 */
export const getTodayInputDate = () => {
  return new Date().toISOString().split('T')[0];
};
