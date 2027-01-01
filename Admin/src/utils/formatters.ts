export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    'In Stock': 'bg-green-100 text-green-700',
    'Low Stock': 'bg-yellow-100 text-yellow-700',
    'Needs Reordering': 'bg-red-100 text-red-700',
    'Out of Stock': 'bg-gray-100 text-gray-700',
    'Completed': 'bg-green-100 text-green-700',
    'Processing': 'bg-blue-100 text-blue-700',
    'Pending': 'bg-yellow-100 text-yellow-700',
    'Cancelled': 'bg-red-100 text-red-700',
    'Shipped': 'bg-purple-100 text-purple-700',
    'Paid': 'bg-green-100 text-green-700',
    'Unpaid': 'bg-red-100 text-red-700',
    'Refunded': 'bg-orange-100 text-orange-700',
    'Partial': 'bg-yellow-100 text-yellow-700',
    'On the way': 'bg-blue-100 text-blue-700',
    'Delivered': 'bg-green-100 text-green-700',
    'Failed': 'bg-red-100 text-red-700',
    'Confirmed': 'bg-blue-100 text-blue-700',
    'Packed': 'bg-indigo-100 text-indigo-700',
    'Out for Delivery': 'bg-purple-100 text-purple-700',
    'Active': 'bg-green-100 text-green-700',
    'Inactive': 'bg-gray-100 text-gray-600',
    'Blocked': 'bg-red-100 text-red-700',
  };
  return map[status] || 'bg-gray-100 text-gray-700';
}
