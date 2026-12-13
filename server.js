const path = require('path');
const express = require('express');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

const db = new Database(path.join(__dirname, 'tienda.db'));
db.pragma('foreign_keys = ON');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/productos', (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const categoria = String(req.query.categoria || '').trim();

    let sql = `
      SELECT id, nombre, descripcion, categoria, precio, existencias, imagen
      FROM productos
      WHERE 1 = 1
    `;
    const params = [];

    if (categoria) {
      sql += ' AND categoria = ?';
      params.push(categoria);
    }

    if (q) {
      sql += ' AND (LOWER(nombre) LIKE ? OR LOWER(descripcion) LIKE ?)';
      params.push(`%${q}%`, `%${q}%`);
    }

    sql += ' ORDER BY id ASC';

    const rows = db.prepare(sql).all(...params);
    res.json(rows);
  } catch (err) {
    console.error('Error en GET /api/productos:', err);
    res.status(500).json({ error: 'Error al consultar los productos en la base de datos.' });
  }
});

const crearPedidoTx = db.transaction((nombre, correo, items) => {
  const buscarProducto = db.prepare(`
    SELECT id, nombre, precio, existencias
    FROM productos
    WHERE id = ?
  `);

  const descontarStock = db.prepare(`
    UPDATE productos
    SET existencias = existencias - ?
    WHERE id = ? AND existencias >= ?
  `);

  const insertarPedido = db.prepare(`
    INSERT INTO pedidos (nombre_ficticio, correo_prueba, total)
    VALUES (?, ?, ?)
  `);

  const insertarDetalle = db.prepare(`
    INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario)
    VALUES (?, ?, ?, ?)
  `);

  let totalCentavos = 0;
  const detallesPreparados = [];

  for (const item of items) {
    const idProd = Number(item.id);
    const cantidad = Number(item.cantidad);

    if (!Number.isInteger(idProd) || idProd <= 0 || !Number.isInteger(cantidad) || cantidad <= 0) {
      throw new Error('INVALID_ITEM');
    }

    const prod = buscarProducto.get(idProd);
    if (!prod) {
      throw new Error(`PRODUCT_NOT_FOUND:${idProd}`);
    }

    if (prod.existencias < cantidad) {
      throw new Error(`INSUFFICIENT_STOCK:${prod.nombre}:${prod.existencias}`);
    }

    const infoUpdate = descontarStock.run(cantidad, idProd, cantidad);
    if (infoUpdate.changes === 0) {
      throw new Error(`INSUFFICIENT_STOCK:${prod.nombre}:${prod.existencias}`);
    }

    totalCentavos += prod.precio * cantidad;
    detallesPreparados.push({
      productoId: prod.id,
      cantidad,
      precioUnitario: prod.precio
    });
  }

  const resPedido = insertarPedido.run(nombre, correo, totalCentavos);
  const pedidoId = Number(resPedido.lastInsertRowid);

  for (const det of detallesPreparados) {
    insertarDetalle.run(pedidoId, det.productoId, det.cantidad, det.precioUnitario);
  }

  return {
    id: pedidoId,
    codigo: `SIL-${String(pedidoId).padStart(5, '0')}`,
    cliente: nombre,
    totalCentavos
  };
});

app.post('/api/pedidos', (req, res) => {
  try {
    const nombre = String(req.body?.nombre || '').trim();
    const correo = String(req.body?.correo || '').trim();
    const items = Array.isArray(req.body?.items) ? req.body.items : [];

    if (nombre.length < 2) {
      return res.status(400).json({ error: 'El nombre ficticio es obligatorio.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      return res.status(400).json({ error: 'El correo de prueba no es válido.' });
    }
    if (items.length === 0) {
      return res.status(400).json({ error: 'El carrito no contiene productos.' });
    }

    const resultado = crearPedidoTx(nombre, correo, items);
    res.status(201).json(resultado);
  } catch (err) {
    const msg = String(err.message || '');

    if (msg === 'INVALID_ITEM') {
      return res.status(400).json({ error: 'Cantidad o producto inválido en el carrito.' });
    }
    if (msg.startsWith('PRODUCT_NOT_FOUND:')) {
      return res.status(404).json({ error: 'Uno de los productos ya no existe en el catálogo.' });
    }
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      const [, nombreProd, disp] = msg.split(':');
      return res.status(409).json({
        error: `Stock insuficiente para "${nombreProd}" (disponibles: ${disp}).`
      });
    }

    console.error('Error en POST /api/pedidos:', err);
    res.status(500).json({ error: 'Error interno al procesar el pedido.' });
  }
});
app.listen(PORT, () => {
  console.log(`Servidor silicioPA activo en http://localhost:${PORT}`);
});
app.use(express.static(__dirname));
