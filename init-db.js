const Database = require('better-sqlite3');

const db = new Database('tienda.db');
db.pragma('foreign_keys = ON');

db.exec(`
  DROP TABLE IF EXISTS detalle_pedido;
  DROP TABLE IF EXISTS pedidos;
  DROP TABLE IF EXISTS productos;

  CREATE TABLE productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    categoria TEXT NOT NULL,
    precio INTEGER NOT NULL CHECK (precio >= 0),
    existencias INTEGER NOT NULL CHECK (existencias >= 0),
    imagen TEXT NOT NULL
  );

  CREATE TABLE pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    nombre_ficticio TEXT NOT NULL,
    correo_prueba TEXT NOT NULL,
    total INTEGER NOT NULL CHECK (total >= 0)
  );

  CREATE TABLE detalle_pedido (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id INTEGER NOT NULL,
    producto_id INTEGER NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0),
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
  );
`);

const insertProducto = db.prepare(`
  INSERT INTO productos (nombre, descripcion, categoria, precio, existencias, imagen)
  VALUES (@nombre, @descripcion, @categoria, @precio, @existencias, @imagen)
`);

const productosIniciales = [
  {
    nombre: 'Gigabyte GeForce RTX 5070',
    descripcion: 'NVIDIA Blackwell (6,144 CUDA), 12 GB GDDR7 192-bit, PCIe 5.0 (250 W).',
    categoria: 'Componentes',
    precio: 125336,
    existencias: 5,
    imagen: 'imagenes/5070.png'
  },
  {
    nombre: 'Gigabyte GeForce RTX 4090',
    descripcion: 'Ada Lovelace 4 nm (16,384 CUDA), 24 GB GDDR6X 384-bit.',
    categoria: 'Componentes',
    precio: 120000,
    existencias: 4,
    imagen: 'imagenes/4090.png'
  },
  {
    nombre: 'MSI Shadow 2X GeForce RTX 5060',
    descripcion: 'Blackwell GB206 (3,840 CUDA), 8 GB GDDR7 128-bit.',
    categoria: 'Componentes',
    precio: 40000,
    existencias: 8,
    imagen: 'imagenes/rtx.jpeg'
  },
  {
    nombre: 'MSI Ventus 2X GeForce RTX',
    descripcion: 'NVIDIA Ampere (3,584 CUDA), 12 GB GDDR6 192-bit.',
    categoria: 'Componentes',
    precio: 30000,
    existencias: 7,
    imagen: 'imagenes/ventus.jpeg'
  },
  {
    nombre: 'RX 6600 Graphics Card',
    descripcion: '8 GB GDDR6 128-bit (32 MB Infinity Cache), 28 CU, TDP 132 W.',
    categoria: 'Componentes',
    precio: 25000,
    existencias: 6,
    imagen: 'imagenes/RX6600.avif'
  },
  {
    nombre: 'ASUS Prime AMD Radeon',
    descripcion: 'RDNA 4 4 nm (64 CU / 4,096 stream), 16 GB GDDR6 256-bit.',
    categoria: 'Componentes',
    precio: 85000,
    existencias: 3,
    imagen: 'imagenes/PRIME.jpeg'
  },
  {
    nombre: 'Gigabyte AMD Radeon RX 9070',
    descripcion: 'RDNA 3/4 arquitectura gráfica, alto rendimiento en juegos y creación.',
    categoria: 'Componentes',
    precio: 33500,
    existencias: 9,
    imagen: 'imagenes/9070.jpg'
  },
  {
    nombre: 'Procesador AMD Ryzen 7',
    descripcion: 'Zen 5 socket AM5 (DDR5), 8 núcleos / 16 hilos, TDP 65 W.',
    categoria: 'Componentes',
    precio: 42000,
    existencias: 10,
    imagen: 'imagenes/ryzen7.jpeg'
  },
  {
    nombre: 'Procesador Intel Core i7',
    descripcion: 'Raptor Lake Refresh LGA 1700, 20 núcleos (8P + 12E), 33 MB Smart Cache.',
    categoria: 'Componentes',
    precio: 30500,
    existencias: 6,
    imagen: 'imagenes/i7.jpeg'
  },
  {
    nombre: 'SSD Kingston 240GB',
    descripcion: '240 GB formato 2.5" (7 mm), hasta 500 MB/s lectura y 350 MB/s escritura.',
    categoria: 'Componentes',
    precio: 8900,
    existencias: 15,
    imagen: 'imagenes/ssd.jpeg'
  },
  {
    nombre: 'Procesador Intel Core Ultra 5',
    descripcion: 'Socket LGA1851 (DDR5), 14 núcleos (6P + 8E), Intel Graphics y NPU.',
    categoria: 'Componentes',
    precio: 24900,
    existencias: 7,
    imagen: 'imagenes/i5.jpeg'
  },
  {
    nombre: 'Radeon Graphics Edition',
    descripcion: 'Tarjeta gráfica dedicada Radeon para estaciones de trabajo y juegos.',
    categoria: 'Componentes',
    precio: 17900,
    existencias: 8,
    imagen: 'imagenes/radeon.jpg'
  },
  {
    nombre: 'Portátil Dell Pro Essential 14',
    descripcion: 'Modelo PV14261 Pantalla 14". Intel Core Serie 3, Windows 11 Pro, FHD+ 400 nits.',
    categoria: 'Ordenadores',
    precio: 95000,
    existencias: 5,
    imagen: 'imagenes/pc.jpeg'
  },
  {
    nombre: 'Portátil gaming Alienware 15',
    descripcion: 'Intel Core (Serie 2), Windows 11 Home/Pro, hasta RTX 5060, 15,3" WUXGA 165 Hz.',
    categoria: 'Ordenadores',
    precio: 100000,
    existencias: 4,
    imagen: 'imagenes/pc.jpeg'
  },
  {
    nombre: 'Portátil Dell Pro 16',
    descripcion: 'Hasta Intel Core Ultra, Windows 11 Pro, pantalla 16:10, chasis MIL-STD.',
    categoria: 'Ordenadores',
    precio: 180000,
    existencias: 6,
    imagen: 'imagenes/pc.jpeg'
  },
  {
    nombre: 'Portátil XPS 16',
    descripcion: 'Hasta Serie 3 Intel Core Ultra X9 Copilot+ PC, Intel Arc, pantalla 2K, 1,65 kg.',
    categoria: 'Ordenadores',
    precio: 180000,
    existencias: 3,
    imagen: 'imagenes/pc.jpeg'
  }
];

const poblar = db.transaction((items) => {
  for (const item of items) {
    insertProducto.run(item);
  }
});

poblar(productosIniciales);
console.log('tienda.db inicializada correctamente.');
db.close();
