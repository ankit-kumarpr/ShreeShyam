import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Package, RefreshCw, TrendingDown } from 'lucide-react';
import { warehouseApi, type StockRow, type StockSummary } from '../../services/warehouseService';
import { useAuth } from '../../context/AuthContext';

const emptySummary: StockSummary = { productionStock: 0, warehouseStock: 0, totalStock: 0, sold: 0, returned: 0, netSold: 0 };

export default function StockLevelChart() {
  const { isAdmin } = useAuth();
  const canView = isAdmin;
  const [rows, setRows] = useState<StockRow[]>([]);
  const [summary, setSummary] = useState<StockSummary>(emptySummary);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canView) return;
    Promise.all([
      warehouseApi.stock({ page: 1, limit: 8 }),
      warehouseApi.report({ page: 1, limit: 8 }),
    ]).then(([stock, report]) => {
      if (!stock.success) throw new Error(stock.message);
      if (!report.success) throw new Error(report.message);
      setRows(stock.data);
      setSummary(report.data.summary);
      setError('');
    }).catch((err) => setError(err instanceof Error ? err.message : 'Could not load stock'));
  }, [canView]);

  const chartData = rows.map((row) => ({
    product: row.productName,
    threshold: row.lowStockThreshold,
    current: row.available,
  }));

  return (
    <div className="bg-white rounded-xl border border-border shadow-card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-maintext">Stock Level Status</h3>
      </div>
      {error ? <p className="text-xs text-red-500 mb-3">{error}</p> : null}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <Package size={13} className="text-primary-600" />
            <span className="text-xs text-subtext">Current Stock</span>
          </div>
          <p className="text-sm font-bold text-maintext">{summary.totalStock} Units</p>
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <RefreshCw size={13} className="text-green-500" />
            <span className="text-xs text-subtext">Warehouse Stock</span>
          </div>
          <p className="text-sm font-bold text-maintext">{summary.warehouseStock} Units</p>
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingDown size={13} className="text-red-400" />
            <span className="text-xs text-subtext">Net Sold</span>
          </div>
          <p className="text-sm font-bold text-maintext">{summary.netSold} Units</p>
        </div>
      </div>
      <div className="h-48">
        {chartData.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barSize={10} barCategoryGap="30%">
              <CartesianGrid strokeDasharray="3 3" stroke="#F4F8F5" vertical={false} />
              <XAxis dataKey="product" tick={{ fontSize: 10, fill: '#7A8A80' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#7A8A80' }} axisLine={false} tickLine={false} width={28} />
              <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #E3ECE6' }} cursor={{ fill: '#F4F8F5' }} />
              <Bar dataKey="threshold" name="Threshold" fill="#B4E4C6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="current" name="Available" fill="#167A45" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-xs text-subtext pt-8 text-center">{canView ? 'No stock rows to display.' : 'You do not have permission to view stock.'}</p>
        )}
      </div>
    </div>
  );
}
