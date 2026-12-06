<?php
try {
  $db = new PDO(
    "mysql:host=" . getenv('DB_HOST') . ";dbname=" . getenv('DB_NAME'),
    getenv('DB_USER'),
    getenv('DB_PASSWORD')
  );
  echo "Koneksi database BERHASIL!<br>";
  foreach ($db->query("SELECT judul, status_ketersediaan FROM buku") as $row) {
    echo $row['judul'] . " - " . $row['status_ketersediaan'] . "<br>";
  }
} catch (Exception $e) {
  echo "Gagal: " . $e->getMessage();
}