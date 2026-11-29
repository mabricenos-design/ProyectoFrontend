# ModaExpress — Sistema Full Stack E-Commerce (DSY1104)

Aplicación web Full Stack desacoplada para la gestión de catálogo de ropa, inventario, ventas (boletas) y control de usuarios con autenticación basada en **JWT (`access` y `refresh` token)** y control de acceso por roles (`ADMIN`, `VENDEDOR`, `CLIENTE`).

---

## Arquitectura del Proyecto

* **Backend:** Java 17, Spring Boot 4.1.3, Spring Security, Spring Data JPA / Hibernate, JJWT 0.12.6, Swagger / OpenAPI 3 y MySQL 8.x (`http://localhost:8080/api/v1`).
* **Frontend:** React 19, Vite, React Router DOM v7, Axios (con interceptores JWT) y Bootstrap 5 (`http://localhost:5173`).
* **Base de Datos:** MySQL (`modaexpress`) con 5 tablas relacionales (`usuarios`, `categorias`, `productos`, `boletas`, `detalle_boleta`).

---

## 1. Requisitos Previos en el Nuevo PC

Antes de comenzar, verifica que el computador tenga instalado lo siguiente:

1. **Java JDK 17** o superior (`java -version`)
2. **Node.js 20+** y **npm** (`node -v` y `npm -v`)
3. **Laragon** (o XAMPP / MySQL Server 8.x)
4. **Git** (`git --version`)

---

## 2. Configuración de la Base de Datos (MySQL)

1. Abre **Laragon** y haz clic en **Iniciar Todo** (o inicia únicamente el servicio **MySQL** en el puerto `3306`).
2. Abre **HeidiSQL** (botón *Base de datos* en Laragon) o **phpMyAdmin** y ejecuta la siguiente sentencia SQL:

```sql
CREATE DATABASE IF NOT EXISTS modaexpress CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

## 3. Descargar los Proyectos

# 3.1 Clonar el Backend (rama main)
git clone [https://github.com/matibri123/backend_fullstack.git](https://github.com/matibri123/backend_fullstack.git) backend

# 3.2 Clonar el Frontend (rama IntegracionBackendYFrontendAnidados)
git clone -b IntegracionBackendYFrontendAnidados [https://github.com/mabricenos-design/ProyectoFrontend.git](https://github.com/mabricenos-design/ProyectoFrontend.git) frontend

# 4. Instalación y Ejecución del Backend (Puerto 8080)

  #4.1 Abre una terminal dentro de la carpeta backend
  #4.2 Define la variable JWT_SECRET y ejecuta Spring Boot según la terminal que estés usando.
  
  VARIABLE: CMD
  set JWT_SECRET=ModaExpressClaveSecretaSuperSeguraParaFirmarTokensJWT2026!
  mvnw.cmd spring-boot:run
  
  VARIABLE: PowerShell
  $env:JWT_SECRET="ModaExpressClaveSecretaSuperSeguraParaFirmarTokensJWT2026!"
  .\mvnw.cmd spring-boot:run
  
  VARIABLE: GitBash
  export JWT_SECRET="ModaExpressClaveSecretaSuperSeguraParaFirmarTokensJWT2026!"
  ./mvnw spring-boot:run

  #4.3
  1.Espera hasta ver en consola el mensaje: Started BackendApplication.
  2.Hibernate creará automáticamente las 5 tablas en MySQL y cargará los usuarios, categorías y productos iniciales.
  3.Abre en tu navegador la documentación interactiva Swagger UI:
  http://localhost:8080/swagger-ui.html
  4.Mantén esta terminal abierta mientras utilices la aplicación.

#5. Instalación y Ejecución del Frontend (Puerto 5173)

  1.Los archivos .env y node_modules están excluidos en .gitignore, por lo que deben generarse en el nuevo PC.
  
  2.Abre una segunda terminal dentro de la carpeta frontend.
  
  3.Crea el archivo de variables de entorno .env, instala las dependencias e inicia el servidor de desarrollo:

  CMD:
    echo VITE_API_URL=http://localhost:8080/api/v1 > .env
    npm install
    npm run dev

  PowerShell/GitBash:
    echo "VITE_API_URL=http://localhost:8080/api/v1" > .env
    npm install
    npm run dev

 #6. Credenciales de Prueba por Rol

  ADMIN	admin@modaexpress.cl	Admin1234!	Acceso total: Panel Admin (CRUD Productos, Categorías, Usuarios), gestión de Órdenes y compras.
  VENDEDOR	vendedor@modaexpress.cl	Vendedor1234!	Consulta de catálogo (Productos) y supervisión de todas las boletas (Órdenes). Sin carrito ni edición admin.
  CLIENTE	cliente@modaexpress.cl	Cliente1234!	Navegación de catálogo, carrito de compras, checkout (POST /boletas) y seguimiento en Estado Pedido.

 #7. Ejecución de Pruebas Automatizadas

    BACKEND:
      cd backend
      mvnw.cmd test
      http://localhost:8080/swagger-ui.html

    FRONTEND:
      cd frontend
      npx vitest run
      http://localhost:5173/

