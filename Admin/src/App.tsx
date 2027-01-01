import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AdminProvider } from './context/AdminContext';
import { OrderCountsProvider } from './context/OrderCountsContext';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AdminProvider>
          <OrderCountsProvider>
            <AppRoutes />
          </OrderCountsProvider>
        </AdminProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
