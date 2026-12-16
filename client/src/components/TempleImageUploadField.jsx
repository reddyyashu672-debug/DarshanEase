import { useEffect, useMemo, useRef, useState } from 'react';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/**
 * Reusable multi-image upload input with client-side validation and live previews
 * matching the existing Bootstrap form styling.
 */
export default function TempleImageUploadField({
  id,
  label,
  files = [],
  onChange,
  maxFiles = 6,
  maxSizeMb = 5,
  helperText = '',
  labelClassName = 'form-label fw-semibold',
}) {
  const inputRef = useRef(null);
  const [validationError, setValidationError] = useState('');

  const fileArray = useMemo(() => Array.from(files || []), [files]);

  const previews = useMemo(
    () =>
      fileArray.map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}`,
        file,
        url: URL.createObjectURL(file),
        sizeLabel: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      })),
    [fileArray]
  );

  useEffect(() => {
    return () => {
      previews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [previews]);

  useEffect(() => {
    if (fileArray.length === 0 && inputRef.current) {
      inputRef.current.value = '';
    }
  }, [fileArray.length]);

  const handleSelect = (e) => {
    setValidationError('');
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const maxBytes = maxSizeMb * 1024 * 1024;
    const validPicked = [];

    for (const file of picked) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        setValidationError('Only JPG, JPEG, PNG, and WEBP images are allowed.');
        continue;
      }
      if (file.size > maxBytes) {
        setValidationError(`"${file.name}" exceeds the ${maxSizeMb} MB limit.`);
        continue;
      }
      validPicked.push(file);
    }

    const merged = [...fileArray];
    for (const file of validPicked) {
      const exists = merged.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );
      if (!exists) {
        merged.push(file);
      }
    }

    if (merged.length > maxFiles) {
      setValidationError(`Maximum ${maxFiles} images can be uploaded per submission.`);
      onChange(merged.slice(0, maxFiles));
    } else {
      onChange(merged);
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleRemove = (index) => {
    setValidationError('');
    const next = fileArray.filter((_, idx) => idx !== index);
    onChange(next);
  };

  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="form-control"
        onChange={handleSelect}
      />
      <div className="form-text small">
        {helperText ||
          `JPG, PNG, or WEBP (up to ${maxFiles} images, max ${maxSizeMb} MB each).`}
      </div>
      {validationError && (
        <div className="text-danger small mt-1" role="alert">
          {validationError}
        </div>
      )}
      {previews.length > 0 && (
        <div className="row g-2 mt-2">
          {previews.map((item, idx) => (
            <div key={item.key} className="col-6 col-sm-4 col-md-3">
              <div className="border rounded-3 p-1 bg-light position-relative h-100">
                <img
                  src={item.url}
                  alt={item.file.name}
                  className="rounded-2 w-100"
                  style={{ height: '84px', objectFit: 'cover' }}
                />
                <div className="d-flex justify-content-between align-items-center gap-1 mt-1 px-1">
                  <span
                    className="small text-truncate text-muted"
                    style={{ maxWidth: '80%' }}
                    title={`${item.file.name} (${item.sizeLabel})`}
                  >
                    {item.file.name}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger py-0 px-1"
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => handleRemove(idx)}
                  >
                    &times;
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
