import { IMAGE_MANIFEST } from '../generated/imageManifest.ts';
import photoVersions from '../generated/photoVersions.json';

const photos: Record<string, { revision: string; full: boolean }> = photoVersions;

export interface ResponsiveImageProps {
  src: string;
  alt: string;
  sizes: string;
  variant?: 'responsive' | 'thumb';
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  decoding?: 'sync' | 'async' | 'auto';
  className?: string;
  pictureClassName?: string;
  draggable?: boolean;
}

export function ResponsiveImage({
  src,
  alt,
  sizes,
  variant = 'responsive',
  width,
  height,
  loading = 'lazy',
  fetchPriority,
  decoding = 'async',
  className,
  pictureClassName,
  draggable,
}: ResponsiveImageProps) {
  const entry = IMAGE_MANIFEST[src];

  if (!entry) {
    return (
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        className={className}
        draggable={draggable}
      />
    );
  }

  const thumb = variant === 'thumb' && !!entry.thumbWidths?.length;
  const widths = thumb ? entry.thumbWidths! : entry.widths;
  const photo = photos[src];
  const version = photo ? '?v=' + photo.revision : '';
  const candidate = (w: number, ext: string) =>
    `/images/opt/${entry.slug}/${thumb ? 'thumb-' : 'w'}${w}.${ext}${version}`;
  function buildSrcSet(ext: 'avif' | 'webp') {
    const sources = widths.map(w => `${candidate(w, ext)} ${w}w`);
    if (!thumb && entry.width > widths[widths.length - 1]) {
      // Preserve the original print artwork at maximum zoom.
      const full = ext === 'avif' && photo?.full ? candidate(entry.width, ext) : src;
      sources.push(`${full} ${entry.width}w`);
    }
    return sources.join(', ');
  }

  return (
    <picture className={pictureClassName}>
      {entry.hasAvif ? (
        <source
          type="image/avif"
          srcSet={buildSrcSet('avif')}
          sizes={sizes}
        />
      ) : null}
      <source
        type="image/webp"
        srcSet={buildSrcSet('webp')}
        sizes={sizes}
      />
      <img
        src={thumb ? candidate(widths[0], 'jpg') : src}
        alt={alt}
        width={width ?? (thumb ? 52 : entry.width)}
        height={height ?? (thumb ? 52 : entry.height)}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        className={className}
        draggable={draggable}
      />
    </picture>
  );
}
