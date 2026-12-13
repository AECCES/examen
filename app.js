const CLAVE_CARRITO = 'siliciopa_carrito_v1';

let carrito = cargarCarrito();
let productosCache = [];

function cargarCarrito() {
  try {
    const raw = localStorage.getItem(CLAVE_CARRITO);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function guardarCarrito() {
  localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
  actualizarContadorNav();
}

function formatearMoneda(centavos) {
  const monto = (Number(centavos) || 0) / 100;
  return monto.toLocaleString('es-PA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function actualizarContadorNav() {
  const spans = document.querySelectorAll('#nav-cart-count');
  const totalUnidades = carrito.reduce((acc, item) => acc + Number(item.cantidad || 0), 0);
  spans.forEach((span) => {
    span.textContent = String(totalUnidades);
  });
}
function obtenerCategoriaPorDefecto() {
  const selectCat = document.getElementById('filtro-categoria');
  if (selectCat && selectCat.value) {
    return selectCat.value;
  }
  const ruta = window.location.pathname.toLowerCase();
  if (ruta.includes('componentes')) return 'Componentes';
  if (ruta.includes('ordenadores')) return 'Ordenadores';
  return '';
}

function mostrarMensajeCatalogo(texto, esError = false) {
  const caja = document.getElementById('mensaje-catalogo');
  if (!caja) return;
  if (!texto) {
    caja.textContent = '';
    caja.classList.add('oculto');
    caja.classList.remove('error');
    return;
  }
  caja.textContent = texto;
  caja.classList.remove('oculto');
  caja.classList.toggle('error', esError);
}

async function cargarProductos() {
  const grid = document.getElementById('grid-productos');
  if (!grid) return;

  const inputBusqueda = document.getElementById('busqueda');
  const selectCat = document.getElementById('filtro-categoria');

  const q = inputBusqueda ? inputBusqueda.value.trim() : '';
  const categoria = selectCat ? selectCat.value.trim() : obtenerCategoriaPorDefecto();

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (categoria) params.set('categoria', categoria);

  try {
    const resp = await fetch(`/api/productos?${params.toString()}`);
    if (!resp.ok) throw new Error('HTTP_' + resp.status);
    const data = await resp.json();
    productosCache = Array.isArray(data) ? data : [];
    mostrarMensajeCatalogo('');
    renderizarCatalogo(productosCache);
  } catch (err) {
    console.error('Error al cargar productos:', err);
    mostrarMensajeCatalogo('No se pudo conectar con /api/productos. Verifica que node server.js esté activo.', true);
    vincularTarjetasEstaticas();
  }
}
function agregarAlCarrito(producto) {
  const stockMax = Number(producto.existencias ?? 99);
  if (stockMax <= 0) {
    mostrarMensajeCatalogo(`"${producto.nombre}" está agotado.`, true);
    return;
  }

  const existente = carrito.find((item) => Number(item.id) === Number(producto.id));
  const cantidadActual = existente ? Number(existente.cantidad) : 0;

  if (cantidadActual + 1 > stockMax) {
    mostrarMensajeCatalogo(
      `Solo hay ${stockMax} unidades disponibles de "${producto.nombre}".`,
      true
    );
    return;
  }

  if (existente) {
    existente.cantidad += 1;
    existente.existencias = stockMax;
  } else {
    carrito.push({
      id: Number(producto.id),
      nombre: producto.nombre,
      precio: Number(producto.precio),
      existencias: stockMax,
      cantidad: 1
    });
  }

  guardarCarrito();
  renderizarCarrito();
  mostrarMensajeCatalogo(`Agregado al carrito: ${producto.nombre}.`, false);
}

function seleccionarTarjeta(cardEl) {
  document.querySelectorAll('.card-producto.seleccionada').forEach((el) => {
    el.classList.remove('seleccionada');
  });
  if (cardEl) {
    cardEl.classList.add('seleccionada');
  }
}

function renderizarCatalogo(productos) {
  const grid = document.getElementById('grid-productos');
  if (!grid) return;

  grid.innerHTML = '';

  if (!productos.length) {
    grid.innerHTML = '<p>No hay productos que coincidan con el filtro.</p>';
    return;
  }

  productos.forEach((prod) => {
    const sinStock = Number(prod.existencias) <= 0;
    const card = document.createElement('article');
    card.className = 'card-producto tarjeta';
    card.dataset.id = prod.id;

    card.innerHTML = `
      <nav>
        <ul>
          <li><a href="#prod-${prod.id}"><h2>${prod.nombre}</h2></a></li>
        </ul>
      </nav>
      <img src="${prod.imagen}" alt="${prod.nombre}" />
      <p>${prod.descripcion}</p>
      <div class="precio">B/. ${formatearMoneda(prod.precio)}</div>
      <div class="stock ${sinStock ? 'agotado' : ''}">
        ${sinStock ? 'Agotado' : `Existencias: ${prod.existencias} unidades`}
      </div>
      <button type="button" class="btn btn-primary" ${sinStock ? 'disabled' : ''}>
        ${sinStock ? 'Sin stock' : 'Agregar al carrito'}
      </button>
    `;

    card.addEventListener('click', () => seleccionarTarjeta(card));

    const btn = card.querySelector('button');
    if (!sinStock && btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        seleccionarTarjeta(card);
        agregarAlCarrito(prod);
      });
    }

    grid.appendChild(card);
  });
}

function vincularTarjetasEstaticas() {
  document.querySelectorAll('.card-producto').forEach((card) => {
    const btn = card.querySelector('button[data-add-id]');
    const id = Number(card.dataset.id || btn?.dataset.addId || 0);
    const nombre = card.querySelector('h2, h3')?.textContent?.trim() || 'Producto';
    const descripcion = card.querySelector('p')?.textContent?.trim() || '';
    const textoPrecio = card.querySelector('.precio')?.textContent || '0';
    const precioNum = Number(textoPrecio.replace(/[^0-9.]/g, '')) || 0;
    const precioCentavos = Math.round(precioNum * 100);
    const textoStock = card.querySelector('.stock')?.textContent || '10';
    const stockNum = parseInt(textoStock.replace(/[^0-9]/g, ''), 10) || 10;

    card.addEventListener('click', () => seleccionarTarjeta(card));
    if (btn && id > 0) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        seleccionarTarjeta(card);
        agregarAlCarrito({
          id,
          nombre,
          descripcion,
          precio: precioCentavos,
          existencias: stockNum
        });
      });
    }
  });
}
function renderizarCarrito() {
  const tbody = document.getElementById('carrito-items');
  const totalEl = document.getElementById('carrito-total');
  const vacioEl = document.getElementById('carrito-vacio');
  const tablaWrap = document.getElementById('carrito-tabla-wrap');

  if (!tbody || !totalEl) return;

  tbody.innerHTML = '';

  if (!carrito.length) {
    if (vacioEl) vacioEl.classList.remove('oculto');
    if (tablaWrap) tablaWrap.classList.add('oculto');
    totalEl.textContent = '0.00';
    return;
  }

  if (vacioEl) vacioEl.classList.add('oculto');
  if (tablaWrap) tablaWrap.classList.remove('oculto');

  let totalCentavos = 0;

  carrito.forEach((item, idx) => {
    const subtotal = Number(item.precio) * Number(item.cantidad);
    totalCentavos += subtotal;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.nombre}</td>
      <td>B/. ${formatearMoneda(item.precio)}</td>
      <td>
        <input
          type="number"
          class="input-cant"
          min="1"
          max="${item.existencias || 99}"
          value="${item.cantidad}"
          aria-label="Cantidad de ${item.nombre}"
        />
      </td>
      <td>B/. ${formatearMoneda(subtotal)}</td>
      <td>
        <button type="button" class="btn-danger">Quitar</button>
      </td>
    `;

    const inputCant = tr.querySelector('.input-cant');
    inputCant.addEventListener('change', () => {
      let nuevaCant = parseInt(inputCant.value, 10);
      const maxStock = Number(item.existencias || 99);
      if (isNaN(nuevaCant) || nuevaCant < 1) nuevaCant = 1;
      if (nuevaCant > maxStock) nuevaCant = maxStock;
      carrito[idx].cantidad = nuevaCant;
      guardarCarrito();
      renderizarCarrito();
    });

    const btnQuitar = tr.querySelector('.btn-danger');
    btnQuitar.addEventListener('click', () => {
      carrito.splice(idx, 1);
      guardarCarrito();
      renderizarCarrito();
    });

    tbody.appendChild(tr);
  });

  totalEl.textContent = formatearMoneda(totalCentavos);
}

function mostrarComprobante(datos) {
  const comp = document.getElementById('comprobante-pedido');
  if (!comp) return;

  comp.innerHTML = `
    <h3>Pedido registrado</h3>
    <p>Código de comprobante: <span class="badge-codigo">${datos.codigo}</span></p>
    <p>Cliente: ${datos.cliente}</p>
    <p>Total cobrado: B/. ${formatearMoneda(datos.totalCentavos)}</p>
  `;
  comp.classList.remove('oculto');
}

function configurarFormularioPedido() {
  const form = document.getElementById('form-pedido');
  const estado = document.getElementById('estado-pedido');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = document.getElementById('nombre-cliente')?.value.trim() || '';
    const correo = document.getElementById('correo-cliente')?.value.trim() || '';

    if (!carrito.length) {
      if (estado) {
        estado.textContent = 'Agrega al menos un producto al carrito antes de enviar el pedido.';
        estado.className = 'alerta error';
      }
      return;
    }

    try {
      const resp = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          correo,
          items: carrito.map((i) => ({ id: i.id, cantidad: i.cantidad }))
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        if (estado) {
          estado.textContent = data.error || 'No se pudo completar el pedido.';
          estado.className = 'alerta error';
        }
        return;
      }

      carrito = [];
      guardarCarrito();
      renderizarCarrito();
      form.reset();

      if (estado) {
        estado.textContent = 'Pedido procesado y existencias actualizadas en tienda.db.';
        estado.className = 'alerta';
      }
      mostrarComprobante(data);
      cargarProductos();
    } catch (err) {
      console.error('Error al enviar pedido:', err);
      if (estado) {
        estado.textContent = 'Error de red al comunicarse con el servidor.';
        estado.className = 'alerta error';
      }
    }
  });
}
document.addEventListener('DOMContentLoaded', () => {
  actualizarContadorNav();
  renderizarCarrito();
  configurarFormularioPedido();

  const inputBusqueda = document.getElementById('busqueda');
  const selectCat = document.getElementById('filtro-categoria');

  if (inputBusqueda) {
    inputBusqueda.addEventListener('input', () => cargarProductos());
  }
  if (selectCat) {
    selectCat.addEventListener('change', () => cargarProductos());
  }

  cargarProductos();
});