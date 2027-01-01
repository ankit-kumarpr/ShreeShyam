import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import type { CatalogImage } from '../../services/productService';
import { prepareUploadImage } from '../../utils/compressImage';

const MAX_IMAGES = 10;

function NewImage({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <Thumb src={src} onRemove={onRemove} isNew />;
}

function Thumb({ src, onRemove, isNew }: { src: string; onRemove: () => void; isNew?: boolean }) {
  return (
    <div className="relative w-20 h-20 flex-shrink-0">
      {src
        ? <img src={src} alt="Variant" className="w-20 h-20 rounded-xl object-cover border border-border bg-white" />
        : <div className="w-20 h-20 rounded-xl bg-gray-100" />}
      {isNew && (
        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-primary-600 text-white text-[9px] font-semibold">New</span>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove image"
        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow"
      >
        <X size={11} />
      </button>
    </div>
  );
}

interface Props {
  images: CatalogImage[];
  newImages: File[];
  onAdd: (files: File[]) => void;
  onRemoveSaved: (image: CatalogImage) => void;
  onRemoveNew: (file: File) => void;
}

export default function VariantImages({ images, newImages, onAdd, onRemoveSaved, onRemoveNew }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const total = images.length + newImages.length;
  const remaining = MAX_IMAGES - total;

  const addFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []).filter(file => file.type.startsWith('image/'));
    if (!files.length || busy) return;
    if (remaining <= 0) { toast.error(`Maximum ${MAX_IMAGES} variant images allowed`); return; }
    if (files.length > remaining) toast.error(`Only ${remaining} more image${remaining === 1 ? '' : 's'} can be added`);
    setBusy(true);
    const next: File[] = [];
    for (const file of files.slice(0, remaining)) {
      try { next.push(await prepareUploadImage(file, 1200)); }
      catch (err) { toast.error(err instanceof Error ? err.message : 'Invalid image'); }
    }
    setBusy(false);
    if (next.length) onAdd(next);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-maintext">
          Variant Images <span className="font-normal text-subtext">(optional)</span>
        </span>
        <span className="text-[11px] text-subtext">{total}/{MAX_IMAGES}</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={e => { addFiles(e.target.files); e.target.value = ''; }}
      />
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={`rounded-xl border-2 border-dashed p-3 transition-colors ${dragging ? 'border-primary-500 bg-primary-50' : 'border-gray-300 bg-white'}`}
      >
        {total === 0 ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 py-3 text-subtext hover:text-primary-600 transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            </span>
            <span className="text-center sm:text-left">
              <span className="block text-xs font-medium text-maintext">
                {busy ? 'Preparing images...' : 'Click to upload or drag images here'}
              </span>
              <span className="block text-[11px] text-subtext mt-0.5">JPG, PNG, WebP · Max 2 MB each · up to {MAX_IMAGES} images</span>
            </span>
          </button>
        ) : (
          <div className="flex flex-wrap gap-3">
            {images.map(img => (
              <Thumb
                key={img._id ?? img.url}
                src={img.url}
                onRemove={() => onRemoveSaved(img)}
              />
            ))}
            {newImages.map((file, index) => (
              <NewImage
                key={`${file.name}-${file.lastModified}-${index}`}
                file={file}
                onRemove={() => onRemoveNew(file)}
              />
            ))}
            {remaining > 0 && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
                className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 hover:border-primary-400 flex flex-col items-center justify-center gap-1 text-subtext hover:text-primary-600 transition-colors"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                <span className="text-[10px]">Add more</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
