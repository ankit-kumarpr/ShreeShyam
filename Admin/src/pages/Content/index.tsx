import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import { useDebounce } from '../../hooks/useDebounce';
import {
  contentApi,
  contentError,
  type AppPage,
  type Faq,
  type FaqStatus,
  type PageSlug,
} from '../../services/contentService';

const TABS: { id: PageSlug | 'faq'; label: string }[] = [
  { id: 'faq', label: 'FAQs' },
  { id: 'about', label: 'About' },
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'refund', label: 'Refund Policy' },
  { id: 'shipping', label: 'Shipping Policy' },
  { id: 'help', label: 'Help & Support' },
];

const inputClass =
  'w-full px-3 py-2 text-sm border border-border bg-white text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-100';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

const emptyPage = (slug: PageSlug): AppPage => ({
  slug,
  title: '',
  tagline: '',
  body: '',
  mission: '',
  vision: '',
  whyChoose: '',
  supportHours: '',
  supportEmail: '',
  supportPhone: '',
});

const emptyFaq = { question: '', answer: '', sortOrder: 0, status: 'ACTIVE' as FaqStatus };

export default function AppContentPage() {
  const [tab, setTab] = useState<PageSlug | 'faq'>('faq');
  const [pages, setPages] = useState<Record<string, AppPage>>({});
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim().toLowerCase(), 300);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Faq | null>(null);
  const [faqForm, setFaqForm] = useState(emptyFaq);
  const [modalOpen, setModalOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [pageRes, faqRes] = await Promise.all([contentApi.getPages(), contentApi.getFaqs()]);
      if (!pageRes.success) throw new Error(contentError(pageRes, 'Could not load pages'));
      if (!faqRes.success) throw new Error(contentError(faqRes, 'Could not load FAQs'));
      setPages(Object.fromEntries(pageRes.data.map(page => [page.slug, page])));
      setFaqs(faqRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load content');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const page = tab === 'faq' ? null : pages[tab] ?? emptyPage(tab);
  const filteredFaqs = useMemo(() => {
    if (!debounced) return faqs;
    return faqs.filter(faq => faq.question.toLowerCase().includes(debounced) || faq.answer.toLowerCase().includes(debounced));
  }, [faqs, debounced]);

  const updatePage = (changes: Partial<AppPage>) => {
    if (tab === 'faq') return;
    setPages(prev => ({ ...prev, [tab]: { ...(prev[tab] ?? emptyPage(tab)), ...changes } }));
  };

  const savePage = async () => {
    if (tab === 'faq' || !page) return;
    setSaving(true);
    try {
      const res = await contentApi.savePage(tab, page);
      if (!res.success) throw new Error(contentError(res, 'Could not save page'));
      setPages(prev => ({ ...prev, [tab]: res.data }));
      toast.success('Page saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save page');
    } finally {
      setSaving(false);
    }
  };

  const openFaq = (faq?: Faq) => {
    setEditing(faq ?? null);
    setFaqForm(faq ? { question: faq.question, answer: faq.answer, sortOrder: faq.sortOrder, status: faq.status } : { ...emptyFaq, sortOrder: faqs.length + 1 });
    setModalOpen(true);
  };

  const saveFaq = async () => {
    setSaving(true);
    try {
      const res = editing ? await contentApi.updateFaq(editing.id, faqForm) : await contentApi.createFaq(faqForm);
      if (!res.success) throw new Error(contentError(res, 'Could not save FAQ'));
      setFaqs(prev => {
        const next = editing ? prev.map(item => (item.id === editing.id ? res.data : item)) : [...prev, res.data];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      setModalOpen(false);
      toast.success(editing ? 'FAQ updated' : 'FAQ added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save FAQ');
    } finally {
      setSaving(false);
    }
  };

  const removeFaq = async (faq: Faq) => {
    if (!window.confirm('Delete this FAQ?')) return;
    try {
      const res = await contentApi.deleteFaq(faq.id);
      if (!res.success) throw new Error(contentError(res, 'Could not delete FAQ'));
      setFaqs(prev => prev.filter(item => item.id !== faq.id));
      toast.success('FAQ deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete FAQ');
    }
  };

  return (
    <div>
      <PageHeader
        title="App Content"
        subtitle="FAQs, about, policies and help text shown in the customer app and website"
        actions={
          tab === 'faq' ? (
            <button onClick={() => openFaq()} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700">
              <Plus size={13} /> Add FAQ
            </button>
          ) : (
            <button
              onClick={savePage}
              disabled={saving || loading}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60"
            >
              <Save size={13} /> {saving ? 'Saving...' : 'Save page'}
            </button>
          )
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex gap-1 overflow-x-auto px-4 pt-3 border-b border-border">
          {TABS.map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 -mb-px ${
                tab === item.id ? 'border-primary-600 text-primary-600' : 'border-transparent text-subtext hover:text-maintext'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="p-8 text-sm text-subtext">Loading content...</p>
        ) : tab === 'faq' ? (
          <div>
            <div className="p-4 border-b border-border">
              <SearchInput value={search} onChange={setSearch} placeholder="Search FAQs" className="w-full sm:w-72" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-[#F9FCFA]">
                    {['Sr. No.', 'Question', 'Answer', 'Order', 'Status', ''].map(heading => (
                      <th key={heading} className="text-left px-3 first:px-4 py-3 font-medium text-subtext whitespace-nowrap">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredFaqs.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-10 text-subtext">No FAQs found</td></tr>
                  ) : (
                    filteredFaqs.map((faq, index) => (
                      <tr key={faq.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3 text-subtext">{index + 1}</td>
                        <td className="px-3 py-3 font-medium text-maintext">{faq.question}</td>
                        <td className="px-3 py-3 text-subtext max-w-md">{faq.answer}</td>
                        <td className="px-3 py-3 text-maintext">{faq.sortOrder}</td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${faq.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                            {faq.status}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <button onClick={() => openFaq(faq)} className="text-primary-600 hover:underline inline-flex items-center gap-1"><Pencil size={12} /> Edit</button>
                            <button onClick={() => removeFaq(faq)} className="text-red-600 hover:underline inline-flex items-center gap-1"><Trash2 size={12} /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : page ? (
          <div className="p-5 space-y-4">
            <div>
              <label className={labelClass}>Title</label>
              <input className={inputClass} value={page.title} onChange={e => updatePage({ title: e.target.value })} />
            </div>
            {tab === 'about' && (
              <>
                <div>
                  <label className={labelClass}>Tagline</label>
                  <input className={inputClass} value={page.tagline} onChange={e => updatePage({ tagline: e.target.value })} />
                </div>
                <div>
                  <label className={labelClass}>About text</label>
                  <textarea className={`${inputClass} min-h-28`} value={page.body} onChange={e => updatePage({ body: e.target.value })} />
                </div>
                <div>
                  <label className={labelClass}>Mission</label>
                  <textarea className={`${inputClass} min-h-20`} value={page.mission} onChange={e => updatePage({ mission: e.target.value })} />
                </div>
                <div>
                  <label className={labelClass}>Vision</label>
                  <textarea className={`${inputClass} min-h-20`} value={page.vision} onChange={e => updatePage({ vision: e.target.value })} />
                </div>
                <div>
                  <label className={labelClass}>Why choose us</label>
                  <textarea className={`${inputClass} min-h-20`} value={page.whyChoose} onChange={e => updatePage({ whyChoose: e.target.value })} />
                </div>
              </>
            )}
            {['terms', 'privacy', 'refund', 'shipping'].includes(tab) && (
              <div>
                <label className={labelClass}>Content</label>
                <textarea className={`${inputClass} min-h-64`} value={page.body} onChange={e => updatePage({ body: e.target.value })} />
                <p className="mt-1.5 text-xs text-subtext">Website formatting: start a line with ## for a heading or - for a bullet. Leave a blank line between paragraphs.</p>
              </div>
            )}
            {tab === 'help' && (
              <>
                <div>
                  <label className={labelClass}>Intro</label>
                  <textarea className={`${inputClass} min-h-24`} value={page.body} onChange={e => updatePage({ body: e.target.value })} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Support hours</label>
                    <input className={inputClass} value={page.supportHours} onChange={e => updatePage({ supportHours: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelClass}>Support email</label>
                    <input className={inputClass} value={page.supportEmail} onChange={e => updatePage({ supportEmail: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelClass}>Support phone</label>
                    <input className={inputClass} value={page.supportPhone} onChange={e => updatePage({ supportPhone: e.target.value })} />
                  </div>
                </div>
                <p className="text-[11px] text-subtext">Leave support email or phone blank to use the company profile contact details.</p>
              </>
            )}
          </div>
        ) : null}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit FAQ' : 'Add FAQ'}>
        <div className="space-y-3">
          <div>
            <label className={labelClass}>Question</label>
            <input className={inputClass} value={faqForm.question} onChange={e => setFaqForm(prev => ({ ...prev, question: e.target.value }))} />
          </div>
          <div>
            <label className={labelClass}>Answer</label>
            <textarea className={`${inputClass} min-h-28`} value={faqForm.answer} onChange={e => setFaqForm(prev => ({ ...prev, answer: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Order</label>
              <input type="number" className={inputClass} value={faqForm.sortOrder} onChange={e => setFaqForm(prev => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))} />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select className={inputClass} value={faqForm.status} onChange={e => setFaqForm(prev => ({ ...prev, status: e.target.value as FaqStatus }))}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setModalOpen(false)} className="px-3 py-2 text-xs border border-border rounded-lg">Cancel</button>
            <button onClick={saveFaq} disabled={saving} className="px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg disabled:opacity-60">
              {saving ? 'Saving...' : 'Save FAQ'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
