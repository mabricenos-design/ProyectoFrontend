import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import '@testing-library/jest-dom';

import App from './App';
import { AuthProvider, tokenEstaExpirado } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Navbar } from './components/Navbar';
import { RutaProtegida } from './components/RutaProtegida';
import { Login } from './pages/Login';
import { Catalog } from './pages/Catalog';
import { Cart } from './pages/Cart';
import { STORAGE_SESION_KEY } from './services/api';

import { productoService } from './services/productoService';
import { categoriaService } from './services/categoriaService';
import { authService } from './services/authService';
import { boletaService } from './services/boletaService';
import { usuarioService } from './services/usuarioService';

vi.mock('./services/productoService', () => ({
  productoService: {
    listar: vi.fn(),
    buscarPorId: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
  },
}));

vi.mock('./services/categoriaService', () => ({
  categoriaService: {
    listar: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
  },
}));

vi.mock('./services/authService', () => ({
  authService: {
    login: vi.fn(),
    registro: vi.fn(),
    refresh: vi.fn(),
  },
}));

vi.mock('./services/boletaService', () => ({
  boletaService: {
    crear: vi.fn(),
    listarMisBoletas: vi.fn(),
    listarTodas: vi.fn(),
    buscarPorId: vi.fn(),
    cambiarEstado: vi.fn(),
    devolver: vi.fn(),
    obtenerReporte: vi.fn(),
    eliminar: vi.fn(),
  },
}));

vi.mock('./services/usuarioService', () => ({
  usuarioService: {
    obtenerPerfil: vi.fn(),
    listar: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    cambiarActivo: vi.fn(),
    eliminar: vi.fn(),
  },
}));

function crearJwtMock(expSegundos, rol = 'CLIENTE') {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({ sub: 'test@modaexpress.cl', rol, exp: expSegundos })
  );
  return `${header}.${payload}.firmaMock`;
}

function guardarSesionMock(rol = 'CLIENTE', nombre = 'Usuario Test') {
  const expFuturo = Math.floor(Date.now() / 1000) + 3600;
  const token = crearJwtMock(expFuturo, rol);
  localStorage.setItem(
    STORAGE_SESION_KEY,
    JSON.stringify({
      token,
      refreshToken: token,
      usuario: {
        id: 1,
        nombre,
        correo: `${rol.toLowerCase()}@modaexpress.cl`,
        rol,
      },
    })
  );
}

const PRODUCTOS_MOCK = [
  {
    id: 'PR001',
    nombre: 'Polera básica de algodón',
    categoriaId: 1,
    categoriaNombre: 'HOMBRE',
    imagen: '/img/Polera.jpg',
    precio: 12000,
    stock: 45,
    descripcion: 'Polera de algodón',
  },
  {
    id: 'PR003',
    nombre: 'Vestido floral',
    categoriaId: 2,
    categoriaNombre: 'MUJER',
    imagen: '/img/Vestido.png',
    precio: 35000,
    stock: 20,
    descripcion: 'Vestido fresco',
  },
];

describe('Suite de Pruebas ModaExpress Frontend', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();

    productoService.listar.mockResolvedValue(PRODUCTOS_MOCK);
    categoriaService.listar.mockResolvedValue([
      { id: 1, nombre: 'HOMBRE' },
      { id: 2, nombre: 'MUJER' },
    ]);
    boletaService.listarTodas.mockResolvedValue([]);
    boletaService.listarMisBoletas.mockResolvedValue([]);
    usuarioService.listar.mockResolvedValue([]);
  });

  test('1. Renderiza la página principal y carga productos destacados desde la API', async () => {
    render(<App />);
    expect(screen.getByText(/Viste tu estilo/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Polera básica de algodón')).toBeInTheDocument();
      expect(screen.getByText('Vestido floral')).toBeInTheDocument();
    });
  });

  test('2. Navbar muestra opciones públicas cuando no hay sesión iniciada', () => {
    render(
      <AuthProvider>
        <CartProvider>
          <MemoryRouter>
            <Navbar />
          </MemoryRouter>
        </CartProvider>
      </AuthProvider>
    );

    expect(screen.getByText('Iniciar sesión')).toBeInTheDocument();
    expect(screen.getByText('Registrarse')).toBeInTheDocument();
    expect(screen.queryByText('Panel Admin')).not.toBeInTheDocument();
  });

  test('3. Navbar para rol CLIENTE muestra Estado Pedido y oculta Panel Admin', async () => {
    guardarSesionMock('CLIENTE', 'Cliente Demo');

    render(
      <AuthProvider>
        <CartProvider>
          <MemoryRouter>
            <Navbar />
          </MemoryRouter>
        </CartProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Estado Pedido')).toBeInTheDocument();
      expect(screen.getByText(/Cliente Demo/)).toBeInTheDocument();
    });
    expect(screen.queryByText('Panel Admin')).not.toBeInTheDocument();
  });

  test('4. Navbar para rol VENDEDOR muestra solo Productos y Órdenes sin Carrito', async () => {
    guardarSesionMock('VENDEDOR', 'Vendedor Tienda');

    render(
      <AuthProvider>
        <CartProvider>
          <MemoryRouter>
            <Navbar />
          </MemoryRouter>
        </CartProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Productos')).toBeInTheDocument();
      expect(screen.getByText('Órdenes')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Carrito/)).not.toBeInTheDocument();
    expect(screen.queryByText('Panel Admin')).not.toBeInTheDocument();
  });

  test('5. Navbar para rol ADMIN muestra Panel Admin y Órdenes', async () => {
    guardarSesionMock('ADMIN', 'Admin ModaExpress');

    render(
      <AuthProvider>
        <CartProvider>
          <MemoryRouter>
            <Navbar />
          </MemoryRouter>
        </CartProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Panel Admin')).toBeInTheDocument();
      expect(screen.getByText('Órdenes')).toBeInTheDocument();
    });
  });

  test('6. RutaProtegida redirige a /login cuando el usuario no está autenticado', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <div>Contenido Secreto Admin</div>
                </RutaProtegida>
              }
            />
            <Route path="/login" element={<div>Pantalla Login</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
    });
  });

  test('7. RutaProtegida muestra 403 Acceso denegado si un CLIENTE intenta entrar a /admin', async () => {
    guardarSesionMock('CLIENTE', 'Cliente Test');

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <div>Contenido Secreto Admin</div>
                </RutaProtegida>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
      expect(screen.getByText(/Acceso denegado/i)).toBeInTheDocument();
    });
  });

  test('8. RutaProtegida permite acceso cuando el usuario tiene el rol ADMIN', async () => {
    guardarSesionMock('ADMIN', 'Admin Test');

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <div>Contenido Secreto Admin</div>
                </RutaProtegida>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Contenido Secreto Admin')).toBeInTheDocument();
    });
  });

  test('9. tokenEstaExpirado detecta correctamente tokens vencidos y vigentes', () => {
    const expPasado = Math.floor(Date.now() / 1000) - 120;
    const expFuturo = Math.floor(Date.now() / 1000) + 3600;

    expect(tokenEstaExpirado(crearJwtMock(expPasado))).toBe(true);
    expect(tokenEstaExpirado(crearJwtMock(expFuturo))).toBe(false);
  });

  test('10. Login envía credenciales al servicio y guarda la sesión en localStorage', async () => {
    const expFuturo = Math.floor(Date.now() / 1000) + 3600;
    authService.login.mockResolvedValue({
      token: crearJwtMock(expFuturo, 'CLIENTE'),
      refreshToken: crearJwtMock(expFuturo + 86400, 'CLIENTE'),
      id: 3,
      nombre: 'Cliente Demo',
      correo: 'cliente@modaexpress.cl',
      rol: 'CLIENTE',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/productos" element={<div>Catálogo Destino</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'cliente@modaexpress.cl' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña/i), {
      target: { value: 'Cliente1234!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ingresar/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith('cliente@modaexpress.cl', 'Cliente1234!');
      expect(screen.getByText('Catálogo Destino')).toBeInTheDocument();
    });
  });

  test('11. Catalog filtra productos por categoría al hacer clic en el botón correspondiente', async () => {
    render(
      <MemoryRouter>
        <Catalog />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Polera básica de algodón')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'MUJER' }));

    await waitFor(() => {
      expect(productoService.listar).toHaveBeenCalledWith(2);
    });
  });

  test('12. Cart calcula subtotal, envío y total y permite eliminar productos', () => {
    localStorage.setItem(
      'carrito_compras',
      JSON.stringify([
        {
          productoId: 'PR001',
          nombre: 'Polera básica de algodón',
          imagen: '/img/Polera.jpg',
          precio: 12000,
          talla: 'M',
          cantidad: 2,
          subtotal: 24000,
        },
      ])
    );

    render(
      <CartProvider>
        <MemoryRouter>
          <Cart />
        </MemoryRouter>
      </CartProvider>
    );

    expect(screen.getByText('Polera básica de algodón')).toBeInTheDocument();
    expect(screen.getByText('$27.500')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Eliminar/i }));

    expect(screen.getByText(/Tu carrito está vacío/i)).toBeInTheDocument();
  });
});