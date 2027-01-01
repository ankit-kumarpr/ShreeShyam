import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from '../components/layout/AdminLayout';
import ProtectedRoute from '../components/common/ProtectedRoute';
import Login from '../pages/Login';
import Unauthorized from '../pages/Unauthorized';

const Dashboard    = lazy(() => import('../pages/Dashboard'));
const Orders       = lazy(() => import('../pages/Orders'));
const OrderDetails = lazy(() => import('../pages/Orders/OrderDetails'));
const Customers    = lazy(() => import('../pages/Customers'));
const Reports      = lazy(() => import('../pages/Reports'));
const MyAccount    = lazy(() => import('../pages/MyAccount'));
const Categories      = lazy(() => import('../pages/Categories'));
const CategoryList    = lazy(() => import('../pages/Categories/CategoryList'));
const SubCategoryList = lazy(() => import('../pages/Categories/SubCategoryList'));
const Banners              = lazy(() => import('../pages/Banners'));
const WebsiteBanners       = lazy(() => import('../pages/Banners/WebsiteBanners'));
const ApplicationBanners   = lazy(() => import('../pages/Banners/ApplicationBanners'));
const PromotionBanners     = lazy(() => import('../pages/Banners/PromotionBanners'));
const CategoryBanners      = lazy(() => import('../pages/Banners/CategoryBanners'));
const Products             = lazy(() => import('../pages/Products'));
const ProductList          = lazy(() => import('../pages/Products/ProductList'));
const ProductForm          = lazy(() => import('../pages/Products/ProductForm'));
const ProductView          = lazy(() => import('../pages/Products/ProductView'));
const BrandList            = lazy(() => import('../pages/Brands/BrandList'));
const CouponList           = lazy(() => import('../pages/Coupons/CouponList'));
const CompanyProfile       = lazy(() => import('../pages/Company'));
const AppContent           = lazy(() => import('../pages/Content'));
const ApiKey               = lazy(() => import('../pages/ApiKey'));
const Warehouses           = lazy(() => import('../pages/Warehouses'));
const Zones                = lazy(() => import('../pages/Zones'));
const StockPage            = lazy(() => import('../pages/Stock'));
const StockEntry           = lazy(() => import('../pages/Stock/StockEntry'));
const AssignStock          = lazy(() => import('../pages/Stock/AssignStock'));
const StockReport          = lazy(() => import('../pages/Stock/StockReport'));
const WarehouseStock       = lazy(() => import('../pages/Stock/WarehouseStock'));
const SoldReport           = lazy(() => import('../pages/Stock/SoldReport'));
const StockHistory         = lazy(() => import('../pages/Stock/StockHistory'));
const Departments  = lazy(() => import('../pages/Organization/Departments'));
const Designations = lazy(() => import('../pages/Organization/Designations'));
const Staff        = lazy(() => import('../pages/Staff'));
const AddEmployee  = lazy(() => import('../pages/Staff/AddEmployee'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-48">
      <div className="w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

const S = (C: React.ComponentType) => (
  <Suspense fallback={<PageLoader />}><C /></Suspense>
);

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login"        element={<Login />} />
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="/"             element={<Navigate to="/login" replace />} />

      <Route path="/dashboard" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>

        {/* ── Everyone ── */}
        <Route index              element={S(Dashboard)} />
        <Route path="orders"      element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/pending" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/confirmed" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/processing" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/packed" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/out-for-delivery" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/delivered" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/cancelled" element={<ProtectedRoute permissions={['orders.view']}>{S(Orders)}</ProtectedRoute>} />
        <Route path="orders/:id"  element={<ProtectedRoute permissions={['orders.view']}>{S(OrderDetails)}</ProtectedRoute>} />
        <Route path="inventory"   element={<Navigate to="/dashboard" replace />} />
        <Route path="deliveries"  element={<Navigate to="/dashboard" replace />} />
        <Route path="customers"   element={<ProtectedRoute permissions={['customers.view']}>{S(Customers)}</ProtectedRoute>} />
        <Route path="account"     element={S(MyAccount)} />
        <Route path="support"     element={<Navigate to="/dashboard" replace />} />

        {/* ── ADMIN only ── */}
        <Route path="reports"  element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(Reports)}</ProtectedRoute>} />
        <Route path="settings" element={<Navigate to="/dashboard" replace />} />

        {/* ── Staff Management (ADMIN only) ── */}
        <Route path="staff" element={<ProtectedRoute role="ADMIN" permissions={['staff.view']} redirectTo="/unauthorized">{S(Staff)}</ProtectedRoute>} />
        <Route path="staff/add" element={<ProtectedRoute role="ADMIN" permissions={['staff.create']} redirectTo="/unauthorized">{S(AddEmployee)}</ProtectedRoute>} />
        <Route path="categories" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(Categories)}</ProtectedRoute>} />
        <Route path="categories/list" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(CategoryList)}</ProtectedRoute>} />
        <Route path="categories/sub"  element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(SubCategoryList)}</ProtectedRoute>} />
        <Route path="banners" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(Banners)}</ProtectedRoute>} />
        <Route path="banners/website"     element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(WebsiteBanners)}</ProtectedRoute>} />
        <Route path="banners/application" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(ApplicationBanners)}</ProtectedRoute>} />
        <Route path="banners/promotion"   element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(PromotionBanners)}</ProtectedRoute>} />
        <Route path="banners/category"    element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(CategoryBanners)}</ProtectedRoute>} />
        <Route path="products" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(Products)}</ProtectedRoute>} />
        <Route path="products/list" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(ProductList)}</ProtectedRoute>} />
        <Route path="products/new" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(ProductForm)}</ProtectedRoute>} />
        <Route path="products/brands" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(BrandList)}</ProtectedRoute>} />
        <Route path="products/:id/edit" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(ProductForm)}</ProtectedRoute>} />
        <Route path="products/:id" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(ProductView)}</ProtectedRoute>} />
        <Route path="coupons" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(CouponList)}</ProtectedRoute>} />
        <Route path="company" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(CompanyProfile)}</ProtectedRoute>} />
        <Route path="content" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(AppContent)}</ProtectedRoute>} />
        <Route path="api-key" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(ApiKey)}</ProtectedRoute>} />
        <Route path="warehouses" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(Warehouses)}</ProtectedRoute>} />
        <Route path="zones" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(Zones)}</ProtectedRoute>} />
        <Route path="stock" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(StockPage)}</ProtectedRoute>} />
        <Route path="stock/entry" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(StockEntry)}</ProtectedRoute>} />
        <Route path="stock/assign" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(AssignStock)}</ProtectedRoute>} />
        <Route path="stock/report" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(StockReport)}</ProtectedRoute>} />
        <Route path="stock/warehouse" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(WarehouseStock)}</ProtectedRoute>} />
        <Route path="stock/sold" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(SoldReport)}</ProtectedRoute>} />
        <Route path="stock/history" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized">{S(StockHistory)}</ProtectedRoute>} />

        {/* ── Organization (ADMIN only) ── */}        <Route path="organization" element={<ProtectedRoute role="ADMIN" redirectTo="/unauthorized"><Suspense fallback={<PageLoader />}><Navigate to="departments" replace /></Suspense></ProtectedRoute>} />
        <Route
          path="organization/departments"
          element={
            <ProtectedRoute role="ADMIN" permissions={['departments.view']} redirectTo="/unauthorized">
              {S(Departments)}
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/designations"
          element={
            <ProtectedRoute role="ADMIN" permissions={['designations.view']} redirectTo="/unauthorized">
              {S(Designations)}
            </ProtectedRoute>
          }
        />

        <Route path="*" element={
          <div className="flex flex-col items-center justify-center h-64 text-subtext">
            <p className="text-6xl font-bold text-border mb-4">404</p>
            <p className="text-sm">Page not found</p>
          </div>
        } />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
