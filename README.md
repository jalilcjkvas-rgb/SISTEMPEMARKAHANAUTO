# Portal Markah Teknologi Automotif, KV Alor Setar

Guru memasukkan markah PB dan PA. Pelajar menyemak dan mengesahkan markah sendiri secara online.

| Bahagian | Lokasi |
|---|---|
| Paparan portal | Repositori ini (GitHub Pages) |
| Data, kata laluan dan pengiraan | Google Sheets + Apps Script |

Repositori ini tidak mengandungi data pelajar.

## Pemasangan

### 1. Pelayan (Google Apps Script)
1. Buka Google Sheets, kemudian **Extensions > Apps Script**.
2. Ganti semua isi `Code.gs` dengan fail `pelayan/Code.gs`. Simpan.
3. Pemasangan pertama sahaja: muat semula Google Sheets dan pilih **Sistem Markah > 1. Pasang sistem**. Catat kata laluan admin.
4. **Deploy > New deployment > Web app**. *Execute as: Me*, *Who has access: Anyone*.
   Jika sudah pernah deploy: **Manage deployments > ikon pensel > New version > Deploy**.
5. Salin alamat Web app yang berakhir dengan `/exec`.

### 2. Sambungkan portal
Dalam `config.js`, tampal alamat itu:

```js
window.ALAMAT_PELAYAN = 'https://script.google.com/macros/s/.../exec';
```

### 3. Hidupkan GitHub Pages
**Settings > Pages > Deploy from a branch > main > / (root) > Save**

## Pasang di telefon
- **Android (Chrome):** buka portal, ketik **Pasang di telefon** pada halaman log masuk.
- **iPhone (Safari):** **Share > Add to Home Screen > Add**.

Internet masih diperlukan untuk melihat markah.

## Keselamatan
- Alamat `/exec` boleh dilihat umum. Setiap permintaan data disemak oleh pelayan melalui log masuk.
- Jangan muat naik senarai pelajar, CSV kata laluan atau fail Google Sheets ke repositori ini.
- Jangan kongsi fail Google Sheets dengan pelajar.

## Struktur
```
index.html         paparan portal
config.js          alamat pelayan
manifest.webmanifest, sw.js   fungsi aplikasi telefon
aset/              gambar tema dan ikon
pelayan/Code.gs    kod Google Apps Script
```
