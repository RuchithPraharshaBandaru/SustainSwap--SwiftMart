// src/App.jsx
import React, { useEffect, useState, lazy, Suspense } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Routes, Route } from 'react-router-dom';
import { selectTheme } from './store/slices/themeSlice';
import { checkAuth, selectIsAuthenticated } from './store/slices/authSlice'; // Added selectIsAuthenticated
import { industryCheckAuth } from './store/slices/industrySlice';
import { fetchCartItems } from './store/slices/cartSlice'; // Added fetchCartItems
import { ToastProvider } from './context/ToastContext';
import SplashScreen from './components/ui/SplashScreen';
import BackendStatusBanner from './components/ui/BackendStatusBanner';
import MainLayout from './components/layouts/MainLayout';
import HomePage from './components/pages/HomePage';
import ProductPage from './components/pages/ProductPage';
import StorePage from './components/pages/StorePage';
import CartPage from './components/pages/CartPage';
import AboutUsPage from './components/pages/AboutusPage';
import SellPage from './components/pages/SellPage';
import ProtectedRoute from './components/layouts/ProtectedRoute';
import LoginPage from './components/pages/LoginPage';
import SignupPage from './components/pages/SignupPage';
import AccountLayout from './components/layouts/AccountLayout';
import AccountPage from './components/pages/AccountPage';
import AccountAddressPage from './components/pages/AccountAddressPage';
import OrderHistoryPage from './components/pages/OrderHistoryPage';
import MyDonationsPage from './components/pages/MyDonationsPage';
import UserDashboardStats from './components/pages/UserDashboardStats';
import CheckoutPage from './components/pages/CheckoutPage';
import CheckoutSuccess from './components/pages/CheckoutSuccess';
import CheckoutCancel from './components/pages/CheckoutCancel';
import BlogsPage from './components/pages/BlogsPage';
// Industry imports (lazy-loaded)
const IndustryLayout = lazy(() => import('./components/layouts/IndustryLayout'));
const ProtectedIndustryRoute = lazy(() => import('./components/layouts/ProtectedIndustryRoute'));
const IndustryLoginPage = lazy(() => import('./components/pages/IndustryLoginPage'));
const IndustrySignupPage = lazy(() => import('./components/pages/IndustrySignupPage'));
const IndustryHomePage = lazy(() => import('./components/pages/IndustryHomePage'));
const IndustryDashboardPage = lazy(() => import('./components/pages/IndustryDashboardPage'));
const IndustryInventoryPage = lazy(() => import('./components/pages/IndustryInventoryPage'));
const IndustryCartPage = lazy(() => import('./components/pages/IndustryCartPage'));
const IndustryCheckoutPage = lazy(() => import('./components/pages/IndustryCheckoutPage'));
const IndustryProfilePage = lazy(() => import('./components/pages/IndustryProfilePage'));

// Seller imports (lazy-loaded)
const SellerLayout = lazy(() => import('./components/layouts/SellerLayout').then(m => ({ default: m.SellerLayout })));
const SellerLoginPage = lazy(() => import('./components/pages/SellerLoginPage').then(m => ({ default: m.SellerLoginPage })));
const SellerSignupPage = lazy(() => import('./components/pages/SellerSignupPage').then(m => ({ default: m.SellerSignupPage })));
const SellerDashboardPage = lazy(() => import('./components/pages/SellerDashboardPage').then(m => ({ default: m.SellerDashboardPage })));
const SellerProductsPage = lazy(() => import('./components/pages/SellerProductsPage').then(m => ({ default: m.SellerProductsPage })));
const SellerCreateProductPage = lazy(() => import('./components/pages/SellerCreateProductPage').then(m => ({ default: m.SellerCreateProductPage })));
const SellerEditProductPage = lazy(() => import('./components/pages/SellerEditProductPage').then(m => ({ default: m.SellerEditProductPage })));
const SellerOrdersPage = lazy(() => import('./components/pages/SellerOrdersPage').then(m => ({ default: m.SellerOrdersPage })));
const SellerProfilePage = lazy(() => import('./components/pages/SellerProfilePage').then(m => ({ default: m.SellerProfilePage })));

// Admin imports (lazy-loaded)
const AdminLayout = lazy(() => import('./components/layouts/AdminLayout'));
const AdminProtectedRoute = lazy(() => import('./components/layouts/AdminProtectedRoute'));
const AdminLoginPage = lazy(() => import('./components/pages/admin/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./components/pages/admin/AdminDashboardPage'));
const AdminBlogsPage = lazy(() => import('./components/pages/admin/BlogsPage'));
const BlogCreatePage = lazy(() => import('./components/pages/admin/BlogCreatePage'));
const CustomersPage = lazy(() => import('./components/pages/admin/CustomersPage'));
const ProductsPage = lazy(() => import('./components/pages/admin/ProductsPage'));
const ProductAnalyticsPage = lazy(() => import('./components/pages/admin/ProductAnalyticsPage'));
const UserPurchaseAnalyticsPage = lazy(() => import('./components/pages/admin/UserPurchaseAnalyticsPage'));
const PerformanceRankingsPage = lazy(() => import('./components/pages/admin/PerformanceRankingsPage'));
const SellersPage = lazy(() => import('./components/pages/admin/SellersPage'));
const VendorsPage = lazy(() => import('./components/pages/admin/VendorsPage'));
const IndustriesPage = lazy(() => import('./components/pages/admin/IndustriesPage'));
const OrdersPage = lazy(() => import('./components/pages/admin/OrdersPage'));
const OrderUserPage = lazy(() => import('./components/pages/admin/OrderUserPage'));
const SellProductsPage = lazy(() => import('./components/pages/admin/SellProductsPage'));
const ManagersPage = lazy(() => import('./components/pages/admin/ManagersPage'));
const DeliveryPage = lazy(() => import('./components/pages/admin/DeliveryPage'));
const AnalyticsPage = lazy(() => import('./components/pages/admin/AnalyticsPage'));
import AuthChoicePage from './components/pages/AuthChoicePage';

// Rider Imports (lazy-loaded)
const RiderLayout = lazy(() => import('./components/layouts/RiderLayout'));
const RiderProtectedRoute = lazy(() => import('./components/layouts/RiderProtectedRoute'));
const RiderDashboardPage = lazy(() => import('./components/pages/rider/RiderDashboardPage'));
const RiderHistoryPage = lazy(() => import('./components/pages/rider/RiderHistoryPage'));
const RiderEarningsPage = lazy(() => import('./components/pages/rider/RiderEarningsPage'));
const RiderProfilePage = lazy(() => import('./components/pages/rider/RiderProfilePage'));

// Admin Rider Imports (lazy-loaded)
const RidersPage = lazy(() => import('./components/pages/admin/RidersPage'));
const DispatchPage = lazy(() => import('./components/pages/admin/DispatchPage'));
const PayoutsPage = lazy(() => import('./components/pages/admin/PayoutsPage'));

function App() {
    const dispatch = useDispatch();
    const theme = useSelector(selectTheme);
    const isAuthenticated = useSelector(selectIsAuthenticated);
    const [showSplash, setShowSplash] = useState(true);

    useEffect(() => {
        dispatch(checkAuth());
        dispatch(industryCheckAuth());
        // For rider, we might want to check auth on mount too if token is persisted
    }, [dispatch]);

    useEffect(() => {
        if (isAuthenticated) {
            dispatch(fetchCartItems());
        }
    }, [dispatch, isAuthenticated]);

    useEffect(() => {
        const root = document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
    }, [theme]);

    return (
        <ToastProvider>
            <BackendStatusBanner
                onReady={() => {
                    dispatch(checkAuth());
                    dispatch(industryCheckAuth());
                }}
            />
            {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-500" /></div>}>
            <Routes>
                {/* --- Rider Routes --- */}
                <Route element={<RiderProtectedRoute />}>
                    <Route path="/rider" element={<RiderLayout />}>
                        <Route index element={<RiderDashboardPage />} />
                        <Route path="dashboard" element={<RiderDashboardPage />} />
                        <Route path="history" element={<RiderHistoryPage />} />
                        <Route path="earnings" element={<RiderEarningsPage />} />
                        <Route path="profile" element={<RiderProfilePage />} />
                    </Route>
                </Route>

                {/* --- Industry Public Routes --- */}
                <Route path="/industry/login" element={<IndustryLoginPage />} />
                <Route path="/industry/signup" element={<IndustrySignupPage />} />

                {/* --- Protected Industry Routes --- */}
                <Route element={<ProtectedIndustryRoute />}>
                    <Route path="/industry" element={<IndustryLayout />}>
                        <Route index element={<IndustryHomePage />} />
                        <Route path="home" element={<IndustryHomePage />} />
                        <Route path="dashboard" element={<IndustryDashboardPage />} />
                        <Route path="inventory" element={<IndustryInventoryPage />} />
                        <Route path="cart" element={<IndustryCartPage />} />
                        <Route path="checkout" element={<IndustryCheckoutPage />} />
                        <Route path="profile" element={<IndustryProfilePage />} />
                    </Route>
                </Route>

                {/* --- Seller Public Routes --- */}
                <Route path="/seller/login" element={<SellerLoginPage />} />
                <Route path="/seller/signup" element={<SellerSignupPage />} />

                {/* --- Protected Seller Routes --- */}
                <Route path="/seller" element={<SellerLayout />}>
                    <Route path="dashboard" element={<SellerDashboardPage />} />
                    <Route path="products" element={<SellerProductsPage />} />
                    <Route path="products/create" element={<SellerCreateProductPage />} />
                    <Route path="products/edit/:id" element={<SellerEditProductPage />} />
                    <Route path="orders" element={<SellerOrdersPage />} />
                    <Route path="profile" element={<SellerProfilePage />} />
                </Route>

                {/* Admin Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route element={<AdminProtectedRoute />}>
                    <Route path="admin" element={<AdminLayout />}>
                        <Route index element={<AdminDashboardPage />} />
                        <Route path="dashboard" element={<AdminDashboardPage />} />
                        <Route path="product-analytics" element={<ProductAnalyticsPage />} />
                        <Route path="user-analytics" element={<UserPurchaseAnalyticsPage />} />
                        <Route path="user-analytics/:userId" element={<UserPurchaseAnalyticsPage />} />
                        <Route path="performance-rankings" element={<PerformanceRankingsPage />} />
                        <Route path="blogs" element={<AdminBlogsPage />} />
                        <Route path="blogs/create" element={<BlogCreatePage />} />
                        <Route path="customers" element={<CustomersPage />} />
                        <Route path="products" element={<ProductsPage />} />
                        <Route path="sellers" element={<SellersPage />} />
                        <Route path="vendors" element={<VendorsPage />} />
                        <Route path="industries" element={<IndustriesPage />} />
                        <Route path="orders" element={<OrdersPage />} />
                        <Route path="orders/user/:userId" element={<OrderUserPage />} />
                        <Route path="sell-products" element={<SellProductsPage />} />
                        <Route path="managers" element={<ManagersPage />} />
                        <Route path="delivery" element={<DeliveryPage />} />
                        <Route path="analytics" element={<AnalyticsPage />} />
                        <Route path="riders" element={<RidersPage />} />
                        <Route path="dispatch" element={<DispatchPage />} />
                        <Route path="payouts" element={<PayoutsPage />} />
                    </Route>
                </Route>

                {/* --- Regular App Routes with MainLayout --- */}
                <Route element={<MainLayout />}>
                    {/* --- Public Routes --- */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/store" element={<StorePage />} />
                    <Route path="/product/:id" element={<ProductPage />} />
                    <Route path="/about" element={<AboutUsPage />} />
                    <Route path="/blogs" element={<BlogsPage />} />
                    <Route path="/auth" element={<AuthChoicePage />} />

                    {/* --- Auth Routes --- */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/signup" element={<SignupPage />} />

                    {/* --- Protected Routes --- */}
                    <Route element={<ProtectedRoute />}>
                        <Route path="/cart" element={<CartPage />} />
                        <Route path="/sell" element={<SellPage />} />
                        <Route path="/checkout" element={<CheckoutPage />} />

                        <Route path="/checkout/success" element={<CheckoutSuccess />} />
                        <Route path="/checkout/cancel" element={<CheckoutCancel />} />

                        {/* --- Account & Dashboard Routes --- */}
                        <Route path="/account" element={<AccountLayout />}>
                            <Route index element={<AccountPage />} />
                            <Route path="dashboard" element={<UserDashboardStats />} />
                            <Route path="address" element={<AccountAddressPage />} />
                            <Route path="orders" element={<OrderHistoryPage />} />
                            <Route path="donations" element={<MyDonationsPage />} />
                        </Route>
                    </Route>
                </Route>
            </Routes>
            </Suspense>
        </ToastProvider>
    );
}

export default App;