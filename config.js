// Konfigurasi Firebase proyek "simkasa". Nilai ini memang dikirim ke setiap browser dan bukan rahasia.
// Yang menjaga data adalah aturan akses (Rules) di Firestore.
// Bila apiKey dikosongkan, aplikasi berjalan dalam MODE COBA (data hanya di HP ini).
export const firebaseConfig = {
  apiKey: "AIzaSyDy4bD7qhUz1b16-qm__x0iRJNiyT3sv3M",
  authDomain: "simkasa.firebaseapp.com",
  projectId: "simkasa",
  appId: "1:349616776373:web:156f2a876e08601fcacafc"
};
// Alamat penerima foto nota (Google Apps Script). Kosong berarti fitur foto disembunyikan.
export const fotoUrl = "";
