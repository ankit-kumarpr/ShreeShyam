import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Image, Plus, Star, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../../services/productService';
import type { CatalogImage, ProductAttribute, ProductStatus, ProductType, ProductVariant, VariantUnit } from '../../services/productService';
import { categoryApi, subCategoryApi } from '../../services/categoryService';
import type { Category, SubCategory } from '../../services/categoryService';
import { brandApi } from '../../services/brandService';
import type { Brand } from '../../services/brandService';
import PageHeader from '../../components/layout/PageHeader';
import { prepareUploadImage } from '../../utils/compressImage';
import VariantImages from './VariantImages';

const UNITS: VariantUnit[] = ['G', 'KG', 'ML', 'L', 'PCS', 'PACK'];

interface GalleryItem {
  key: string;
  existing?: CatalogImage;
  file?: File;
  preview: string;
}

interface VariantForm {
  key: string;
  _id?: string;
  name: string;
  quantity: number;
  unit: VariantUnit;
  sku: string;
  barcode: string;
  mrp: number;
  sellingPrice: number;
  stock: number;
  originalStock?: number;
  reservedStock: number;
  lowStockThreshold: number;
  maxOrderQty: number;
  status: 'ACTIVE' | 'INACTIVE';
  images: CatalogImage[];
  newImages: File[];
}

const emptyVariant = (name = ''): VariantForm => ({
  key: crypto.randomUUID(),
  name,
  quantity: 1,
  unit: 'PCS',
  sku: '',
  barcode: '',
  mrp: 0,
  sellingPrice: 0,
  stock: 0,
  reservedStock: 0,
  lowStockThreshold: 5,
  maxOrderQty: 10,
  status: 'ACTIVE',
  images: [],
  newImages: [],
});

const discountOf = (mrp: number, price: number) =>
  mrp > 0 ? Math.round(((mrp - price) / mrp) * 10000) / 100 : 0;

const formatSku = (n: number) => `SSTPRO-${String(n).padStart(4, '0')}`;

const skuNumber = (sku: string) => {
  const match = sku.trim().toUpperCase().match(/^SSTPRO-(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
};

const idOf = (value: { _id: string } | string | null | undefined) =>
  !value ? '' : typeof value === 'object' ? value._id : value;

const inputClass = 'w-full h-10 px-3 text-sm border border-gray-400 bg-white text-maintext rounded-lg placeholder:text-gray-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-100';
const selectClass = inputClass;
const areaClass = 'w-full px-3 py-2 text-sm border border-gray-400 bg-white text-maintext rounded-lg placeholder:text-gray-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-100 resize-none';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const fileRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [name, setName] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [productType, setProductType] = useState<ProductType>('SIMPLE');
  const [status, setStatus] = useState<ProductStatus>('DRAFT');
  const [gstPercent, setGstPercent] = useState('0');
  const [isFeatured, setIsFeatured] = useState(false);
  const [website, setWebsite] = useState(true);
  const [app, setApp] = useState(true);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [tagsText, setTagsText] = useState('');
  const [attributes, setAttributes] = useState<ProductAttribute[]>([{ name: '', value: '' }]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [primaryKey, setPrimaryKey] = useState('');
  const [variants, setVariants] = useState<VariantForm[]>([emptyVariant()]);

  useEffect(() => {
    categoryApi.list({ limit: 100 }).then(r => { if (r.success) setCategories(r.data); }).catch(() => {});
    brandApi.list({ limit: 100 }).then(r => { if (r.success) setBrands(r.data); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (id) return;
    productApi.nextSkus(1).then(r => {
      if (!r.success) return;
      setVariants(prev => prev.map((variant, index) => index === 0 && !variant.sku ? { ...variant, sku: r.data.next } : variant));
    }).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!category) { setSubCategories([]); setSubCategory(''); return; }
    subCategoryApi.byCategory(category).then(r => { if (r.success) setSubCategories(r.data); }).catch(() => setSubCategories([]));
  }, [category]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    productApi.getById(id).then(r => {
      if (!r.success) { toast.error(r.message ?? 'Product not found'); navigate('/dashboard/products/list'); return; }
      const p = r.data;
      setName(p.name);
      setShortDescription(p.shortDescription ?? '');
      setDescription(p.description ?? '');
      setCategory(idOf(p.category));
      setSubCategory(idOf(p.subCategory));
      setBrand(idOf(p.brand));
      setProductType(p.productType);
      setStatus(p.status);
      setGstPercent(String(p.gstPercent ?? 0));
      setIsFeatured(Boolean(p.isFeatured));
      setWebsite(p.visibility?.website ?? true);
      setApp(p.visibility?.app ?? true);
      setSeoTitle(p.seoTitle ?? '');
      setSeoDescription(p.seoDescription ?? '');
      setSortOrder(p.sortOrder ?? 0);
      setTagsText((p.tags ?? []).join(', '));
      setAttributes(p.attributes?.length ? p.attributes : [{ name: '', value: '' }]);
      const images = (p.images ?? []).map((img) => ({ key: img._id ?? img.url, existing: img, preview: img.url }));
      setGallery(images);
      setPrimaryKey(images.find(i => i.existing?.isPrimary)?.key ?? images[0]?.key ?? '');
      setVariants((p.variants ?? []).map((v: ProductVariant) => ({
        key: v._id ?? crypto.randomUUID(),
        _id: v._id,
        name: v.name,
        quantity: v.quantity,
        unit: (v.unit as VariantUnit) || 'PCS',
        sku: v.sku,
        barcode: v.barcode ?? '',
        mrp: v.mrp,
        sellingPrice: v.sellingPrice,
        stock: v.stock,
        originalStock: v.stock,
        reservedStock: v.reservedStock,
        lowStockThreshold: v.lowStockThreshold,
        maxOrderQty: v.maxOrderQty,
        status: v.status,
        images: v.images ?? [],
        newImages: [],
      })));
    }).catch(() => toast.error('Failed to load product'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const tags = useMemo(() => tagsText.split(',').map(t => t.trim()).filter(Boolean), [tagsText]);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const remaining = 10 - gallery.length;
    if (remaining <= 0) { toast.error('Maximum 10 images allowed'); return; }
    const next: GalleryItem[] = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      try {
        const compressed = await prepareUploadImage(file, 1200);
        next.push({ key: crypto.randomUUID(), file: compressed, preview: URL.createObjectURL(compressed) });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Invalid image');
      }
    }
    setGallery(prev => {
      const merged = [...prev, ...next];
      if (!primaryKey && merged[0]) setPrimaryKey(merged[0].key);
      return merged;
    });
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeGalleryItem = (key: string) => {
    setGallery(prev => prev.filter(item => item.key !== key));
    if (primaryKey === key) {
      const leftover = gallery.filter(item => item.key !== key);
      setPrimaryKey(leftover[0]?.key ?? '');
    }
  };

  const moveImage = (index: number, dir: -1 | 1) => {
    setGallery(prev => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateVariant = (key: string, patch: Partial<VariantForm>) => {
    setVariants(prev => prev.map(v => v.key === key ? { ...v, ...patch } : v));
  };

  const handleTypeChange = (type: ProductType) => {
    setProductType(type);
    if (type === 'SIMPLE') setVariants(prev => [prev[0] ?? emptyVariant(name)]);
  };

  const validate = () => {
    if (!name.trim()) return 'Product name is required';
    if (!category) return 'Category is required';
    const gst = Number(gstPercent || 0);
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) return 'GST must be between 0 and 100';
    if (!gallery.length) return 'At least one product image is required';
    if (!variants.length) return 'At least one variant is required';
    if (productType === 'SIMPLE' && variants.length !== 1) return 'Simple products must have exactly one variant';
    for (const [i, v] of variants.entries()) {
      if (!v.name.trim()) return `Variant ${i + 1}: name is required`;
      if (v.sellingPrice > v.mrp) return `Variant ${i + 1}: selling price cannot exceed MRP`;
      if (v.reservedStock > v.stock) return `Variant ${i + 1}: reserved stock cannot exceed stock`;
    }
    return null;
  };

  const handleSave = async () => {
    const error = validate();
    if (error) { toast.error(error); return; }
    setSaving(true);
    try {
      const keepImages = gallery.filter(g => g.existing).map((g, index) => ({
        ...g.existing!,
        isPrimary: g.key === primaryKey,
        sortOrder: index,
      }));
      const payload = {
        name: name.trim(),
        shortDescription,
        description,
        category,
        subCategory: subCategory || undefined,
        brand: brand || undefined,
        productType,
        tags,
        attributes: attributes.filter(a => a.name.trim() && a.value.trim()),
        gstPercent: Number(gstPercent || 0),
        isFeatured,
        status,
        visibilityWebsite: website,
        visibilityApp: app,
        seoTitle,
        seoDescription,
        sortOrder,
        variants: variants.map((v, index) => ({
          _id: v._id,
          name: v.name.trim(),
          quantity: Number(v.quantity),
          unit: v.unit,
          sku: v.sku.trim().toUpperCase(),
          barcode: v.barcode.trim() || undefined,
          mrp: Number(v.mrp),
          sellingPrice: Number(v.sellingPrice),
          stock: Number(v.stock),
          originalStock: v._id ? v.originalStock : undefined,
          reservedStock: Number(v.reservedStock),
          lowStockThreshold: Number(v.lowStockThreshold),
          maxOrderQty: Number(v.maxOrderQty),
          status: v.status,
          sortOrder: index,
          images: v._id ? v.images : undefined,
        })),
        images: gallery.filter(g => g.file).map(g => g.file!),
        keepImages: isEdit ? keepImages : undefined,
      };

      const r = isEdit && id ? await productApi.update(id, payload) : await productApi.create(payload);
      if (!r.success) { toast.error(r.message ?? 'Failed to save product'); return; }

      const productId = r.data._id;
      for (const variant of variants) {
        if (!variant.newImages.length) continue;
        const saved = r.data.variants.find(sv => sv.sku === variant.sku.trim().toUpperCase())
          ?? r.data.variants[variants.indexOf(variant)];
        if (saved?._id) await productApi.addVariantImages(productId, saved._id, variant.newImages);
      }

      toast.success(isEdit ? 'Product updated' : 'Product created');
      navigate('/dashboard/products/list');
    } catch { toast.error('Failed to save product'); }
    finally { setSaving(false); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-48"><div className="w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div>;
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Product' : 'Add Product'}
        subtitle="Simple and variable products with independent variant pricing and stock"
        actions={
          <button onClick={() => navigate('/dashboard/products/list')} className="flex items-center gap-1.5 px-3 py-2 text-xs border border-border rounded-lg hover:bg-gray-50">
            <ArrowLeft size={13} /> Back
          </button>
        }
      />

      <div className="space-y-4">
        <section className="bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-semibold text-maintext">Product Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2 lg:col-span-4">
              <label className={labelClass}>Product Name *</label>
              <input value={name} onChange={e => setName(e.target.value)} className={inputClass} placeholder="e.g. Aashirvaad Atta" />
            </div>
            <div>
              <label className={labelClass}>Category *</label>
              <select value={category} onChange={e => { setCategory(e.target.value); setSubCategory(''); }} className={selectClass}>
                <option value="">Select category</option>
                {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Subcategory</label>
              <select value={subCategory} onChange={e => setSubCategory(e.target.value)} className={selectClass}>
                <option value="">None</option>
                {subCategories.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Brand</label>
              <select value={brand} onChange={e => setBrand(e.target.value)} className={selectClass}>
                <option value="">None</option>
                {brands.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Product Type *</label>
              <select value={productType} onChange={e => handleTypeChange(e.target.value as ProductType)} className={selectClass}>
                <option value="SIMPLE">Simple</option>
                <option value="VARIABLE">Variable</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Short Description</label>
              <input value={shortDescription} onChange={e => setShortDescription(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Tags</label>
              <input value={tagsText} onChange={e => setTagsText(e.target.value)} placeholder="atta, flour, staple" className={inputClass} />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className={labelClass}>Full Description</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} className={areaClass} />
            </div>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-maintext">Image Gallery</h2>
            <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-gray-50">
              <Plus size={12} /> Add images
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={e => addFiles(e.target.files)} />
          <p className="text-[11px] text-subtext">JPG, PNG, WebP · Max 2 MB each · up to 10 images · auto compressed</p>
          {gallery.length === 0 ? (
            <button type="button" onClick={() => fileRef.current?.click()} className="w-full h-28 rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center gap-1 text-subtext">
              <Image size={18} /> Upload product images
            </button>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {gallery.map((item, index) => (
                <div key={item.key} className={`relative rounded-xl border overflow-hidden ${item.key === primaryKey ? 'border-primary-500' : 'border-border'}`}>
                  <img src={item.preview} alt="" className="w-full h-24 object-cover" />
                  <div className="absolute inset-x-0 bottom-0 bg-black/50 flex items-center justify-between px-1.5 py-1">
                    <button type="button" onClick={() => setPrimaryKey(item.key)} className="text-white" title="Set primary"><Star size={12} className={item.key === primaryKey ? 'fill-yellow-300 text-yellow-300' : ''} /></button>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => moveImage(index, -1)} className="text-white text-[10px]">←</button>
                      <button type="button" onClick={() => moveImage(index, 1)} className="text-white text-[10px]">→</button>
                      <button type="button" onClick={() => removeGalleryItem(item.key)} className="text-white"><X size={12} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-maintext">Variants, Pricing & Stock</h2>
            {productType === 'VARIABLE' && (
              <button type="button" onClick={async () => {
                let next = '';
                try {
                  const r = await productApi.nextSkus(1);
                  const serverNum = r.success ? skuNumber(r.data.next) : 1;
                  const localMax = variants.reduce((max, variant) => Math.max(max, skuNumber(variant.sku)), 0);
                  next = formatSku(Math.max(serverNum, localMax + 1));
                } catch { next = formatSku(variants.reduce((max, variant) => Math.max(max, skuNumber(variant.sku)), 0) + 1); }
                setVariants(prev => [...prev, { ...emptyVariant(), sku: next }]);
              }} className="flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-gray-50">
                <Plus size={12} /> Add variant
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label htmlFor="gstPercent" className={labelClass}>GST (%)</label>
              <input
                id="gstPercent"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={gstPercent}
                onChange={e => setGstPercent(e.target.value)}
                placeholder="e.g. 5"
                className={inputClass}
              />
            </div>
            <p className="text-[11px] text-subtext lg:col-span-3 sm:pb-3">
              Applied to every variant of this product and added to the cart total. Leave 0 if no GST applies.
            </p>
          </div>
          <div className="space-y-3">
            {variants.map((v, index) => (
              <div key={v.key} className="border border-gray-300 rounded-xl p-4 space-y-4 bg-[#FCFCFD]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">Variant {index + 1}</p>
                  {productType === 'VARIABLE' && variants.length > 1 && (
                    <button type="button" onClick={() => setVariants(prev => prev.filter(item => item.key !== v.key))} className="text-red-500"><Trash2 size={13} /></button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className={labelClass}>Variant Name</label>
                    <input value={v.name} onChange={e => updateVariant(v.key, { name: e.target.value })} placeholder="e.g. 1 KG" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Quantity</label>
                    <input type="number" value={v.quantity} onChange={e => updateVariant(v.key, { quantity: Number(e.target.value) })} placeholder="Qty" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Unit</label>
                    <select value={v.unit} onChange={e => updateVariant(v.key, { unit: e.target.value as VariantUnit })} className={selectClass}>
                      {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Status</label>
                    <select value={v.status} onChange={e => updateVariant(v.key, { status: e.target.value as 'ACTIVE' | 'INACTIVE' })} className={selectClass}>
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>SKU</label>
                    <input value={v.sku || 'Auto SKU'} readOnly placeholder="SKU" className={`${inputClass} bg-gray-50 text-subtext font-mono`} />
                  </div>
                  <div>
                    <label className={labelClass}>Barcode</label>
                    <input value={v.barcode} onChange={e => updateVariant(v.key, { barcode: e.target.value })} placeholder="Optional barcode" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>MRP</label>
                    <input type="number" value={v.mrp} onChange={e => updateVariant(v.key, { mrp: Number(e.target.value) })} placeholder="MRP" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Selling Price</label>
                    <input type="number" value={v.sellingPrice} onChange={e => updateVariant(v.key, { sellingPrice: Number(e.target.value) })} placeholder="Selling price" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Total stock</label>
                    <input type="number" value={v.stock} readOnly placeholder="Stock" className={`${inputClass} bg-gray-50 text-subtext`} />
                  </div>
                  <div>
                    <label className={labelClass}>Reserved Stock</label>
                    <input type="number" value={v.reservedStock} readOnly placeholder="Reserved" className={`${inputClass} bg-gray-50 text-subtext`} />
                  </div>
                  <div>
                    <label className={labelClass}>Low Stock Alert</label>
                    <input type="number" value={v.lowStockThreshold} onChange={e => updateVariant(v.key, { lowStockThreshold: Number(e.target.value) })} placeholder="Low stock" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Max Order Qty</label>
                    <input type="number" value={v.maxOrderQty} onChange={e => updateVariant(v.key, { maxOrderQty: Number(e.target.value) })} placeholder="Max order qty" className={inputClass} />
                  </div>
                </div>
                <p className="text-[11px] text-subtext">Discount: {discountOf(v.mrp, v.sellingPrice)}% · Available: {Math.max(0, v.stock - v.reservedStock)}. Add production stock and transfer it from Stock.</p>
                <VariantImages
                  images={v.images}
                  newImages={v.newImages}
                  onAdd={files => setVariants(prev => prev.map(item => item.key === v.key ? { ...item, newImages: [...item.newImages, ...files] } : item))}
                  onRemoveSaved={img => setVariants(prev => prev.map(item => item.key === v.key ? { ...item, images: item.images.filter(i => i !== img) } : item))}
                  onRemoveNew={file => setVariants(prev => prev.map(item => item.key === v.key ? { ...item, newImages: item.newImages.filter(f => f !== file) } : item))}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-semibold text-maintext">Attributes</h2>
          {attributes.map((attr, index) => (
            <div key={index} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="lg:col-span-2">
                <label className={labelClass}>Attribute Name</label>
                <input value={attr.name} onChange={e => setAttributes(prev => prev.map((a, i) => i === index ? { ...a, name: e.target.value } : a))} placeholder="e.g. Organic" className={inputClass} />
              </div>
              <div className="lg:col-span-2">
                <label className={labelClass}>Attribute Value</label>
                <input value={attr.value} onChange={e => setAttributes(prev => prev.map((a, i) => i === index ? { ...a, value: e.target.value } : a))} placeholder="e.g. Yes" className={inputClass} />
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setAttributes(prev => [...prev, { name: '', value: '' }])} className="text-xs text-primary-600">+ Add attribute</button>
        </section>

        <section className="bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-semibold text-maintext">Publishing</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as ProductStatus)} className={selectClass}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Sort Order</label>
              <input type="number" value={sortOrder} onChange={e => setSortOrder(Number(e.target.value))} className={inputClass} />
            </div>
            <label className="flex items-center gap-2 text-xs h-10 mt-6 px-3 border border-gray-400 rounded-lg bg-white">
              <input type="checkbox" checked={isFeatured} onChange={e => setIsFeatured(e.target.checked)} /> Featured product
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="flex items-center justify-between gap-3 px-3 h-10 border border-gray-400 rounded-lg bg-white">
              <span className="text-xs font-medium">Show on Website</span>
              <input type="checkbox" checked={website} onChange={e => setWebsite(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-3 px-3 h-10 border border-gray-400 rounded-lg bg-white">
              <span className="text-xs font-medium">Show on Mobile Application</span>
              <input type="checkbox" checked={app} onChange={e => setApp(e.target.checked)} />
            </label>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>SEO Title</label>
              <input value={seoTitle} onChange={e => setSeoTitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>SEO Description</label>
              <textarea value={seoDescription} onChange={e => setSeoDescription(e.target.value)} rows={2} className={areaClass} />
            </div>
          </div>
        </section>

        <div className="flex justify-end gap-2 pb-6">
          <button onClick={() => navigate('/dashboard/products/list')} className="px-4 py-2 text-xs border border-border rounded-lg">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg font-medium disabled:opacity-60">
            {saving ? 'Saving...' : isEdit ? 'Update Product' : 'Create Product'}
          </button>
        </div>
      </div>
    </div>
  );
}
