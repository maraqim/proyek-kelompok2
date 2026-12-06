const express = require('express');
const cors = require('cors');
const path = require('path');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', routes);
app.use('/api', (req, res) =>
  res.status(404).json({ sukses: false, pesan: 'Endpoint tidak ditemukan.', errors: [] }));

// Frontend (HTML/CSS/JS) ditaruh di folder /public
app.use(express.static(path.join(__dirname, 'public')));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server.', errors: [] });
});

app.listen(PORT, () => console.log(`Server jalan di http://localhost:${PORT}`));
