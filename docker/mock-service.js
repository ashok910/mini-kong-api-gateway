const express = require('express');
const app = express();
app.use(express.json());

const startTime = Date.now();

// Simulate different endpoints
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'mock-backend', uptime: Date.now() - startTime });
});

app.get('/users', (req, res) => {
  const users = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    name: `User ${i + 1}`,
    email: `user${i + 1}@example.com`,
    role: i === 0 ? 'admin' : 'user',
    createdAt: new Date(Date.now() - Math.random() * 1e10).toISOString(),
  }));
  // Simulate latency
  setTimeout(() => res.json({ users, total: users.length }), Math.random() * 100);
});

app.get('/users/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id) || id < 1 || id > 100) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ id, name: `User ${id}`, email: `user${id}@example.com` });
});

app.post('/users', (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'name and email required' });
  res.status(201).json({ id: Math.floor(Math.random() * 1000), name, email, createdAt: new Date().toISOString() });
});

app.get('/products', (req, res) => {
  const products = Array.from({ length: 8 }, (_, i) => ({
    id: i + 1,
    name: `Product ${i + 1}`,
    price: parseFloat((Math.random() * 500 + 10).toFixed(2)),
    stock: Math.floor(Math.random() * 100),
    category: ['Electronics', 'Clothing', 'Food', 'Books'][i % 4],
  }));
  setTimeout(() => res.json({ products }), Math.random() * 150);
});

app.get('/slow', (req, res) => {
  setTimeout(() => res.json({ message: 'This was a slow response', delay: 2000 }), 2000);
});

app.get('/error', (req, res) => {
  res.status(500).json({ error: 'Internal server error from upstream' });
});

app.listen(4000, () => console.log('Mock service running on :4000'));
