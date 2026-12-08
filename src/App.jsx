import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { RutaProtegida } from './components/RutaProtegida';

import { Home } from './pages/Home';
import { Catalog } from './pages/Catalog';
import { ProductDetail } from './pages/ProductDetail';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { OrderStatus } from './pages/OrderStatus';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Admin } from './pages/Admin';
import { OrdersList } from './pages/OrdersList';
import { OrderDetail } from './pages/OrderDetail';
import ReporteVentas from './pages/ReporteVentas';
import { Soporte } from './pages/Soporte';

const BannerPermisoGlobal = () => {
  const { avisoPermiso, limpiarAvisoPermiso } = useAuth();

  if (!avisoPermiso) return null;

  return (
    <div className="container mt-3">
      <div
        className="alert alert-danger d-flex justify-content-between align-items-center shadow-sm mb-0"
        role="alert"
      >
        <div>
          <strong>Acceso restringido:</strong> {avisoPermiso}
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline-danger fw-bold ms-3"
          aria-label="Cerrar"
          onClick={limpiarAvisoPermiso}
        >
          ✕
        </button>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <div className="d-flex flex-column min-vh-100">
            <Navbar />
            <BannerPermisoGlobal />
            <div className="flex-grow-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/productos" element={<Catalog />} />
                <Route path="/detalle/:id" element={<ProductDetail />} />
                <Route path="/login" element={<Login />} />
                <Route path="/registro" element={<Register />} />

                <Route
                  path="/carrito"
                  element={
                    <RutaProtegida roles={['CLIENTE', 'ADMIN']}>
                      <Cart />
                    </RutaProtegida>
                  }
                />
                <Route
                  path="/pago"
                  element={
                    <RutaProtegida roles={['CLIENTE', 'ADMIN']}>
                      <Checkout />
                    </RutaProtegida>
                  }
                />
                <Route
                  path="/estado-pedido"
                  element={
                    <RutaProtegida roles={['CLIENTE', 'ADMIN']}>
                      <OrderStatus />
                    </RutaProtegida>
                  }
                />

                <Route
                  path="/ordenes"
                  element={
                    <RutaProtegida roles={['ADMIN', 'VENDEDOR']}>
                      <OrdersList />
                    </RutaProtegida>
                  }
                />
                <Route
                  path="/ordenes/:id"
                  element={
                    <RutaProtegida roles={['ADMIN', 'VENDEDOR', 'CLIENTE']}>
                      <OrderDetail />
                    </RutaProtegida>
                  }
                />

                <Route
                  path="/admin"
                  element={
                    <RutaProtegida roles={['ADMIN']}>
                      <Admin />
                    </RutaProtegida>
                  }
                />

                <Route
                  path="/reporte-ventas"
                  element={
                    <RutaProtegida roles={['ADMIN', 'VENDEDOR']}>
                      <ReporteVentas />
                    </RutaProtegida>
                  }
                />

                                <Route
                  path="/soporte"
                  element={
                    <RutaProtegida roles={['CLIENTE', 'ADMIN', 'VENDEDOR']}>
                      <Soporte />
                    </RutaProtegida>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <Footer />
          </div>
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;