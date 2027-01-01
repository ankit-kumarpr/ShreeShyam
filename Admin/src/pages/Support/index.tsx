import { useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import { ChevronDown, ChevronUp, Mail, Phone, MessageSquare, FileText } from 'lucide-react';

const faqs = [
  { q: 'How do I add a new product to inventory?', a: 'Go to Inventory Management page and click the "Add Product" button. Fill in the product details including name, SKU, category, stock levels, and supplier information.' },
  { q: 'How do I update an order status?', a: 'Navigate to the Orders page, find the order you want to update, and click "View". In the order detail drawer, you can select a new status from the available options.' },
  { q: 'Can I export reports to CSV?', a: 'Yes! On the Reports & Analytics page, click the "Export CSV" button to download the current report data. You can also export from the Orders page.' },
  { q: 'How do I track a delivery?', a: 'Visit the Deliveries page and click "Track" next to any delivery. You\'ll see a live tracking view with departure and destination information.' },
  { q: 'How do I reset data to defaults?', a: 'All changes are stored locally in your browser. You can clear your browser\'s localStorage or use the reset option available in account settings.' },
  { q: 'How do I configure notification preferences?', a: 'Go to Settings and click on the "Notifications" tab. You can toggle individual notification types on or off.' },
];

export default function Support() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.message) {
      toast.error('Please fill in all required fields');
      return;
    }
    setContactForm({ name: '', email: '', subject: '', message: '' });
    toast.success('Support request submitted successfully!');
  };

  return (
    <div>
      <PageHeader title="Help & Support" subtitle="We're here to help you succeed" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Contact cards */}
        <div className="space-y-4">
          {[
            { icon: Mail, title: 'Email Support', desc: 'Get help via email', contact: 'support@grocerease.com', action: 'Send Email', color: 'text-primary-600', bg: 'bg-primary-50' },
            { icon: Phone, title: 'Phone Support', desc: 'Talk to our team', contact: '+1 (800) 555-0123', action: 'Call Now', color: 'text-green-600', bg: 'bg-green-50' },
            { icon: MessageSquare, title: 'Live Chat', desc: 'Chat with support', contact: 'Available 9AM–6PM ET', action: 'Start Chat', color: 'text-purple-600', bg: 'bg-purple-50' },
            { icon: FileText, title: 'Documentation', desc: 'Browse our docs', contact: 'docs.grocerease.com', action: 'View Docs', color: 'text-orange-600', bg: 'bg-orange-50' },
          ].map(({ icon: Icon, title, desc, contact, action, color, bg }) => (
            <div key={title} className="bg-white rounded-xl border border-border shadow-card p-4">
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon size={16} className={color} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-maintext">{title}</p>
                  <p className="text-xs text-subtext">{desc}</p>
                  <p className="text-xs font-medium text-maintext mt-1">{contact}</p>
                </div>
              </div>
              <button onClick={() => toast.success(`${action} clicked!`)} className="mt-3 w-full py-1.5 text-xs font-medium text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors">
                {action}
              </button>
            </div>
          ))}
        </div>

        {/* FAQs + Contact form */}
        <div className="lg:col-span-2 space-y-5">
          {/* FAQs */}
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-4 border-b border-border pb-3">Frequently Asked Questions</h3>
            <div className="space-y-2">
              {faqs.map((faq, i) => (
                <div key={i} className="border border-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-xs font-medium text-maintext pr-2">{faq.q}</span>
                    {openFaq === i ? <ChevronUp size={14} className="text-subtext flex-shrink-0" /> : <ChevronDown size={14} className="text-subtext flex-shrink-0" />}
                  </button>
                  {openFaq === i && (
                    <div className="px-4 pb-3 border-t border-border bg-gray-50">
                      <p className="text-xs text-subtext leading-relaxed pt-3">{faq.a}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Contact form */}
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-4 border-b border-border pb-3">Contact Support</h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Your Name *', key: 'name', type: 'text' },
                { label: 'Email Address *', key: 'email', type: 'email' },
                { label: 'Subject', key: 'subject', type: 'text' },
              ].map(({ label, key, type }) => (
                <div key={key} className={key === 'subject' ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-medium text-maintext mb-1.5">{label}</label>
                  <input
                    type={type}
                    value={contactForm[key as keyof typeof contactForm]}
                    onChange={e => setContactForm(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
                  />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-maintext mb-1.5">Message *</label>
                <textarea
                  value={contactForm.message}
                  onChange={e => setContactForm(prev => ({ ...prev, message: e.target.value }))}
                  rows={4}
                  placeholder="Describe your issue or question..."
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500 resize-none"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="submit" className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
                  <MessageSquare size={13} /> Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
