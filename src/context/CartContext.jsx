import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(null);
const STORAGE_CARRITO_KEY = 'carrito_compras';

export const CartProvider = ({ children }) => {
  const [carrito, setCarrito] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_CARRITO_KEY);
      return guardado ? JSON.parse(guardado) : [];
    } catch {
      localStorage.removeItem(STORAGE_CARRITO_KEY);
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_CARRITO_KEY, JSON.stringify(carrito));
  }, [carrito]);

  const agregarAlCarrito = (producto, cantidad, talla, color = 'UNICO', stockVariante = null) => {
    const cantNumerica = parseInt(cantidad, 10);
    if (isNaN(cantNumerica) || cantNumerica <= 0) {
      return false;
    }

    const colorNorm = (color || 'UNICO').toUpperCase();

    const indexExistente = carrito.findIndex(
      (item) =>
        item.productoId === producto.id &&
        item.talla === talla &&
        (item.color || 'UNICO') === colorNorm
    );

    const cantidadYaEnCarrito =
      indexExistente > -1 ? carrito[indexExistente].cantidad : 0;

    const stockMax = typeof stockVariante === 'number' ? stockVariante : producto.stock;

    if (typeof stockMax === 'number' && cantidadYaEnCarrito + cantNumerica > stockMax) {
      return false;
    }

    setCarrito((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.productoId === producto.id &&
          item.talla === talla &&
          (item.color || 'UNICO') === colorNorm
      );

      if (idx > -1) {
        const copia = [...prev];
        const nuevaCantidad = copia[idx].cantidad + cantNumerica;
        copia[idx] = {
          ...copia[idx],
          cantidad: nuevaCantidad,
          subtotal: nuevaCantidad * producto.precio,
        };
        return copia;
      }

      return [
        ...prev,
        {
          productoId: producto.id,
          nombre: producto.nombre,
          imagen: producto.imagen,
          precio: producto.precio,
          talla,
          color: colorNorm,
          cantidad: cantNumerica,
          subtotal: producto.precio * cantNumerica,
        },
      ];
    });

    return true;
  };

  const eliminarDelCarrito = (index) => {
    setCarrito((prev) => prev.filter((_, i) => i !== index));
  };

  const vaciarCarrito = () => {
    setCarrito([]);
  };

  const subtotal = carrito.reduce((acc, item) => acc + item.subtotal, 0);
  const envio = carrito.length > 0 ? 3500 : 0;
  const total = subtotal + envio;

  return (
    <CartContext.Provider
      value={{
        carrito,
        agregarAlCarrito,
        eliminarDelCarrito,
        vaciarCarrito,
        subtotal,
        envio,
        total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);