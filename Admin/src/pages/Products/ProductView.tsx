import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Image, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../../services/productService';
import type { NamedRef, Product } from '../../services/productService';
import PageHeader from '../../components/layout/PageHeader';
import { formatDate } from '../../utils/formatters';

const rupee = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function nameOf(value: NamedRef | string | null | undefined) {
  if (!value) return '—';
  return typeof value === 'object' ? value.name : value;
}

function StatusBadge({ status }: { status: string }) {
  const cls = status === 'ACTIVE' ? 'bg-green-100 text-green-700'
    : status === 'DRAFT' ? 'bg-yellow-100 text-yellow-700'
    : 'bg-gray-100 text-gray-600';
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>{status}</span>;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-subtext mb-1">{label}</p>
      <p className="text-sm font-medium text-maintext">{value}</p>
    </div>
  );
}

export default function ProductView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    productApi.getById(id).then(r => {
      if (!r.success) {
        toast.error(r.message ?? 'Product not found');
        navigate('/dashboard/products/list');
        return;
      }
      setProduct(r.data);
      const primary = r.data.images?.find(img => img.isPrimary)?.url ?? r.data.images?.[0]?.url ?? r.data.primaryImage ?? '';
      setActiveImage(primary);
    }).catch(() => toast.error('Failed to load product'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) {
    return <div className="flex items-center justify-center h-48"><div className="w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!product) return null;

  return (
    <div>
      <PageHeader
        title={product.name}
        subtitle="Product details, variants, pricing and stock"
        actions={
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/dashboard/products/list')} className="flex items-center gap-1.5 px-3 py-2 text-xs border border-gray-400 rounded-lg hover:bg-gray-50">
              <ArrowLeft size={13} /> Back
            </button>
            <button onClick={() => navigate(`/dashboard/products/${product._id}/edit`)} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700">
              <Pencil size={13} /> Edit
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-3">
          <div className="w-full aspect-square rounded-xl border border-gray-300 bg-gray-50 overflow-hidden flex items-center justify-center">
            {activeImage
              ? <img src={activeImage} alt={product.name} className="w-full h-full object-cover" />
              : <Image size={28} className="text-subtext" />}
          </div>
          {product.images?.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {product.images.map(img => (
                <button
                  key={img._id ?? img.url}
                  type="button"
                  onClick={() => setActiveImage(img.url)}
                  className={`rounded-lg overflow-hidden border ${activeImage === img.url ? 'border-primary-500' : 'border-gray-300'}`}
                >
                  <img src={img.url} alt="" className="w-full h-16 object-cover" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-2 bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={product.status} />
            <span className="inline-flex px-2 py-0.5 rounded bg-primary-50 text-primary-600 text-[10px] font-semibold">{product.productType}</span>
            {product.isFeatured && <span className="inline-flex px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">Featured</span>}
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${product.visibility?.website ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>Website</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${product.visibility?.app ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-400'}`}>App</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Info label="Category" value={nameOf(product.category)} />
            <Info label="Subcategory" value={nameOf(product.subCategory)} />
            <Info label="Brand" value={nameOf(product.brand)} />
            <Info label="Created" value={formatDate(product.createdAt)} />
            <Info label="Price" value={product.minPrice === product.maxPrice ? rupee(product.minPrice) : `${rupee(product.minPrice)} – ${rupee(product.maxPrice)}`} />
            <Info label="Stock" value={String(product.totalStock)} />
            <Info label="Variants" value={String(product.variantCount)} />
            <Info label="Sort Order" value={String(product.sortOrder ?? 0)} />
            <Info label="GST" value={`${product.gstPercent ?? 0}%`} />
          </div>

          {product.shortDescription && (
            <div>
              <p className="text-[11px] text-subtext mb-1">Short Description</p>
              <p className="text-sm text-maintext">{product.shortDescription}</p>
            </div>
          )}
          {product.description && (
            <div>
              <p className="text-[11px] text-subtext mb-1">Description</p>
              <p className="text-sm text-maintext whitespace-pre-wrap">{product.description}</p>
            </div>
          )}
          {product.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {product.tags.map(tag => (
                <span key={tag} className="px-2 py-0.5 rounded-full bg-gray-100 text-[10px] text-subtext">{tag}</span>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="mt-4 bg-white rounded-xl border border-border shadow-card">
        <div className="px-4 sm:px-5 py-3 border-b border-border">
          <h2 className="text-sm font-semibold text-maintext">Variants, Pricing & Stock</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">Variant</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">SKU</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Qty</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">MRP</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Selling Price</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Discount</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Stock</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Available</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
              </tr>
            </thead>
            <tbody>
              {(product.variants ?? []).map(variant => (
                <tr key={variant._id ?? variant.sku} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-maintext">{variant.name}</td>
                  <td className="px-3 py-3 font-mono text-subtext">{variant.sku}</td>
                  <td className="px-3 py-3 text-subtext">{variant.quantity} {variant.unit}</td>
                  <td className="px-3 py-3">{rupee(variant.mrp)}</td>
                  <td className="px-3 py-3 font-medium">{rupee(variant.sellingPrice)}</td>
                  <td className="px-3 py-3 text-subtext">{variant.discountPercent}%</td>
                  <td className="px-3 py-3">{variant.stock}</td>
                  <td className="px-3 py-3">{Math.max(0, variant.stock - variant.reservedStock)}</td>
                  <td className="px-3 py-3"><StatusBadge status={variant.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {(product.attributes?.length > 0 || product.seoTitle || product.seoDescription) && (
        <section className="mt-4 bg-white rounded-xl border border-border shadow-card p-4 sm:p-5 space-y-4">
          {product.attributes?.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-maintext mb-3">Attributes</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {product.attributes.map((attr, index) => (
                  <Info key={`${attr.name}-${index}`} label={attr.name} value={attr.value} />
                ))}
              </div>
            </div>
          )}
          {(product.seoTitle || product.seoDescription) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Info label="SEO Title" value={product.seoTitle || '—'} />
              <Info label="SEO Description" value={product.seoDescription || '—'} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
